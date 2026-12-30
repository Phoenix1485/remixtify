import { bezier, clamp, curve, isReduced, lerp, ms, time, type Bezier } from './motion'
import { ticker } from './ticker'

export interface Box { x: number; y: number; w: number; h: number; r: number; a: number }

export type Slot = 'bar' | 'player' | 'lyrics' | `cinema:${string}`

/** Position ohne laufende Transformationen, damit ein Ziel auch mitten in seiner Einblendung stimmt. */
export function layoutBox(el: HTMLElement): Box {
  let x = 0
  let y = 0
  let n: HTMLElement | null = el
  while (n) {
    x += n.offsetLeft - (n === el ? 0 : n.scrollLeft)
    y += n.offsetTop - (n === el ? 0 : n.scrollTop)
    if (n !== el) {
      x += n.clientLeft
      y += n.clientTop
    }
    n = n.offsetParent as HTMLElement | null
  }
  const w = el.offsetWidth
  const h = el.offsetHeight
  const raw = getComputedStyle(el).borderTopLeftRadius
  const r = raw.endsWith('%') ? (Math.min(w, h) * parseFloat(raw)) / 100 : parseFloat(raw) || 0
  return { x, y, w, h, r: Math.min(r, Math.min(w, h) / 2), a: 0 }
}

export const mix = (a: Box, b: Box, t: number): Box => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  w: lerp(a.w, b.w, t),
  h: lerp(a.h, b.h, t),
  r: lerp(a.r, b.r, t),
  a: lerp(a.a, b.a, t),
})

interface Flight { from: Box; to: Box; target: Slot; start: number; duration: number; ease: (x: number) => number; done: () => void }

/**
 * Führt genau eine Coverkopie zwischen den Ansichten. Zu jedem Zeitpunkt ist entweder der aktive
 * Platz oder die Kopie sichtbar, nie beides. Ein neuer Flug startet immer vom sichtbaren Zustand.
 */
export class CoverFlight {
  private slots = new Map<Slot, HTMLElement>()
  private angles = new Map<Slot, () => number>()
  private flyer: HTMLElement | null = null
  private flight: Flight | null = null
  private stop: (() => void) | null = null
  private pending: { target: Slot; opts: FlyOptions } | null = null
  active: Slot = 'bar'
  current: Box | null = null
  /** Tests und die Zeitlupe können den Verlauf anhalten. */
  frozen: number | null = null

  constructor(private readonly measure = layoutBox) {}

  setFlyer(el: HTMLElement | null) {
    this.flyer = el
    if (el && !this.flight) el.style.visibility = 'hidden'
  }

  register(slot: Slot, el: HTMLElement | null, angle?: () => number) {
    if (!el) {
      this.slots.delete(slot)
      this.angles.delete(slot)
      return
    }
    this.slots.set(slot, el)
    if (angle) this.angles.set(slot, angle)
    this.show()
    if (this.pending?.target === slot) {
      const p = this.pending
      this.pending = null
      this.fly(slot, p.opts)
    }
  }

  get flying() {
    return this.flight !== null
  }

  private show() {
    for (const [name, el] of this.slots) {
      const visible = !this.flight && name === this.active
      el.style.visibility = visible ? 'visible' : 'hidden'
    }
    if (this.flyer) this.flyer.style.visibility = this.flight ? 'visible' : 'hidden'
  }

  fly(target: Slot, opts: FlyOptions = {}): Promise<void> {
    const el = this.slots.get(target)
    if (!el) {
      this.pending = { target, opts }
      return Promise.resolve()
    }
    this.pending = null
    if (target === this.active && (!this.flight || this.flight.target === target)) return Promise.resolve()
    const source = this.slots.get(this.active)
    const from = this.flight && this.current ? this.current : source ? this.box(this.active, source) : null
    const to = this.box(target, el)
    to.a = 0
    this.flight?.done()
    const duration = ms(opts.duration ?? time.toCover)
    if (!from || !from.w || !to.w || !this.flyer || isReduced()) {
      this.active = target
      this.finish()
      return Promise.resolve()
    }
    return new Promise((resolve) => {
      this.active = target
      this.flight = { from, to, target, start: -1, duration, ease: bezier(opts.curve ?? curve.glide), done: resolve }
      this.paint(from)
      this.show()
      this.stop ??= ticker.add((now) => this.step(now))
    })
  }

  private box(slot: Slot, el: HTMLElement): Box {
    const b = this.measure(el)
    const turn = this.angles.get(slot)?.() ?? 0
    // Der kürzere Weg zurück zur aufrechten Lage.
    b.a = ((((turn + 180) % 360) + 360) % 360) - 180
    return b
  }

  private step(now: number) {
    const f = this.flight
    if (!f) return
    if (f.start < 0) f.start = now
    const u = this.frozen ?? clamp((now - f.start) / f.duration)
    const el = this.slots.get(f.target)
    // Das Ziel kann sich durch eine Größenänderung noch bewegen.
    if (el) Object.assign(f.to, { ...this.measure(el), a: 0 })
    this.paint(mix(f.from, f.to, f.ease(u)))
    if (u >= 1) {
      const done = f.done
      this.finish()
      done()
    }
  }

  private finish() {
    this.flight = null
    this.current = null
    this.stop?.()
    this.stop = null
    this.show()
  }

  private paint(b: Box) {
    this.current = b
    const s = this.flyer?.style
    if (!s) return
    s.width = `${b.w}px`
    s.height = `${b.h}px`
    s.borderRadius = `${b.r}px`
    s.transform = `translate3d(${b.x}px,${b.y}px,0) rotate(${b.a}deg)`
  }

  /** Zahl der sichtbaren Cover, für die Abnahme „exakt ein Cover“. */
  visibleCount() {
    let n = this.flyer?.style.visibility === 'visible' ? 1 : 0
    for (const el of this.slots.values()) if (el.style.visibility === 'visible') n++
    return n
  }
}

export interface FlyOptions { duration?: number; curve?: Bezier }

export const flight = new CoverFlight()
