type Fn = (now: number, dt: number) => void

const subs = new Set<Fn>()
let raf = 0
let last = 0

const frame = (now: number) => {
  raf = requestAnimationFrame(frame)
  const dt = last ? Math.min(64, now - last) : 16
  last = now
  for (const fn of subs) fn(now, dt)
}

const kick = () => {
  cancelAnimationFrame(raf)
  raf = 0
  last = 0
  if (subs.size && !document.hidden) raf = requestAnimationFrame(frame)
}

document.addEventListener("visibilitychange", kick)

/** Eine Bildschleife für die ganze Seite. Im Hintergrund-Tab steht sie still. */
export const ticker = {
  add(fn: Fn) {
    subs.add(fn)
    if (!raf) kick()
    return () => {
      subs.delete(fn)
      if (!subs.size) kick()
    }
  },
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const span = (v: number, a: number, b: number) => clamp((v - a) / (b - a))
export const glide = (t: number) => 1 - (1 - t) ** 4
export const both = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2)
export const damp = (dt: number, ms: number) => 1 - Math.exp(-dt / ms)
