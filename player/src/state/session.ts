import { create } from 'zustand'
import { api, message } from '@/lib/api'
import { clock } from '@/lib/clock'
import { t } from '@/lib/i18n'
import type { AudioSettings, Playback, PlayContext, Queue, Repeat, Timer, Track } from '@/lib/types'
import { useLibrary } from './library'
import { toast } from './toast'

type Meta = Omit<Playback, 'positionMs'>

interface Store extends Meta {
  queue: Queue
  audio: AudioSettings | null
  download: { trackId: number; ratio: number | null } | null
  receive: (p: Playback) => void
}

const EMPTY: Queue = { current: null, manual: [], upcoming: [], past: [], context: null }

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
  audio: null,
  download: null,
  receive: (p) => {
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
export interface External { toggle: () => void; next: () => void; previous: () => void; nudge: (delta: number) => void; shuffle: () => void; repeat: () => void; like: () => unknown }
export const external: { current: External | null } = { current: null }

export const player = {
  toggle: () => {
    const s = useSession.getState()
    if (!s.trackId) return player.surprise()
    void api.transport(s.playing ? 'pause' : 'play').catch(fail)
  },
  next: () => void api.transport('next').catch(fail),
  previous: () => void api.transport('previous').catch(fail),
  seek: (ms: number) => {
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
  jump: (entry: number) => void api.transport('jump', entry).catch(fail),
  speed: (v: number) => void api.transport('speed', v).catch(fail),
  volume: (v: number, muted = false) => {
    useSession.setState({ volume: v, muted })
    void api.setVolume(v, muted).catch(fail)
  },
  mute: () => {
    const s = useSession.getState()
    player.volume(s.volume || 0.5, !s.muted)
  },
  shuffle: () => {
    const on = !useSession.getState().shuffle
    useSession.setState({ shuffle: on })
    void api.setModes({ shuffle: on }).catch(fail)
  },
  repeat: () => {
    const repeat = cycle[useSession.getState().repeat]
    useSession.setState({ repeat })
    void api.setModes({ repeat }).catch(fail)
  },
  play: (context: PlayContext, tracks: Track[], start?: number, shuffle?: boolean) => {
    const usable = tracks.filter((x) => !x.missing)
    if (!usable.length) return void toast({ text: t('Keiner dieser Titel ist gerade verfügbar'), tone: 'error' })
    const at = start === undefined ? undefined : usable.indexOf(tracks[start]!)
    void api.playContext(context, usable.map((x) => x.id), at !== undefined && at >= 0 ? at : undefined, shuffle).catch(fail)
  },
  enqueue: (tracks: Track[], next = false) => {
    void api
      .enqueue(tracks.map((x) => x.id), next)
      .then(() => toast({ text: next ? t('Läuft als Nächstes') : t('Zur Warteschlange hinzugefügt') }))
      .catch(fail)
  },
  /** Zufälliger Titel, die letzten fünf bleiben außen vor, solange genug übrig sind. */
  surprise: () => {
    const { music } = useLibrary.getState()
    const pool = music.filter((x) => !x.missing)
    if (!pool.length) return void toast({ text: t('Die Bibliothek ist noch leer') })
    const { queue } = useSession.getState()
    const recent = new Set([...queue.past.slice(-5), ...(queue.current ? [queue.current] : [])].slice(-5).map((e) => e.trackId))
    const rest = pool.filter((x) => !recent.has(x.id))
    const from = rest.length ? rest : pool
    const pick = from[Math.floor(Math.random() * from.length)]!
    player.play({ kind: 'surprise', id: 'all', title: t('Überraschung') }, [pick, ...pool.filter((x) => x.id !== pick.id)], 0)
  },
  timer: (timer: Timer | null, trackEnd = false) => void api.setTimer(timer, trackEnd).catch(fail),
}

export const useCurrentTrack = () => {
  const id = useSession((s) => s.trackId)
  return useLibrary((s) => (id === null ? undefined : s.byId.get(id)))
}
