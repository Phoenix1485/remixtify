import type { Band, BandKind } from './types'
import { lerp } from './motion'

const RATE = 48000

/** Gleiche RBJ-Filter wie im Rust-Kern, damit die gezeichnete Kurve dem Ton entspricht. */
export function bandResponse(b: Band, freq: number, rate = RATE): number {
  const w0 = (2 * Math.PI * Math.min(b.freq, rate * 0.45)) / rate
  const [sin, cos] = [Math.sin(w0), Math.cos(w0)]
  const A = 10 ** (b.gain / 40)
  const alpha = sin / (2 * Math.max(b.q, 0.05))
  const r = 2 * Math.sqrt(A) * alpha
  let n: [number, number, number]
  let d: [number, number, number]
  if (b.kind === 'peak') {
    n = [1 + alpha * A, -2 * cos, 1 - alpha * A]
    d = [1 + alpha / A, -2 * cos, 1 - alpha / A]
  } else if (b.kind === 'lowShelf') {
    n = [A * (A + 1 - (A - 1) * cos + r), 2 * A * (A - 1 - (A + 1) * cos), A * (A + 1 - (A - 1) * cos - r)]
    d = [A + 1 + (A - 1) * cos + r, -2 * (A - 1 + (A + 1) * cos), A + 1 + (A - 1) * cos - r]
  } else {
    n = [A * (A + 1 + (A - 1) * cos + r), -2 * A * (A - 1 + (A + 1) * cos), A * (A + 1 + (A - 1) * cos - r)]
    d = [A + 1 - (A - 1) * cos + r, 2 * (A - 1 - (A + 1) * cos), A + 1 - (A - 1) * cos - r]
  }
  const w = (2 * Math.PI * freq) / rate
  const mag = ([a, b1, c]: [number, number, number]) => (a + b1 * Math.cos(w) + c * Math.cos(2 * w)) ** 2 + (b1 * Math.sin(w) + c * Math.sin(2 * w)) ** 2
  return 10 * Math.log10(mag(n) / mag(d))
}

export const response = (bands: Band[], freq: number) => bands.reduce((s, b) => s + bandResponse(b, freq), 0)

export function preamp(bands: Band[]): number {
  let max = 0
  for (let i = 0; i < 200; i++) max = Math.max(max, response(bands, 20 * 1000 ** (i / 199)))
  return max === 0 ? 0 : -max
}

export const BASIC_FREQS = [60, 150, 400, 1000, 2400, 15000]
const kindAt = (i: number, n: number): BandKind => (i === 0 ? 'lowShelf' : i === n - 1 ? 'highShelf' : 'peak')
export const basic = (gains: number[]): Band[] => BASIC_FREQS.map((freq, i) => ({ freq, gain: gains[i] ?? 0, q: i === 0 || i === 5 ? 0.7 : 0.9, kind: kindAt(i, 6) }))

export const EQ_PRESETS: { id: string; name: string; gains: number[] }[] = [
  { id: 'flat', name: 'Neutral', gains: [0, 0, 0, 0, 0, 0] },
  { id: 'bass', name: 'Mehr Bass', gains: [5, 4, 3, 1, 0, 0] },
  { id: 'lessbass', name: 'Weniger Bass', gains: [-5, -4, -2, 0, 0, 0] },
  { id: 'voice', name: 'Stimme', gains: [-3, -1, 1, 4, 3, 0] },
  { id: 'treble', name: 'Mehr Höhen', gains: [0, 0, 0, 1, 3, 5] },
  { id: 'electronic', name: 'Elektronisch', gains: [4, 3, 0, -1, 2, 4] },
  { id: 'acoustic', name: 'Akustisch', gains: [2, 2, 1, 1, 2, 2] },
  { id: 'rock', name: 'Rock', gains: [4, 2, -1, 0, 2, 3] },
  { id: 'loudness', name: 'Leise hören', gains: [5, 2, 0, 0, 1, 4] },
  { id: 'phone', name: 'Kleine Lautsprecher', gains: [-6, 1, 3, 2, 1, -1] },
]

export const PRO_DEFAULT: Band[] = [
  { freq: 40, gain: 0, q: 0.7, kind: 'lowShelf' },
  { freq: 90, gain: 0, q: 1, kind: 'peak' },
  { freq: 200, gain: 0, q: 1, kind: 'peak' },
  { freq: 450, gain: 0, q: 1, kind: 'peak' },
  { freq: 1000, gain: 0, q: 1, kind: 'peak' },
  { freq: 2200, gain: 0, q: 1, kind: 'peak' },
  { freq: 5000, gain: 0, q: 1, kind: 'peak' },
  { freq: 11000, gain: 0, q: 0.7, kind: 'highShelf' },
]

/** Mischt zwei Kurven für den Presetwechsel. Bei anderer Bandzahl gilt sofort das Ziel. */
export const mixBands = (a: Band[], b: Band[], u: number): Band[] =>
  a.length !== b.length ? b : b.map((x, i) => ({ ...x, freq: lerp(a[i]!.freq, x.freq, u), gain: lerp(a[i]!.gain, x.gain, u), q: lerp(a[i]!.q, x.q, u) }))

export const xOf = (freq: number) => Math.log(freq / 20) / Math.log(1000)
export const freqAt = (x: number) => 20 * 1000 ** x
