export const curve = {
  /** Standard für Wege und Paneele. */
  glide: [0.22, 1, 0.36, 1],
  /** Hover und kleine Reaktionen. */
  touch: [0.2, 0.8, 0.2, 1],
  /** Überblendungen zwischen gleichwertigen Szenen. */
  blend: [0.4, 0, 0.2, 1],
} as const satisfies Record<string, readonly [number, number, number, number]>

export type Bezier = readonly [number, number, number, number]

export const css = (c: Bezier) => `cubic-bezier(${c.join(',')})`

/** Dauern in Millisekunden, benannt nach dem Auslöser. */
export const time = {
  press: 70,
  release: 120,
  hover: 170,
  pill: 190,
  pageOut: 120,
  pageIn: 240,
  queue: 280,
  palette: 180,
  toCover: 420,
  fromCover: 320,
  toLyrics: 460,
  toCinema: 460,
  scene: 360,
  color: 720,
  line: 380,
} as const

export const spring = {
  /** Umsortieren und Loslassen nach einer Geste. */
  settle: { type: 'spring', duration: 0.32, bounce: 0.12 },
  /** Auswahlmarken. */
  marker: { type: 'spring', duration: 0.28, bounce: 0 },
} as const

export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Löst eine kubische Bézierkurve wie im Browser: x(t) invertieren, y(t) auswerten. */
export function bezier([x1, y1, x2, y2]: Bezier) {
  const at = (a: number, b: number, t: number) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t
  return (x: number) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let lo = 0
    let hi = 1
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2
      if (at(x1, x2, mid) < x) lo = mid
      else hi = mid
    }
    return at(y1, y2, (lo + hi) / 2)
  }
}

let rate = 1
let reduced = false

/** Nutzereinstellung für Tempo und reduzierte Bewegung, gilt für alle JS-Animationen. */
export function setMotion(speed: number, reduce: boolean) {
  rate = speed
  reduced = reduce
}
export const isReduced = () => reduced
export const ms = (base: number) => (reduced ? Math.min(base, 120) : base / rate)
