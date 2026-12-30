import type { Track, Transition, VolumeCurve } from './types'
import { clamp } from './motion'

/** Dieselben Kurven wie in der Engine. */
export function gains(curve: VolumeCurve, u: number): [number, number] {
  u = clamp(u)
  const H = Math.PI / 2
  switch (curve) {
    case 'smooth': return [Math.cos(H * u), Math.sin(H * u)]
    case 'linear': return [1 - u, u]
    case 'overlap': return [Math.cos(H * Math.max(0, (u - 0.5) * 2)), Math.sin(H * Math.min(1, u * 2))]
    case 'rise': return [Math.cos(H * u ** 3), u ** 2.2]
    case 'cut': {
      const k = clamp((u - 0.5) * 60 + 0.5)
      return [1 - k, k]
    }
  }
}

export const bassGains = (eq: Transition['eq'], u: number): [number, number] | null => {
  if (eq === 'none') return null
  const k = eq === 'bassSwap' ? clamp((u - 0.5) * 12 + 0.5) : clamp(u)
  return [1 - k, k]
}

export const reliable = (x: Track) => ((x.bpmConfidence ?? 0) >= 0.35 && x.bpm ? x.bpm : null)

/** Dauer in Sekunden bei 4/4: Takte × 4 × 60 / BPM. */
export const barSeconds = (bars: number, bpm: number) => (bars * 240) / bpm

export function syncRatio(a: Track, b: Track): number | null {
  const [x, y] = [reliable(a), reliable(b)]
  if (!x || !y) return null
  return [x / y, (2 * x) / y, x / (2 * y)].find((r) => Math.abs(r - 1) <= 0.08) ?? null
}

/** Rastet einen Zeitpunkt auf den nächsten Taktanfang ein. */
export function snap(sec: number, x: Track): number {
  const bpm = reliable(x)
  if (!bpm) return sec
  const bar = 240 / bpm
  const first = x.firstBeat ?? 0
  return Math.max(0, first + Math.round((sec - first) / bar) * bar)
}

export const PRESETS: { id: string; name: string; volume: VolumeCurve; eq: Transition['eq']; filter: Transition['filter'] }[] = [
  { id: 'auto', name: 'Auto', volume: 'smooth', eq: 'bassSwap', filter: 'none' },
  { id: 'fade', name: 'Überblenden', volume: 'smooth', eq: 'none', filter: 'none' },
  { id: 'rise', name: 'Anstieg', volume: 'rise', eq: 'none', filter: 'highpassIn' },
  { id: 'blend', name: 'Verschmelzen', volume: 'overlap', eq: 'bassSwap', filter: 'none' },
  { id: 'wave', name: 'Welle', volume: 'smooth', eq: 'bassGlide', filter: 'highpassOut' },
  { id: 'melt', name: 'Schmelze', volume: 'smooth', eq: 'bassGlide', filter: 'lowpassOut' },
  { id: 'slam', name: 'Schlag', volume: 'cut', eq: 'none', filter: 'none' },
  { id: 'dissolve', name: 'Auflösen', volume: 'linear', eq: 'none', filter: 'lowpassOut' },
  { id: 'surge', name: 'Schub', volume: 'overlap', eq: 'bassSwap', filter: 'highpassOut' },
  { id: 'echo', name: 'Nachhall', volume: 'smooth', eq: 'none', filter: 'echoOut' },
  { id: 'none', name: 'Ohne Übergang', volume: 'cut', eq: 'none', filter: 'none' },
]
