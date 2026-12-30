import { create } from 'zustand'
import { flight, type Slot } from '@/lib/flight'
import { curve, time } from '@/lib/motion'
import { useSettings } from './settings'

export type View =
  | 'home' | 'search' | 'library' | 'liked' | 'history' | 'local' | 'themes' | 'playlist' | 'album' | 'artist' | 'track' | 'radio'
  | 'podcasts' | 'feed' | 'episode' | 'books' | 'book' | 'profile' | 'settings' | 'spotify'

export interface Route { view: View; id?: string; key: number; state: Record<string, unknown> }
export type Stage = 'none' | 'player' | 'lyrics' | 'cinema'
export type Panel = 'queue' | null
export type Overlay = 'search' | 'mix' | 'recap' | null

interface Store {
  history: Route[]
  index: number
  /** 1 vorwärts, -1 zurück. Bestimmt die Richtung der Seitenbewegung. */
  direction: 1 | -1
  stage: Stage
  /** Ansicht, zu der Escape aus dem Kino zurückkehrt. */
  beforeCinema: Stage
  panel: Panel
  overlay: Overlay
  mixPair: [number, number] | null
  fullscreen: boolean
  maximized: boolean
  go: (view: View, id?: string, state?: Record<string, unknown>) => void
  back: () => void
  forward: () => void
  remember: (patch: Record<string, unknown>) => void
  setStage: (s: Stage) => void
  setPanel: (p: Panel) => void
  setOverlay: (o: Overlay) => void
}

let key = 0
const scroll = new Map<number, { top: number; focus: string | null }>()
export const scrollMemory = scroll

const slotFor = (s: Stage): Slot => (s === 'none' ? 'bar' : s === 'cinema' ? `cinema:${useSettings.getState().cinema}` : s)

const same = (r: Route | undefined, view: View, id?: string) => r?.view === view && r.id === id

export const useUi = create<Store>()((set, get) => ({
  history: [{ view: 'home', key: 0, state: {} }],
  index: 0,
  direction: 1,
  stage: 'none',
  beforeCinema: 'none',
  panel: null,
  overlay: null,
  mixPair: null,
  fullscreen: false,
  maximized: false,
  go: (view, id, state = {}) => {
    const { history, index, stage } = get()
    if (stage !== 'none') get().setStage('none')
    if (same(history[index], view, id)) return
    const next = [...history.slice(0, index + 1), { view, id, key: ++key, state }].slice(-60)
    const alive = new Set(next.map((r) => r.key))
    for (const k of scroll.keys()) if (!alive.has(k)) scroll.delete(k)
    set({ history: next, index: next.length - 1, direction: 1 })
    if (!id) useSettings.getState().set({ lastRoute: view })
  },
  back: () => {
    const { index } = get()
    if (index > 0) set({ index: index - 1, direction: -1 })
  },
  forward: () => {
    const { index, history } = get()
    if (index < history.length - 1) set({ index: index + 1, direction: 1 })
  },
  remember: (patch) => {
    const { history, index } = get()
    set({ history: history.map((r, i) => (i === index ? { ...r, state: { ...r.state, ...patch } } : r)) })
  },
  setStage: (stage) => {
    const from = get().stage
    if (from === stage) return
    set({ stage, beforeCinema: stage === 'cinema' ? from : get().beforeCinema, ...(stage !== 'none' ? { panel: null } : {}) })
    const toBar = stage === 'none'
    const duration = toBar ? time.fromCover : from === 'none' ? time.toCover : stage === 'cinema' || from === 'cinema' ? time.toCinema : time.toLyrics
    void flight.fly(slotFor(stage), { duration, curve: curve.glide })
  },
  setPanel: (panel) => set({ panel }),
  setOverlay: (overlay) => set({ overlay }),
}))

export const useRoute = () => useUi((s) => s.history[s.index]!)

/** Zustand, der beim Zurückgehen wieder da ist, etwa Filter einer Ansicht. */
export function useRouteState<T>(name: string, initial: T): [T, (v: T) => void] {
  const route = useRoute()
  const value = (route.state[name] as T | undefined) ?? initial
  return [value, (v) => useUi.getState().remember({ [name]: v })]
}

/** Escape schließt immer nur die oberste Ebene. */
export function closeTop(): boolean {
  const s = useUi.getState()
  if (s.overlay) {
    s.setOverlay(null)
    return true
  }
  if (s.stage === 'cinema') {
    s.setStage(s.beforeCinema)
    return true
  }
  if (s.stage === 'lyrics') {
    s.setStage('player')
    return true
  }
  if (s.stage === 'player') {
    s.setStage('none')
    return true
  }
  if (s.panel) {
    s.setPanel(null)
    return true
  }
  return false
}
