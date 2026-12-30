import { create } from 'zustand'
import { api, message, type QueueEdit } from '@/lib/api'
import { clock } from '@/lib/clock'
import { t } from '@/lib/i18n'
import type { AudioSettings, Entry, Playback, PlayContext, Queue, Repeat, Timer, Track } from '@/lib/types'
import { useLibrary } from './library'
import { toast } from './toast'

type Meta = Omit<Playback, 'positionMs'>

interface Store extends Meta {
  queue: Queue
  /** Titel einer fremden Quelle, der gerade die Wiedergabe belegt. */
  foreign: Track | null
  audio: AudioSettings | null
  download: { trackId: number; ratio: number | null } | null
  receive: (p: Playback) => void
}

const EMPTY: Queue = { current: null, manual: [], upcoming: [], past: [], context: null }

let local: Playback | null = null
let localQueue: Queue = EMPTY

export const useSession = create<Store>()((set, get) => ({
  trackId: null,
  entryId: null,
  context: null,
  playing: false,
  loading: false,
  durationMs: 0,
  speed: 1,
  volume: 0.7,
  muted: false,
  shuffle: false,
  repeat: 'off',
  timer: null,
  deviceId: null,
  deviceName: '',
  queue: EMPTY,
  foreign: null,
  audio: null,
  download: null,
  receive: (p) => {
    const started = p.playing && !local?.playing
    local = p
    if (external.current) {
      // Lokale Musik startet: Die fremde Quelle macht Platz und dieser Stand wird sichtbar.
      if (started) return external.current.leave()
      return set({ timer: p.timer, volume: p.volume, muted: p.muted, deviceId: p.deviceId, deviceName: p.deviceName })
    }
    const { positionMs, ...meta } = p
    const track = p.trackId ? useLibrary.getState().byId.get(p.trackId) : undefined
    clock.sync(positionMs, p.durationMs, track && track.kind !== 'music' ? p.speed : 1, p.playing)
    const old = get() as unknown as Record<string, unknown>
    // Der sekündliche Abgleich ändert nur die Uhr und löst kein Rendern aus.
    const changed = Object.entries(meta).filter(([k, v]) => JSON.stringify(old[k]) !== JSON.stringify(v))
    if (changed.length) set(Object.fromEntries(changed) as Partial<Store>)
  },
}))

const fail = (e: unknown) => void toast({ text: message(e), tone: 'error' })
const cycle: Record<Repeat, Repeat> = { off: 'all', all: 'one', one: 'off' }

/** Bedienung einer fremden Quelle, solange sie die Wiedergabeleiste belegt. */
export interface External { toggle: () => void; next: () => void; previous: () => void; seek: (ms: number) => void; shuffle: () => void; repeat: () => void; like: () => unknown; jump: (track: Track) => void; leave: () => void; stopAtEnd: (on: boolean) => void; edit: (op: QueueEdit) => void }
export const external: { current: External | null } = { current: null }

/** Spielt Titel, die nicht aus der eigenen Bibliothek kommen. Die Quelle trägt sich beim Laden ein. */
export const guestPlayer: { play: (tracks: Track[], start: number, shuffle?: boolean) => void; enqueue: (tracks: Track[]) => void; surprise: () => boolean } = { play: () => {}, enqueue: () => {}, surprise: () => false }
/** Solange eine Klangänderung unterwegs ist, wäre die Rückmeldung der vorigen schon veraltet. */
export const audioBusy = { current: false }

const isGuest = (x: Track | undefined) => x?.source === 'spotify'

/** Titel fremder Quellen haben negative Nummern und stehen nie in der Bibliothek. */
const guests = new Map<number, Track>()
export const trackById = (id: number) => (id < 0 ? guests.get(id) : useLibrary.getState().byId.get(id))

export interface Foreign { track: Track; past: Track[]; upcoming: Track[]; positionMs: number; durationMs: number; playing: boolean; shuffle: boolean; repeat: Repeat; context: PlayContext | null }

/** Zeigt einen fremden Titel überall dort, wo sonst der lokale steht: Player, Text, Kino, Farben. */
export function showForeign(source: External, x: Foreign) {
  if (!external.current) localQueue = useSession.getState().queue
  external.current = source
  guests.clear()
  for (const y of [...x.past, ...x.upcoming, x.track]) guests.set(y.id, y)
  // Steht ein Titel mehrfach in der Liste, braucht jeder Eintrag eine eigene Nummer.
  const seen = new Map<number, number>()
  const entry = (y: Track): Entry => {
    const n = seen.get(y.id) ?? 0
    seen.set(y.id, n + 1)
    return { id: y.id - n * 1e6, trackId: y.id, manual: false }
  }
  const current = entry(x.track)
  clock.sync(x.positionMs, x.durationMs, 1, x.playing)
  useSession.setState({
    foreign: x.track, trackId: x.track.id, entryId: x.track.id, context: x.context, playing: x.playing, loading: false, durationMs: x.durationMs, speed: 1, shuffle: x.shuffle, repeat: x.repeat,
    queue: { current, manual: [], past: x.past.map(entry), upcoming: x.upcoming.map(entry), context: x.context },
  })
}

export function endForeign() {
  if (!external.current) return
  external.current = null
  guests.clear()
  useSession.setState({ foreign: null, queue: localQueue })
  if (local) useSession.getState().receive(local)
}

export const receiveQueue = (queue: Queue) => {
  if (external.current) localQueue = queue
  else useSession.setState({ queue })
}

export const player = {
  toggle: () => {
    if (external.current) return external.current.toggle()
    const s = useSession.getState()
    if (!s.trackId) return player.surprise()
    void api.transport(s.playing ? 'pause' : 'play').catch(fail)
  },
  next: () => external.current ? external.current.next() : void api.transport('next').catch(fail),
  previous: () => external.current ? external.current.previous() : void api.transport('previous').catch(fail),
  seek: (ms: number) => {
    if (external.current) return external.current.seek(ms)
    const s = useSession.getState()
    const from = clock.now()
    const target = Math.max(0, Math.min(ms, s.durationMs))
    const track = s.trackId ? useLibrary.getState().byId.get(s.trackId) : undefined
    clock.sync(target, s.durationMs, 1, s.playing)
    void api.transport('seek', target).catch(fail)
    // Bei gesprochenen Inhalten ist die alte Stelle nach einem weiten Sprung schwer wiederzufinden.
    if (track && track.kind !== 'music' && Math.abs(target - from) > 60_000) {
      toast({ text: t('Sprung ausgeführt'), action: { label: t('Zurück zur alten Stelle'), run: () => player.seek(from) } })
    }
  },
  nudge: (delta: number) => player.seek(clock.now() + delta),
  edit: (op: QueueEdit) => {
    if (external.current) external.current.edit(op)
    else void api.editQueue(op).catch(fail)
  },
  jump: (entry: number) => {
    const { queue } = useSession.getState()
    const hit = external.current && [...queue.upcoming, ...queue.past].find((e) => e.id === entry)
    const guest = hit && trackById(hit.trackId)
    if (guest) external.current!.jump(guest)
    else void api.transport('jump', entry).catch(fail)
  },
  speed: (v: number) => void api.transport('speed', v).catch(fail),
  volume: (v: number, muted = false) => {
    useSession.setState({ volume: v, muted })
    void api.setVolume(v, muted).catch(fail)
  },
  mute: () => {
    const s = useSession.getState()
    player.volume(s.volume || 0.5, !s.muted)
  },
  like: () => {
    if (external.current) return void external.current.like()
    const id = useSession.getState().trackId
    if (id !== null) void useLibrary.getState().toggleLike(id)
  },
  shuffle: () => {
    if (external.current) return external.current.shuffle()
    const on = !useSession.getState().shuffle
    useSession.setState({ shuffle: on })
    void api.setModes({ shuffle: on }).catch(fail)
  },
  repeat: () => {
    if (external.current) return external.current.repeat()
    const repeat = cycle[useSession.getState().repeat]
    useSession.setState({ repeat })
    void api.setModes({ repeat }).catch(fail)
  },
  /** Es spielt immer eine Quelle am Stück: Der gewählte Titel entscheidet, welche. */
  play: (context: PlayContext, tracks: Track[], start?: number, shuffle?: boolean) => {
    const first = tracks[start ?? 0]
    if (isGuest(first)) {
      const same = tracks.filter(isGuest)
      return guestPlayer.play(same, same.indexOf(first!), shuffle)
    }
    const usable = tracks.filter((x) => !x.missing && !isGuest(x))
    if (!usable.length) return void toast({ text: t('Keiner dieser Titel ist gerade verfügbar'), tone: 'error' })
    const at = start === undefined ? undefined : usable.indexOf(tracks[start]!)
    void api.playContext(context, usable.map((x) => x.id), at !== undefined && at >= 0 ? at : undefined, shuffle).catch(fail)
  },
  enqueue: (tracks: Track[], next = false) => {
    const guests = tracks.filter(isGuest)
    if (guests.length) return guestPlayer.enqueue(guests)
    void api
      .enqueue(tracks.map((x) => x.id), next)
      .then(() => toast({ text: next ? t('Läuft als Nächstes') : t('Zur Warteschlange hinzugefügt') }))
      .catch(fail)
  },
  /** Zufälliger Titel, die letzten fünf bleiben außen vor, solange genug übrig sind. */
  surprise: () => {
    const { music } = useLibrary.getState()
    const pool = music.filter((x) => !x.missing)
    if ((!pool.length || external.current) && guestPlayer.surprise()) return
    if (!pool.length) return void toast({ text: t('Die Bibliothek ist noch leer') })
    const { queue } = useSession.getState()
    const recent = new Set([...queue.past.slice(-5), ...(queue.current ? [queue.current] : [])].slice(-5).map((e) => e.trackId))
    const rest = pool.filter((x) => !recent.has(x.id))
    const from = rest.length ? rest : pool
    const pick = from[Math.floor(Math.random() * from.length)]!
    player.play({ kind: 'surprise', id: 'all', title: t('Überraschung') }, [pick, ...pool.filter((x) => x.id !== pick.id)], 0)
  },
  timer: (timer: Timer | null, trackEnd = false) => {
    if (external.current) {
      external.current.stopAtEnd(trackEnd)
      if (trackEnd) return useSession.setState({ timer: { kind: 'trackEnd', entry: 0 } })
      useSession.setState({ timer })
    }
    void api.setTimer(timer, trackEnd).catch(fail)
  },
}

export const useCurrentTrack = () => {
  const foreign = useSession((s) => s.foreign)
  const id = useSession((s) => s.trackId)
  const own = useLibrary((s) => (id === null ? undefined : s.byId.get(id)))
  return foreign ?? own
}
