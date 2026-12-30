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

/** Acht Pro-Bänder aus Frequenz, Verstärkung und Güte. Das erste und das letzte sind Kuhschwanzfilter. */
const pro = (list: [freq: number, gain: number, q: number][]): Band[] => list.map(([freq, gain, q], i) => ({ freq, gain, q, kind: kindAt(i, list.length) }))

/**
 * `gains` gilt für die sechs Basic-Bänder. `pro` stimmt acht Bänder eigens ab, ohne diese Angabe folgen sie der Basic-Kurve.
 * Bei den harten Stilen schafft die Senke um 250 bis 450 Hz Platz, damit der Kick trocken bleibt und nicht dröhnt.
 */
export const EQ_PRESETS: { id: string; name: string; gains: number[]; hard?: boolean; pro?: Band[] }[] = [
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
  { id: 'festival', name: 'Festival', hard: true, gains: [6, 3, -3, -1, 2, 4], pro: pro([[45, 6.5, 0.7], [75, 3, 1.1], [140, 1.5, 1.2], [320, -4, 1], [900, -1.5, 0.9], [2800, 2.5, 0.9], [6000, 2, 1], [11000, 4, 0.7]]) },
  { id: 'techno', name: 'Techno', hard: true, gains: [5, 1, -2, 0, 1, 3], pro: pro([[42, 5, 0.7], [62, 2.5, 1.3], [130, 0.5, 1], [300, -3, 1], [800, -0.5, 1], [2500, 1.5, 0.9], [7000, 2, 1], [11000, 2.5, 0.7]]) },
  { id: 'hardtechno', name: 'Hard Techno', hard: true, gains: [5, 2, -3, 1, 2, 3], pro: pro([[45, 5, 0.7], [68, 4, 1.2], [150, 1.5, 1.1], [340, -4, 1], [1000, 1, 1], [2600, 3, 1], [6500, 2.5, 1], [11000, 2.5, 0.7]]) },
  { id: 'schranz', name: 'Schranz', hard: true, gains: [4, 4, -2, -1, 3, 4], pro: pro([[45, 3.5, 0.7], [85, 4, 1.1], [165, 2.5, 1.2], [380, -3.5, 1], [900, -1, 1], [3200, 3.5, 0.9], [7500, 3.5, 1], [12000, 3, 0.7]]) },
  { id: 'industrial', name: 'Industrial', hard: true, gains: [4, 2, -2, 2, 4, 1], pro: pro([[45, 4, 0.7], [72, 3.5, 1.2], [160, 1, 1], [330, -3.5, 1], [1200, 2.5, 1], [2800, 4, 1.1], [5500, 1.5, 1], [11000, 0.5, 0.7]]) },
  { id: 'rawstyle', name: 'Rawstyle', hard: true, gains: [5, 2, -4, 2, 4, 2], pro: pro([[48, 5.5, 0.7], [70, 3.5, 1.3], [150, 2, 1.2], [360, -5, 1], [1300, 2.5, 1.1], [2600, 4, 1.2], [5500, 2, 1], [11000, 2, 0.7]]) },
  { id: 'hardstyle', name: 'Hardstyle', hard: true, gains: [5, 3, -3, 0, 3, 3], pro: pro([[48, 5, 0.7], [75, 3.5, 1.2], [155, 2, 1.1], [350, -4, 1], [900, 0, 1], [2300, 2.5, 1], [5000, 2.5, 1], [11000, 3, 0.7]]) },
  { id: 'uptempo', name: 'Uptempo', hard: true, gains: [3, 5, -3, 2, 4, 2], pro: pro([[45, 2, 0.7], [82, 5, 1.1], [175, 3.5, 1.2], [400, -4.5, 1], [1400, 3, 1], [3200, 4, 1.1], [6500, 1.5, 1], [11000, 2, 0.7]]) },
  { id: 'hardcore', name: 'Hardcore', hard: true, gains: [4, 4, -2, 2, 3, 1], pro: pro([[45, 3.5, 0.7], [75, 4.5, 1.1], [165, 2.5, 1.1], [380, -3.5, 1], [1200, 2.5, 1], [2800, 3, 1], [6000, 1, 1], [11000, 1, 0.7]]) },
  { id: 'house', name: 'House', hard: true, gains: [4, 2, -1, 0, 1, 3], pro: pro([[42, 3.5, 0.7], [58, 3, 1.1], [115, 1.5, 1], [320, -2, 1], [900, 0, 1], [2500, 1, 0.9], [8000, 2, 0.9], [12000, 2.5, 0.7]]) },
  { id: 'psytrance', name: 'Psytrance', hard: true, gains: [4, 3, -3, 0, 3, 3], pro: pro([[45, 3, 0.7], [65, 3, 1.3], [125, 3, 1.1], [320, -4, 1], [900, -0.5, 1], [2600, 3, 1], [6500, 3, 1], [11000, 2.5, 0.7]]) },
  { id: 'dnb', name: 'Drum and Bass', hard: true, gains: [5, 1, -2, 1, 3, 3], pro: pro([[40, 5.5, 0.7], [58, 3, 1.2], [190, 2, 1.3], [380, -3, 1], [1000, 0.5, 1], [3000, 2.5, 1], [7000, 3, 1], [12000, 2.5, 0.7]]) },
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

/** Bänder eines Presets für den gewählten Modus. */
export function presetBands(id: string, mode: 'basic' | 'pro'): Band[] {
  const p = EQ_PRESETS.find((x) => x.id === id) ?? EQ_PRESETS[0]!
  if (mode === 'basic') return basic(p.gains)
  return p.pro ?? PRO_DEFAULT.map((b) => ({ ...b, gain: Math.round(response(basic(p.gains), b.freq) * 2) / 2 }))
}

/** Mischt zwei Kurven für den Presetwechsel. Bei anderer Bandzahl gilt sofort das Ziel. */
export const mixBands = (a: Band[], b: Band[], u: number): Band[] =>
  a.length !== b.length ? b : b.map((x, i) => ({ ...x, freq: lerp(a[i]!.freq, x.freq, u), gain: lerp(a[i]!.gain, x.gain, u), q: lerp(a[i]!.q, x.q, u) }))

export const xOf = (freq: number) => Math.log(freq / 20) / Math.log(1000)
export const freqAt = (x: number) => 20 * 1000 ** x
