import { create } from 'zustand'
import { api, message } from '@/lib/api'
import { PlaybackClock } from '@/lib/clock'
import { t } from '@/lib/i18n'
import type { Repeat } from '@/lib/types'
import { external, useSession } from './session'
import { toast } from './toast'

export interface Img { url: string; width?: number | null }
export interface Ref { id: string; uri: string; name: string }
export interface SpAlbum extends Ref { images: Img[]; artists: Ref[]; release_date?: string; total_tracks?: number; album_type?: string }
export interface SpTrack { id: string | null; uri: string; name: string; artists: Ref[]; album?: SpAlbum; duration_ms: number; explicit?: boolean; is_playable?: boolean }
export interface SpArtist extends Ref { images: Img[] }
export interface SpPlaylist extends Ref { images: Img[] | null; description?: string | null; owner?: { id: string; display_name?: string | null }; items?: { total: number }; tracks?: { total: number } }
export interface Me { id: string; display_name: string | null }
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
  next: { uri: string; name: string; artists: string }[]
}

interface Store {
  connected: boolean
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
}

const EMPTY = { active: false, loading: false, problem: null, now: null, liked: false, me: null, likedTotal: 0, playlists: [], albums: [], artists: [], libraryError: null }
export const useSpotify = create<Store>()(() => ({ connected: false, ...EMPTY }))
export const spotifyClock = new PlaybackClock()

const fail = (e: unknown) => {
  const text = message(e)
  if (/abgelaufen|nicht verbunden/.test(text)) forget()
  toast({ text, tone: 'error' })
}

// Daten

export const idOf = (uri: string) => uri.split(':').pop() ?? ''
const pathOf = (url: string) => {
  const u = new URL(url)
  return u.pathname.replace(/^\/v1/, '') + u.search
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

export async function loadLibrary() {
  useSpotify.setState({ libraryError: null })
  try {
    const [me, liked, playlists, albums, artists] = await Promise.all([
      read<Me>('/me'),
      read<{ total: number }>('/me/tracks?limit=1'),
      all<SpPlaylist>('/me/playlists?limit=50', 500),
      all<{ album: SpAlbum }>('/me/albums?limit=50', 500),
      all<SpArtist>('/me/following?type=artist&limit=50', 200, (v: { artists: Page<SpArtist> }) => v.artists),
    ])
    if (!useSpotify.getState().connected) return
    useSpotify.setState({ me, likedTotal: liked.total, playlists, albums: albums.map((x) => x.album), artists })
  } catch (e) {
    useSpotify.setState({ libraryError: message(e) })
  }
}

// Wiedergabe über das Web Playback SDK

interface SdkTrack { uri: string; name: string; duration_ms: number; artists: { name: string; uri: string }[]; album: { name: string; uri: string; images: Img[] } }
interface SdkState { paused: boolean; position: number; duration: number; shuffle: boolean; repeat_mode: 0 | 1 | 2; context: { uri: string | null } | null; track_window: { current_track: SdkTrack | null; next_tracks: SdkTrack[] } }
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

const ref = (x: { name: string; uri: string }): Ref => ({ ...x, id: idOf(x.uri) })

function receive(s: SdkState | null) {
  const track = s?.track_window.current_track
  if (!s || !track) {
    spotifyClock.sync(0, 0, 1, false)
    external.current = null
    return useSpotify.setState({ active: false, now: null, loading: false })
  }
  const before = useSpotify.getState()
  spotifyClock.sync(s.position, s.duration, 1, !s.paused)
  const now: Now = {
    uri: track.uri, name: track.name, artists: track.artists.map(ref), album: { id: idOf(track.album.uri), name: track.album.name }, images: track.album.images,
    durationMs: s.duration, playing: !s.paused, shuffle: s.shuffle, repeat: (['off', 'all', 'one'] as const)[s.repeat_mode], context: s.context?.uri ?? null,
    next: s.track_window.next_tracks.map((x) => ({ uri: x.uri, name: x.name, artists: x.artists.map((a) => a.name).join(', ') })),
  }
  const active = before.active || (now.playing && performance.now() - left > 1500)
  if (active) external.current = spotify
  useSpotify.setState({ now, active, loading: false })
  if (before.now?.uri !== now.uri) {
    useSpotify.setState({ liked: false })
    void read<boolean[]>(`/me/library/contains?uris=${encodeURIComponent(now.uri)}`).then(
      ([liked]) => useSpotify.getState().now?.uri === now.uri && useSpotify.setState({ liked: !!liked }),
      () => {},
    )
  }
}

/** Meldet die App als Spotify-Gerät an. Läuft nur im Hauptfenster. */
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
    p.addListener('playback_error', () => toast({ text: t('Spotify konnte diesen Titel nicht abspielen'), tone: 'error' }))
    await p.connect()
  } catch (e) {
    useSpotify.setState({ problem: message(e) })
  }
}

function ready(): Promise<string> {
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

export const spotify = {
  play: async ({ shuffle, ...what }: What) => {
    left = -Infinity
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
  toggle: () => guard(useSpotify.getState().now?.playing ? sdk?.pause() : sdk?.resume()),
  next: () => guard(sdk?.nextTrack()),
  previous: () => guard(sdk?.previousTrack()),
  seek: (ms: number) => {
    const { now } = useSpotify.getState()
    if (!now) return
    const to = Math.round(Math.max(0, Math.min(ms, now.durationMs)))
    spotifyClock.sync(to, now.durationMs, 1, now.playing)
    guard(sdk?.seek(to))
  },
  nudge: (delta: number) => spotify.seek(spotifyClock.now() + delta),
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
  leave: () => {
    left = performance.now()
    guard(sdk?.pause())
    external.current = null
    useSpotify.setState({ active: false })
  },
}

function forget() {
  sdk?.disconnect()
  sdk = null
  device = null
  external.current = null
  memory.clear()
  useSpotify.setState({ connected: false, ...EMPTY })
}

export async function connect(clientId: string) {
  await api.spotifyConnect(clientId)
  useSpotify.setState({ connected: true, ...EMPTY })
  void start()
  void loadLibrary()
}

export async function disconnect() {
  await api.spotifyDisconnect()
  forget()
}

/** Hält beide Quellen auseinander: Es spielt immer nur eine. */
export function watchSession() {
  return useSession.subscribe((s, old) => {
    if (s.playing && !old.playing && useSpotify.getState().active) spotify.leave()
    if (s.volume !== old.volume || s.muted !== old.muted) guard(sdk?.setVolume(loudness()))
  })
}
