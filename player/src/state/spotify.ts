import { create } from 'zustand'
import { api, message, rememberSizes } from '@/lib/api'
import { clock } from '@/lib/clock'
import { t } from '@/lib/i18n'
import type { Repeat, Track } from '@/lib/types'
import { endForeign, external, guestPlayer, showForeign, useSession, type External, type Foreign } from './session'
import { primaryArtist } from './library'
import { useSettings } from './settings'
import { useUi } from './ui'
import { relay } from './relay'
import { toast } from './toast'

export interface Img { url: string; width?: number | null }
export interface Ref { id: string; uri: string; name: string }
export interface SpAlbum extends Ref { images: Img[]; artists: Ref[]; release_date?: string; total_tracks?: number; album_type?: string }
export interface SpTrack { id: string | null; uri: string; name: string; artists: Ref[]; album?: SpAlbum; duration_ms: number; explicit?: boolean; is_playable?: boolean }
export interface SpArtist extends Ref { images: Img[] }
export interface SpPlaylist extends Ref { images: Img[] | null; description?: string | null; owner?: { id: string; display_name?: string | null }; items?: { total: number }; tracks?: { total: number } }
export interface Me { id: string; display_name: string | null; images?: Img[]; followers?: { total: number }; external_urls?: { spotify?: string } }
export interface Page<T> { items: (T | null)[]; total?: number; next: string | null }

export interface Now {
  uri: string
  name: string
  artists: Ref[]
  album: { id: string; name: string }
  images: Img[]
  durationMs: number
  playing: boolean
  shuffle: boolean
  repeat: Repeat
  context: string | null
}

interface Store {
  connected: boolean
  /** Spotify scheitert auf diesem PC an mehreren Titeln hintereinander, die Wiedergabe ist angehalten. */
  stuck: boolean
  /** Spotify belegt gerade die Wiedergabeleiste. */
  active: boolean
  loading: boolean
  problem: string | null
  now: Now | null
  liked: boolean
  me: Me | null
  likedTotal: number
  playlists: SpPlaylist[]
  albums: SpAlbum[]
  artists: SpArtist[]
  libraryError: string | null
  /** Zählt hoch, wenn neue Wiedergaben im Verlauf liegen. */
  heard: number
}

const EMPTY = { stuck: false, active: false, loading: false, problem: null, now: null, liked: false, me: null, likedTotal: 0, playlists: [], albums: [], artists: [], libraryError: null, heard: 0 }
export const useSpotify = create<Store>()(() => ({ connected: false, ...EMPTY }))

const fail = (e: unknown) => {
  const text = message(e)
  if (/abgelaufen|nicht verbunden/.test(text)) forget()
  toast({ text: t(text), tone: 'error', action: text.includes('fehlt der Verbindung') ? { label: t('Freigeben'), run: () => void renew() } : undefined })
}

// Daten

export const webLink = (uri: string) => `https://open.spotify.com/${uri.split(':').slice(1).join('/')}`
export const idOf = (uri: string) => uri.split(':').pop() ?? ''
const pathOf = (url: string) => {
  const u = new URL(url)
  // Je nach Zugang steht vor der Version noch ein Abschnitt.
  return u.pathname.replace(/^.*?\/v1(?=\/)/, '') + u.search
}

/** Behält geladene Seiten bis zum Trennen, damit Zurückgehen ohne neue Anfrage klappt. */
const memory = new Map<string, unknown>()
export const remembered = <T,>(key: string) => memory.get(key) as T | undefined
export const remember = (key: string, value: unknown) => void memory.set(key, value)

export async function read<T>(path: string): Promise<T> {
  try {
    return await api.spotifyGet<T>(path)
  } catch (e) {
    if (/abgelaufen|nicht verbunden/.test(message(e))) forget()
    throw e
  }
}

export async function readPage<T>(path: string, pick: (v: never) => Page<T> = (v) => v) {
  const p = pick(await read<never>(path))
  return { items: p.items.filter((x): x is T => !!x), total: p.total ?? p.items.length, next: p.next ? pathOf(p.next) : null }
}

async function all<T>(path: string, max: number, pick?: (v: never) => Page<T>) {
  const out: T[] = []
  for (let next: string | null = path; next && out.length < max; ) {
    const p: { items: T[]; next: string | null } = await readPage<T>(next, pick)
    out.push(...p.items)
    next = p.next
  }
  return out
}

/** Jede Liste lädt für sich. Verweigert Spotify eine davon, bleiben die übrigen sichtbar. */
export async function loadLibrary() {
  const problems: string[] = []
  const part = async <T,>(name: string, work: Promise<T>, apply: (v: T) => Partial<Store>) => {
    try {
      const v = await work
      if (useSpotify.getState().connected) useSpotify.setState(apply(v))
    } catch (e) {
      problems.push(`${name}: ${t(message(e))}`)
    }
  }
  await Promise.all([
    part(t('Profil'), read<Me>('/me'), (me) => ({ me })),
    part(t('Lieblingssongs'), read<{ total: number }>('/me/tracks?limit=1'), (x) => ({ likedTotal: x.total })),
    part(t('Playlists'), all<SpPlaylist>('/me/playlists?limit=50', 500), (playlists) => ({ playlists })),
    part(t('Alben'), all<{ album: SpAlbum }>('/me/albums?limit=50', 500), (x) => ({ albums: x.map((y) => y.album) })),
    part(t('Interpreten'), all<SpArtist>('/me/following?type=artist&limit=50', 200, (v: { artists: Page<SpArtist> }) => v.artists), (artists) => ({ artists })),
  ])
  useSpotify.setState({ libraryError: problems.length ? problems.join(' ') : null })
}

// Wiedergabe über das Web Playback SDK

interface SdkTrack { uri: string; name: string; duration_ms: number; artists: { name: string; uri: string }[]; album: { name: string; uri: string; images: Img[] } }
interface SdkState { paused: boolean; position: number; duration: number; shuffle: boolean; repeat_mode: 0 | 1 | 2; context: { uri: string | null; metadata?: { context_description?: string } | null } | null; track_window: { current_track: SdkTrack | null; next_tracks: SdkTrack[]; previous_tracks: SdkTrack[] } }
interface Sdk {
  connect: () => Promise<boolean>
  disconnect: () => void
  addListener: (name: string, fn: (v: never) => void) => void
  pause: () => Promise<void>
  resume: () => Promise<void>
  seek: (ms: number) => Promise<void>
  nextTrack: () => Promise<void>
  previousTrack: () => Promise<void>
  setVolume: (v: number) => Promise<void>
  activateElement?: () => Promise<void>
}
declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady?: () => void
    Spotify?: { Player: new (o: { name: string; volume: number; enableMediaSession: boolean; getOAuthToken: (cb: (token: string) => void) => void }) => Sdk }
  }
}

const SCRIPT = 'https://sdk.scdn.co/spotify-player.js'
let sdk: Sdk | null = null
let device: string | null = null
/** Nach dem Wechsel zur lokalen Musik meldet das SDK kurz noch „spielt“. */
let left = -Infinity
let waiting: ((id: string) => void)[] = []

const loudness = () => {
  const { volume, muted } = useSession.getState()
  return muted ? 0 : volume
}

function script(): Promise<void> {
  if (window.Spotify) return Promise.resolve()
  return new Promise((resolve, reject) => {
    window.onSpotifyWebPlaybackSDKReady = () => resolve()
    const el = document.createElement('script')
    el.src = SCRIPT
    el.onerror = () => {
      el.remove()
      reject(new Error(t('Der Spotify-Player ließ sich nicht laden. Prüfe die Internetverbindung.')))
    }
    document.head.append(el)
  })
}

const ref = (x: { name: string; uri: string }): Ref => ({ name: x.name, uri: x.uri, id: idOf(x.uri) })

// Übergabe an Player, Text und Kino

interface Loose { uri: string; name: string; duration_ms: number; artists: { name: string; uri: string }[]; album?: { name: string; uri: string; images: Img[] } }
const numbers = new Map<string, number>()
const facts = new Map<number, Loose>()
const pictures = new Map<string, string>()
let queued: Loose[] = []
/** Von Hand geänderte Reihenfolge. Spotify nimmt sie erst beim nächsten Titel an, sonst würde der laufende abreißen. */
let plan: Loose[] | null = null
let earlier: Loose[] | null = null
/** Was nach den bekannten Titeln aus Playlist oder Album noch folgt. */
let tail: string[] = []
let shown: SdkState | null = null

/** Macht aus einem Spotify-Titel einen gewöhnlichen, damit alle Ansichten ohne Sonderwege damit arbeiten. */
export function guest(x: Loose): Track {
  if (!numbers.has(x.uri)) numbers.set(x.uri, -1 - numbers.size)
  const id = numbers.get(x.uri)!
  if (x.album || !facts.has(id)) facts.set(id, x)
  const picture = middle(x)
  const artist = x.artists.map((a) => a.name).join(', ')
  return {
    id, uri: x.uri, source: 'spotify', kind: 'music', title: x.name, artist, album: x.album?.name ?? '', albumArtist: artist, durationMs: x.duration_ms, cover: pictures.get(largest(x) ?? '') ?? (picture?.startsWith('https://') ? picture : null),
    genre: null, year: null, trackNo: null, discNo: null, addedAt: 0, missing: false, size: 0, fingerprint: null, codec: null, bitrate: null, credits: [], chapters: [], bpm: null, bpmConfidence: null, firstBeat: null,
    key: null, keyName: null, lufs: null, analysed: true, likedAt: null, positionMs: 0, finished: false, description: null, publishedAt: null, feedId: null,
  }
}

const bySize = (x: Loose) => [...(x.album?.images ?? [])].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))
const largest = (x: Loose) => bySize(x)[0]?.url
const middle = (x: Loose) => {
  rememberSizes(x.album?.images)
  return pick(x)
}
const pick = (x: Loose) => (bySize(x).findLast((i) => (i.width ?? 0) >= 300) ?? bySize(x)[0])?.url

/** Bild in Kachelgröße. */
export const picture = (images?: Img[] | null) => {
  rememberSizes(images)
  const url = [...(images ?? [])].sort((a, b) => (a.width ?? 640) - (b.width ?? 640)).find((x) => (x.width ?? 640) >= 300)?.url ?? images?.[0]?.url
  return url?.startsWith('https://') ? url : null
}

/** Alle Interpreten einzeln. Lokale Tags trennen sie nicht verlässlich, dort zählt der erste. */
export const artistsOf = (track: Track) => {
  const names = facts.get(track.id)?.artists.map((a) => a.name)
  return names?.length ? names : [primaryArtist(track.artist)]
}

/** Verweise eines Spotify-Titels auf Interpret und Album. */
export function factsOf(track: Track) {
  const x = facts.get(track.id)
  return { artist: x?.artists[0] ? ref(x.artists[0]) : null, album: x?.album?.uri ? ref(x.album) : null }
}
const following = (s: SdkState): Loose[] => plan ?? (queued.length ? queued : s.track_window.next_tracks)

let told = ''

/** Discord, Infobereich und Handy brauchen nur echte Änderungen, nicht jede Aktualisierung. */
function tell(x: Foreign | null) {
  const { liked } = useSpotify.getState()
  const next = (x?.upcoming ?? []).slice(0, 12).map((y) => ({ id: y.id, title: y.title, artist: y.artist, cover: y.cover }))
  const key = x ? `${x.track.id}|${x.playing}|${Math.round((Date.now() - x.positionMs) / 4000)}|${x.track.cover}|${liked}|${x.shuffle}|${x.repeat}|${next.map((y) => y.id + (y.cover ?? '')).join()}` : ''
  if (key === told) return
  told = key
  void api.foreignStatus(x && { title: x.track.title, artist: x.track.artist, album: x.track.album, positionMs: x.positionMs, durationMs: x.durationMs, playing: x.playing, cover: x.track.cover, liked, shuffle: x.shuffle, repeat: x.repeat, next }).catch(() => {})
}

function publish() {
  const s = shown
  const track = s?.track_window.current_track
  if (!s || !track) return
  const context = s.context?.uri ?? null
  const { playlists, albums, artists } = useSpotify.getState()
  const title = s.context?.metadata?.context_description || [...playlists, ...albums, ...artists].find((x) => x.uri === context)?.name || 'Spotify'
  const x: Foreign = {
    track: guest(track), past: (s.track_window.previous_tracks ?? []).map(guest), upcoming: following(s).map(guest), positionMs: s.position + (s.paused ? 0 : performance.now() - stamp), durationMs: s.duration,
    playing: !s.paused, shuffle: s.shuffle, repeat: REPEAT[s.repeat_mode], context: context ? { kind: 'spotify', id: context, title } : null,
  }
  showForeign(spotify, x)
  tell(x)
  relay(x)
}

/** Lädt Cover und Warteschlange nach. Kommt inzwischen ein anderer Titel, verfällt der Rest. */
async function enrich(uri: string) {
  const current = () => shown?.track_window.current_track?.uri === uri && external.current === spotify
  const fetch = async (x: Loose) => {
    const url = largest(x)
    if (!url) return
    const id = await api.spotifyCover(url).catch(() => null)
    // Das Backend hält die letzten 60 Cover. Hier bleiben weniger gemerkt, damit keine Zuordnung ins Leere zeigt.
    pictures.delete(url)
    if (id) pictures.set(url, id)
    if (pictures.size > 40) pictures.delete(pictures.keys().next().value!)
    if (current()) publish()
  }
  await fetch(shown!.track_window.current_track!)
  const list = await read<{ queue: (SpTrack | null)[] }>('/me/player/queue').catch(() => null)
  if (!current()) return
  queued = (list?.queue ?? []).filter((x): x is SpTrack => !!x?.album).slice(0, 20)
  publish()
  for (const x of [...(shown!.track_window.previous_tracks ?? []), ...following(shown!).slice(0, 8)]) {
    if (!current()) return
    await fetch(x)
  }
}

async function findTail() {
  tail = []
  const context = shown?.context?.uri ?? ''
  const [, kind, id] = context.split(':')
  const last = (queued.at(-1) ?? shown?.track_window.next_tracks.at(-1))?.uri
  if (!last || shown?.shuffle || (kind !== 'playlist' && kind !== 'album')) return
  try {
    const rows = await all<{ item?: { uri: string } | null; track?: { uri: string } | null; uri?: string }>(kind === 'album' ? `/albums/${id}/tracks?limit=50` : `/playlists/${id}/items?limit=50`, 500)
    const uris = rows.flatMap((x) => x.item?.uri ?? x.track?.uri ?? x.uri ?? [])
    if (shown?.context?.uri === context) tail = uris.slice(uris.lastIndexOf(last) + 1).slice(0, 100)
  } catch {
    // Ohne den Rest endet die Liste nach den bekannten Titeln.
  }
}

/** Übergibt die eigene Reihenfolge an Spotify. */
function takePlan() {
  const uris = [...(plan ?? []).map((x) => x.uri), ...tail]
  plan = earlier = null
  if (uris.length) void spotify.play({ uris: uris.slice(0, 300), shuffle: false })
}

let stopping = false
const REPEAT = ['off', 'all', 'one'] as const
let stamp = 0

function release() {
  shown = null
  queued = []
  plan = null
  if (external.current !== spotify) return
  endForeign()
  tell(null)
  relay(null)
  // Ohne lokalen Titel hätte der große Player nichts zu zeigen.
  if (useSession.getState().trackId === null && useUi.getState().stage !== 'none') useUi.getState().setStage('none')
}

function receive(s: SdkState | null) {
  const track = s?.track_window.current_track
  if (!s || !track) {
    release()
    unloadLater()
    return useSpotify.setState({ active: false, now: null, loading: false })
  }
  const before = useSpotify.getState()
  const now: Now = {
    uri: track.uri, name: track.name, artists: track.artists.map(ref), album: { id: idOf(track.album.uri), name: track.album.name }, images: track.album.images,
    durationMs: s.duration, playing: !s.paused, shuffle: s.shuffle, repeat: REPEAT[s.repeat_mode], context: s.context?.uri ?? null,
  }
  const active = before.active || (now.playing && performance.now() - left > 1500)
  const fresh = before.now?.uri !== now.uri
  if (fresh && plan && before.now) return takePlan()
  useSpotify.setState({ now, active, loading: false, ...(fresh ? { liked: false } : {}) })
  if (active) {
    const entering = external.current !== spotify
    shown = s
    stamp = performance.now()
    if (fresh || entering) queued = []
    publish()
    if (fresh || entering) void enrich(now.uri)
  }
  // Erst den Stand übernehmen, dann anhalten. Sonst zeigte die Leiste weiter „läuft“.
  if (now.playing && performance.now() < haltUntil) guard(sdk?.pause())
  if (fresh && before.now && stopping) {
    stopping = false
    guard(sdk?.pause())
    useSession.setState({ timer: null })
    toast({ text: t('Der Timer hat die Wiedergabe angehalten') })
  }
  if (fresh) {
    setTimeout(() => void syncPlays(), 9000)
    void read<boolean[]>(`/me/library/contains?uris=${encodeURIComponent(now.uri)}`).then(
      ([liked]) => useSpotify.getState().now?.uri === now.uri && useSpotify.setState({ liked: !!liked }),
      () => {},
    )
  }
}

/** Zuletzt vom Nutzer gewählte Musik, damit ein neuer Versuch wieder dort beginnt. */
let wanted: What | null = null
let faults: number[] = []
/** Bis zu diesem Zeitpunkt bleibt der Player angehalten, auch wenn Spotify den nächsten Titel startet. */
let haltUntil = -Infinity
export const lastFaults: string[] = []

/**
 * Hakt auf einem PC der Kopierschutz oder die Tonausgabe, springt Spotify von selbst durch die ganze Liste.
 * Ein einzelner Titel darf ausfallen. Beim zweiten Fehler kurz danach hält die App an und erklärt, woran es liegt.
 */
function fault(reason: string) {
  const now = performance.now()
  lastFaults.push(reason)
  lastFaults.splice(0, lastFaults.length - 10)
  faults = [...faults.filter((x) => now - x < 45_000), now]
  if (faults.length < 2) return void toast({ text: t('Spotify konnte diesen Titel nicht abspielen'), tone: 'error' })
  haltUntil = now + 8000
  guard(sdk?.pause())
  useSpotify.setState({ stuck: true, loading: false })
}

/** Nach jeder eigenen Bedienung gilt wieder, was der Nutzer will. */
function clearHalt() {
  haltUntil = -Infinity
  faults = []
}

export function retry() {
  useSpotify.setState({ stuck: false })
  if (wanted) void spotify.play(wanted)
}

/** Meldet die App als Spotify-Gerät an. Läuft nur im Hauptfenster und erst, wenn Spotify wirklich spielen soll. */
export async function start() {
  if (sdk) return
  try {
    await script()
    if (sdk || !useSpotify.getState().connected) return
    const p = new window.Spotify!.Player({
      name: 'Remixtify',
      volume: loudness(),
      enableMediaSession: true,
      getOAuthToken: (cb) => void api.spotifyToken().then(cb, fail),
    })
    sdk = p
    const problem = (text: string) => () => useSpotify.setState({ problem: text, loading: false })
    p.addListener('ready', ({ device_id }: { device_id: string }) => {
      device = device_id
      useSpotify.setState({ problem: null })
      waiting.forEach((f) => f(device_id))
      waiting = []
    })
    p.addListener('not_ready', () => (device = null))
    p.addListener('player_state_changed', receive)
    p.addListener('account_error', problem(t('Zum Abspielen verlangt Spotify ein Premium-Abo. Deine Bibliothek kannst du trotzdem ansehen.')))
    p.addListener('initialization_error', problem(t('Der Spotify-Player konnte auf diesem PC nicht starten.')))
    p.addListener('authentication_error', problem(t('Spotify hat die Anmeldung des Players abgelehnt. Bitte trennen und neu anmelden.')))
    p.addListener('playback_error', (e: { message?: string } | undefined) => fault(e?.message ?? 'playback_error'))
    await p.connect()
  } catch (e) {
    useSpotify.setState({ problem: message(e) })
  }
}

let idle: ReturnType<typeof setTimeout> | undefined

/** Räumt den Player samt Kopierschutz weg, wenn eine Weile nur lokale Musik lief. Das gibt rund 75 MB frei. */
export function unload() {
  sdk?.disconnect()
  sdk = null
  device = null
  document.querySelectorAll(`iframe[src^="https://sdk.scdn.co"], script[src="${SCRIPT}"]`).forEach((x) => x.remove())
  delete window.Spotify
}
const unloadLater = () => {
  clearTimeout(idle)
  idle = setTimeout(() => !useSpotify.getState().active && unload(), 120_000)
}

function ready(): Promise<string> {
  clearTimeout(idle)
  if (device) return Promise.resolve(device)
  void start()
  return new Promise((resolve, reject) => {
    const id = setTimeout(() => {
      waiting = waiting.filter((f) => f !== done)
      reject(new Error(useSpotify.getState().problem ?? t('Der Spotify-Player ist noch nicht bereit. Versuch es gleich noch einmal.')))
    }, 12000)
    const done = (d: string) => {
      clearTimeout(id)
      resolve(d)
    }
    waiting.push(done)
  })
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))
const guard = (p: Promise<unknown> | undefined) => void p?.catch(fail)
const cycle: Record<Repeat, Repeat> = { off: 'all', all: 'one', one: 'off' }

export interface What { context?: string; uri?: string; uris?: string[]; shuffle?: boolean }

export const spotify: External & { play: (what: What) => Promise<void>; enqueue: (uri: string) => void } = {
  play: async ({ shuffle, ...what }: What) => {
    wanted = { shuffle, ...what }
    haltUntil = -Infinity
    left = -Infinity
    plan = null
    // Muss noch im Klick passieren, sonst blockiert die WebView den Ton.
    guard(sdk?.activateElement?.())
    useSpotify.setState({ loading: true })
    try {
      if (useSession.getState().playing) await api.transport('pause')
      const id = await ready()
      if (!useSpotify.getState().active) await api.spotifyControl('transfer', { device: id })
      if (shuffle !== undefined) await api.spotifyControl('shuffle', { on: shuffle, device: id }).catch(() => {})
      try {
        await api.spotifyControl('play', { ...what, device: id })
      } catch (e) {
        // Direkt nach der Anmeldung kennt Spotify das neue Gerät manchmal noch nicht.
        if (!message(e).includes('Kein aktives')) throw e
        await pause(900)
        await api.spotifyControl('play', { ...what, device: id })
      }
    } catch (e) {
      useSpotify.setState({ loading: false })
      fail(e)
    }
  },
  toggle: () => {
    clearHalt()
    guard(useSpotify.getState().now?.playing ? sdk?.pause() : sdk?.resume())
  },
  next: () => (plan ? takePlan() : guard(sdk?.nextTrack())),
  edit: (op) => {
    if (!shown) return
    const now = following(shown)
    if (op.op === 'undo') plan = earlier
    else if (op.op !== 'clear') {
      const at = useSession.getState().queue.upcoming.findIndex((e) => e.id === op.id)
      if (at < 0) return
      const next = [...now]
      const [x] = next.splice(at, 1)
      if (op.op === 'move') next.splice(op.index, 0, x!)
      if (!plan) void findTail()
      earlier = now
      plan = next
    }
    publish()
  },
  previous: () => guard(sdk?.previousTrack()),
  seek: (ms: number) => {
    const { now } = useSpotify.getState()
    if (!now) return
    const to = Math.round(Math.max(0, Math.min(ms, now.durationMs)))
    clock.sync(to, now.durationMs, 1, now.playing)
    guard(sdk?.seek(to))
  },
  jump: (track) => {
    const context = useSpotify.getState().now?.context
    // Aus den Lieblingssongs und einzelnen Titeln gibt es keinen Zusammenhang, den Spotify fortsetzen könnte.
    const rest = [track, ...queued.map(guest)].map((x) => x.uri)
    void spotify.play(context && /:(playlist|album):/.test(context) ? { context, uri: track.uri } : { uris: rest.slice(rest.lastIndexOf(track.uri)) })
  },
  shuffle: () => guard(api.spotifyControl('shuffle', { on: !useSpotify.getState().now?.shuffle })),
  repeat: () => guard(api.spotifyControl('repeat', { mode: cycle[useSpotify.getState().now?.repeat ?? 'off'] })),
  like: async () => {
    const { now, liked, likedTotal } = useSpotify.getState()
    if (!now) return
    useSpotify.setState({ liked: !liked, likedTotal: likedTotal + (liked ? -1 : 1) })
    try {
      await api.spotifyControl('like', { uri: now.uri, on: !liked })
      memory.delete('/me/tracks?limit=50')
    } catch (e) {
      useSpotify.setState({ liked, likedTotal })
      fail(e)
    }
  },
  enqueue: (uri: string) => void api.spotifyControl('queue', { uri }).then(() => toast({ text: t('Zur Warteschlange hinzugefügt') }), fail),
  /** Lokale Musik übernimmt, Spotify verstummt. */
  stopAtEnd: (on) => {
    stopping = on
  },
  leave: () => {
    stopping = false
    left = performance.now()
    guard(sdk?.pause())
    useSpotify.setState({ active: false })
    release()
    unloadLater()
  },
}

guestPlayer.play = (tracks, start, shuffle) => {
  const uris = tracks.map((x) => x.uri)
  void spotify.play({ uris: (shuffle ? uris.sort(() => Math.random() - 0.5) : uris.slice(start)).slice(0, 300), shuffle: false })
}
guestPlayer.enqueue = (tracks) => {
  void (async () => {
    for (const x of tracks) await api.spotifyControl('queue', { uri: x.uri })
    toast({ text: t('Zur Warteschlange hinzugefügt') })
  })().catch(fail)
}
guestPlayer.surprise = () => {
  const { connected, playlists, albums } = useSpotify.getState()
  const pool = [...playlists, ...albums]
  if (!connected || !pool.length) return false
  void spotify.play({ context: pool[Math.floor(Math.random() * pool.length)]!.uri, shuffle: true })
  return true
}

export async function addToPlaylist(playlist: SpPlaylist, tracks: Track[]) {
  try {
    await api.spotifyControl('add', { playlist: playlist.id, uris: tracks.map((x) => x.uri) })
    for (const k of memory.keys()) if (k.startsWith(`/playlists/${playlist.id}`)) memory.delete(k)
    toast({ text: t('Zu „{x}“ hinzugefügt', { x: playlist.name }) })
  } catch (e) {
    fail(e)
  }
}

export async function createSpotifyPlaylist(name: string, description: string, tracks: Track[]) {
  const made = await api.spotifyControl<SpPlaylist>('create', { name, description })
  if (tracks.length) await api.spotifyControl('add', { playlist: made.id, uris: tracks.map((x) => x.uri) })
  // Spotify nennt die neue Playlist nicht immer sofort in der Liste, deshalb steht sie gleich vorn.
  useSpotify.setState((s) => ({ playlists: [made, ...s.playlists.filter((p) => p.id !== made.id)] }))
  return made
}

export async function likeTracks(tracks: Track[]) {
  try {
    for (const x of tracks) await api.spotifyControl('like', { uri: x.uri, on: true })
    memory.delete('/me/tracks?limit=50')
    const { now, likedTotal } = useSpotify.getState()
    useSpotify.setState({ likedTotal: likedTotal + tracks.length, ...(tracks.some((x) => x.uri === now?.uri) ? { liked: true } : {}) })
    toast({ text: t('Zu Lieblingssongs hinzugefügt') })
  } catch (e) {
    fail(e)
  }
}

// Verlauf

/** Spotify nennt die letzten 50 Titel, auch die von anderen Geräten. Das Backend zählt jeden nur einmal. */
export async function syncPlays() {
  if (!useSpotify.getState().connected) return
  try {
    const { items } = await read<{ items: { track: SpTrack | null; played_at: string }[] }>('/me/player/recently-played?limit=50')
    const plays = items.flatMap(({ track: x, played_at }) => {
      const playedAt = Date.parse(played_at)
      if (!x || !Number.isFinite(playedAt)) return []
      const data = { uri: x.uri, name: x.name, duration_ms: x.duration_ms, artists: x.artists.map((a) => ({ name: a.name, uri: a.uri })), album: x.album && { name: x.album.name, uri: x.album.uri, images: x.album.images } }
      return [{ uri: x.uri, playedAt, ms: x.duration_ms, data }]
    })
    if (await api.addSpotifyPlays(plays)) useSpotify.setState((s) => ({ heard: s.heard + 1 }))
  } catch {
    // Der Verlauf holt das beim nächsten Titel nach.
  }
}

/** Holt neue Freigaben mit der gespeicherten Client-ID, Bibliothek und Verlauf bleiben. */
export async function renew() {
  try {
    await api.spotifyConnect(useSettings.getState().spotifyId)
    memory.clear()
    useSpotify.setState((s) => ({ heard: s.heard + 1 }))
    toast({ text: t('Mit Spotify verbunden') })
    await loadLibrary()
  } catch (e) {
    fail(e)
  }
}

function forget() {
  unload()
  release()
  memory.clear()
  useSpotify.setState({ connected: false, ...EMPTY })
}

export async function connect(clientId: string) {
  await api.spotifyConnect(clientId)
  useSpotify.setState({ connected: true, ...EMPTY })
  void loadLibrary()
  void syncPlays()
}

export async function disconnect() {
  await api.spotifyDisconnect()
  forget()
}

/** Die Lautstärke der Leiste gilt für beide Quellen. */
export function watchSession() {
  return useSession.subscribe((s, old) => {
    if (s.volume !== old.volume || s.muted !== old.muted) guard(sdk?.setVolume(loudness()))
  })
}
