import { useSettings, type Settings } from '@/state/settings'
import { blend, PRESETS, readable } from './color'
import { setMotion } from './motion'
import { ticker } from './ticker'
import type { Palette } from './types'

const FONTS: Record<Settings['font'], string> = {
  inter: "'Inter Variable', system-ui, sans-serif",
  system: "'Segoe UI Variable Text', system-ui, -apple-system, sans-serif",
  serif: "'Source Serif 4 Variable', Georgia, serif",
  legible: "'Atkinson Hyperlegible Next Variable', system-ui, sans-serif",
}

/** Aktuelle Farben für Shader, mit weichem Übergang vom sichtbaren Mischwert aus. */
export const palette: { value: Palette; listeners: Set<(p: Palette) => void> } = {
  value: PRESETS.violett!,
  listeners: new Set(),
}

export function resolvePalette(s: Settings, cover: Palette | null): Palette {
  const base = PRESETS[s.palette] ?? PRESETS.violett!
  let p: Palette = s.autoColor && cover ? cover : base
  if (s.ground) p = { ...p, ground: s.ground, light: s.autoColor && cover ? cover.light : blend(s.ground, '#ffffff', 0.22) }
  if (s.accent) p = { ...p, action: s.accent, light: blend(p.ground, s.accent, 0.38) }
  if (s.mode === 'classic') p = { ...p, ground: '#0b0b0d' }
  if (s.mode === 'oled') p = { ...p, ground: '#000000', light: blend(p.light, '#000000', 0.45), second: blend(p.second, '#000000', 0.5) }
  return p
}

export function isPerformance(s: Settings, focused: boolean) {
  return s.performance === 'on' || (s.performance === 'auto' && !focused)
}

export interface Env { systemReduced: boolean; focused: boolean }

export function applyTheme(s: Settings, cover: Palette | null, env: Env) {
  const root = document.documentElement
  const p = resolvePalette(s, cover)
  const reduced = s.reducedMotion === 'on' || (s.reducedMotion === 'system' && env.systemReduced)
  const perf = isPerformance(s, env.focused)
  const solid = s.reduceTransparency || s.performance === 'on' || s.mode === 'oled'
  const set = (k: string, v: string) => root.style.setProperty(k, v)
  set('--ground', p.ground)
  set('--light', p.light)
  set('--second', p.second)
  set('--action', readable(p.action, p.ground))
  set('--font-ui', FONTS[s.font])
  set('--scale', String(s.fontScale))
  set('--round', String(s.radius))
  set('--panel-alpha', String(solid ? 1 : s.opacity))
  set('--blur', solid ? '0px' : `${s.blur}px`)
  set('--glow', String(s.mode === 'classic' ? 0 : s.glow))
  set('--pace', String(1 / s.motionSpeed))
  set('--sidebar', `${s.sidebarWidth}px`)
  root.dataset.mode = s.mode
  root.dataset.motion = reduced ? 'reduced' : 'full'
  root.dataset.contrast = s.highContrast ? 'high' : 'normal'
  root.dataset.solid = String(solid)
  root.dataset.perf = String(perf)
  setMotion(s.motionSpeed, reduced)
  ticker.setLimit(perf ? 30 : s.fps)
  if (JSON.stringify(palette.value) !== JSON.stringify(p)) {
    palette.value = p
    palette.listeners.forEach((l) => l(p))
  }
}

export const quality = () => {
  const s = useSettings.getState()
  return { perf: document.documentElement.dataset.perf === 'true', particles: s.particles, glow: s.glow, dj: s.dj, reduced: document.documentElement.dataset.motion === 'reduced' }
}
