import { create } from 'zustand'
import { api, message } from '@/lib/api'
import { isHex, PRESETS } from '@/lib/color'
import { setLang, type Lang } from '@/lib/i18n'
import type { Band } from '@/lib/types'

export const REVEALS = ['line', 'jump', 'mask', 'sheen'] as const
export const MOVES = ['calm', 'lift', 'grow', 'advance'] as const
export const INKS = ['white', 'accent'] as const
export interface LyricFx { reveal: (typeof REVEALS)[number]; move: (typeof MOVES)[number]; ink: (typeof INKS)[number] }

export interface EqPreset { name: string; pro: boolean; bands: Band[] }

export interface Settings {
  language: Lang
  onboarded: boolean
  name: string
  mode: 'glass' | 'classic' | 'oled'
  palette: string
  accent: string | null
  ground: string | null
  autoColor: boolean
  opacity: number
  blur: number
  glow: number
  motionSpeed: number
  particles: number
  font: 'inter' | 'system' | 'serif' | 'legible'
  fontScale: number
  sidebarWidth: number
  sidebarCollapsed: boolean
  radius: number
  look: string
  cinema: string
  lyricsFx: LyricFx
  cinemaFx: LyricFx
  lyricsSize: number
  lyricsIntensity: number
  lyricsTranslation: boolean
  onlineLyrics: boolean
  reducedMotion: 'system' | 'on' | 'off'
  highContrast: boolean
  reduceTransparency: boolean
  fps: number
  performance: 'off' | 'on' | 'auto'
  bandMode: 'basic' | 'pro'
  eqPreset: string
  eqCustom: EqPreset[]
  discord: boolean
  discordId: string
  miniOnTop: boolean
  miniSquare: boolean
  statistics: boolean
  autoUpdate: boolean
  shareQueue: boolean
  searches: string[]
  recents: { kind: string; id: string }[]
  spotifyId: string
  lastRoute: string
  libraryView: 'list' | 'grid'
  /** Hintergrund, Lichtring und Szenen folgen Bass und Schlag. */
  dj: boolean
  playerDock: 'bottom' | 'right'
  libraryFrom: 'all' | 'local' | 'spotify'
  librarySort: 'recent' | 'name' | 'artist'
  /** Nach dem letzten Titel mit Ähnlichem weiterspielen. */
  autoplay: boolean
  /** Was beim Schließen passiert, während Musik läuft. */
  background: 'ask' | 'stay' | 'quit'
  globalKeys: boolean
  shortcuts: Record<string, string>
  homeOrder: string[]
  homeHidden: string[]
}

export const DEFAULTS: Settings = {
  language: 'de',
  onboarded: false,
  name: '',
  mode: 'glass',
  palette: 'violett',
  accent: null,
  ground: null,
  autoColor: true,
  opacity: 0.65,
  blur: 24,
  glow: 0.5,
  motionSpeed: 1,
  particles: 0.6,
  font: 'inter',
  fontScale: 1,
  sidebarWidth: 288,
  sidebarCollapsed: false,
  radius: 1,
  look: 'galaxy',
  cinema: 'covers',
  lyricsFx: { reveal: 'mask', move: 'lift', ink: 'white' },
  cinemaFx: { reveal: 'mask', move: 'lift', ink: 'accent' },
  lyricsSize: 1,
  lyricsIntensity: 1,
  lyricsTranslation: true,
  onlineLyrics: true,
  reducedMotion: 'system',
  highContrast: false,
  reduceTransparency: false,
  fps: 60,
  performance: 'auto',
  bandMode: 'basic',
  eqPreset: 'flat',
  eqCustom: [],
  discord: false,
  discordId: '',
  miniOnTop: true,
  miniSquare: false,
  statistics: true,
  autoUpdate: true,
  shareQueue: false,
  searches: [],
  recents: [],
  spotifyId: '',
  lastRoute: 'home',
  libraryView: 'list',
  dj: false,
  playerDock: 'bottom',
  libraryFrom: 'all',
  librarySort: 'recent',
  autoplay: true,
  background: 'ask',
  globalKeys: false,
  shortcuts: { toggle: 'Control+Alt+Space', next: 'Control+Alt+ArrowRight', previous: 'Control+Alt+ArrowLeft', like: 'Control+Alt+KeyH', volumeUp: 'Control+Alt+ArrowUp', volumeDown: 'Control+Alt+ArrowDown', mini: 'Control+Alt+KeyP', show: 'Control+Alt+KeyR' },
  homeOrder: [],
  homeHidden: [],
}

const RANGES: Partial<Record<keyof Settings, [number, number]>> = {
  opacity: [0.2, 1],
  blur: [0, 48],
  glow: [0, 1],
  motionSpeed: [0.5, 2],
  particles: [0, 1],
  fontScale: [0.85, 1.35],
  sidebarWidth: [232, 360],
  radius: [0, 1.5],
  lyricsSize: [0.7, 1.6],
  lyricsIntensity: [0, 1.5],
  fps: [0, 240],
}
const CHOICES: Partial<Record<keyof Settings, readonly unknown[]>> = {
  language: ['de', 'en'],
  mode: ['glass', 'classic', 'oled'],
  palette: [...Object.keys(PRESETS), 'eigene'],
  font: ['inter', 'system', 'serif', 'legible'],
  reducedMotion: ['system', 'on', 'off'],
  performance: ['off', 'on', 'auto'],
  bandMode: ['basic', 'pro'],
  libraryView: ['list', 'grid'],
  playerDock: ['bottom', 'right'],
  libraryFrom: ['all', 'local', 'spotify'],
  background: ['ask', 'stay', 'quit'],
  librarySort: ['recent', 'name', 'artist'],
}

function validFx(v: unknown, d: LyricFx): LyricFx {
  const x = (v ?? {}) as Partial<LyricFx>
  return {
    reveal: REVEALS.includes(x.reveal as never) ? x.reveal! : d.reveal,
    move: MOVES.includes(x.move as never) ? x.move! : d.move,
    ink: INKS.includes(x.ink as never) ? x.ink! : d.ink,
  }
}

/** Übernimmt nur Felder mit passendem Typ und Wertebereich, alles andere bleibt beim Standard. */
export function sanitize(raw: unknown, base: Settings = DEFAULTS): Settings {
  if (!raw || typeof raw !== 'object') return { ...base }
  const src = raw as Record<string, unknown>
  const out: Record<string, unknown> = { ...base }
  for (const key of Object.keys(DEFAULTS) as (keyof Settings)[]) {
    if (!(key in src)) continue
    const v = src[key]
    const range = RANGES[key]
    if (range) {
      if (typeof v === 'number' && Number.isFinite(v)) out[key] = Math.min(range[1], Math.max(range[0], v))
    } else if (CHOICES[key]) {
      if (CHOICES[key].includes(v)) out[key] = v
    } else if (key === 'accent' || key === 'ground') {
      if (v === null || isHex(v)) out[key] = v
    } else if (key === 'lyricsFx' || key === 'cinemaFx') {
      out[key] = validFx(v, base[key])
    } else if (key === 'shortcuts') {
      const given = (v ?? {}) as Record<string, unknown>
      out[key] = Object.fromEntries(Object.entries(base.shortcuts).map(([k, d]) => [k, typeof given[k] === 'string' && given[k].length < 60 ? given[k] : d]))
    } else if (Array.isArray(DEFAULTS[key])) {
      if (Array.isArray(v)) out[key] = v
    } else if (typeof v === typeof DEFAULTS[key]) {
      out[key] = v
    }
  }
  return out as unknown as Settings
}

/** Teil der Einstellungen, der ein Theme ausmacht. Persönliche Daten gehören nicht in den Export. */
export const THEME_KEYS = [
  'mode', 'palette', 'accent', 'ground', 'autoColor', 'opacity', 'blur', 'glow', 'motionSpeed', 'particles', 'font', 'fontScale',
  'sidebarWidth', 'radius', 'look', 'cinema', 'lyricsFx', 'cinemaFx', 'lyricsSize', 'lyricsIntensity',
] as const satisfies readonly (keyof Settings)[]

export function exportTheme(s: Settings, name: string) {
  return JSON.stringify({ format: 'remixtify-theme', version: 1, name, theme: Object.fromEntries(THEME_KEYS.map((k) => [k, s[k]])) }, null, 2)
}

export function importTheme(text: string, base: Settings): Settings {
  let data: { format?: unknown; theme?: unknown }
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Die Datei enthält kein gültiges JSON')
  }
  if (data?.format !== 'remixtify-theme' || !data.theme || typeof data.theme !== 'object') throw new Error('Das ist keine Theme-Datei von Remixtify')
  const theme = Object.fromEntries(Object.entries(data.theme).filter(([k]) => (THEME_KEYS as readonly string[]).includes(k)))
  return sanitize(theme, base)
}

interface Store extends Settings {
  set: (patch: Partial<Settings>) => void
  /** Übernimmt einen Stand aus einem anderen Fenster, ohne ihn zurückzuschreiben. */
  receive: (raw: unknown) => void
  reset: (keys: readonly (keyof Settings)[]) => void
}

let timer: ReturnType<typeof setTimeout> | undefined

export const plain = (s: Settings): Settings => Object.fromEntries((Object.keys(DEFAULTS) as (keyof Settings)[]).map((k) => [k, s[k]])) as unknown as Settings

function persist() {
  clearTimeout(timer)
  timer = setTimeout(() => {
    api.saveSettings(plain(useSettings.getState())).catch((e) => console.error('Einstellungen nicht gespeichert:', message(e)))
  }, 80)
}

export const useSettings = create<Store>()((set, get) => ({
  ...DEFAULTS,
  set: (patch) => {
    if (patch.language) setLang(patch.language)
    set(patch)
    persist()
  },
  receive: (raw) => {
    const s = sanitize(raw)
    setLang(s.language)
    set(s)
  },
  reset: (keys) => get().set(Object.fromEntries(keys.map((k) => [k, DEFAULTS[k]])) as Partial<Settings>),
}))
