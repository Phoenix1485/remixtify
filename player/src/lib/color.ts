import type { Palette } from './types'

export type Rgb = [number, number, number]

export const parse = (hex: string): Rgb => {
  const v = parseInt(hex.slice(1), 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}
export const hex = (c: Rgb) => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')
export const blend = (a: string, b: string, t: number) => {
  const [x, y] = [parse(a), parse(b)]
  return hex(x.map((v, i) => v + (y[i]! - v) * t) as Rgb)
}
export const isHex = (s: unknown): s is string => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s)

const linear = (v: number) => {
  const c = v / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}
export const luminance = (h: string) => {
  const [r, g, b] = parse(h).map(linear) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number]
  return (x + 0.05) / (y + 0.05)
}

/** Hellt eine Akzentfarbe auf, bis sie auf dem Grund als Text lesbar ist. */
export function readable(accent: string, ground: string, min = 4.5) {
  let c = accent
  for (let i = 0; i < 20 && contrast(c, ground) < min; i++) c = blend(c, '#ffffff', 0.12)
  return c
}

export const PRESETS: Record<string, Palette & { name: string }> = {
  nachtblau: { name: 'Nachtblau', ground: '#101829', light: '#275078', second: '#353d75', action: '#9ce2ff' },
  violett: { name: 'Violett', ground: '#19162e', light: '#353d75', second: '#573682', action: '#c6b4ff' },
  bernstein: { name: 'Bernstein', ground: '#231812', light: '#885330', second: '#6b3a1f', action: '#ffd28d' },
  rubin: { name: 'Rubin', ground: '#200e19', light: '#792338', second: '#5b2450', action: '#ffabb8' },
  petrol: { name: 'Petrol', ground: '#061c25', light: '#0b5262', second: '#14334c', action: '#8aefff' },
}
