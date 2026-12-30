type Fn = (now: number, dt: number) => void
interface Sub { fn: Fn; min: number; last: number; decorative: boolean }

/**
 * Eine einzige Bildschleife für alle Animationen. Ohne Abonnenten oder bei unsichtbarem Fenster
 * läuft kein requestAnimationFrame.
 */
class Ticker {
  private subs = new Set<Sub>()
  private raf = 0
  private hidden = false
  private limit = 0
  private background = false
  private lastFrame = 0
  private listeners = new Set<(paused: boolean) => void>()
  frames: number[] = []
  measuring = false

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => this.setHidden(document.hidden))
    }
  }

  setHidden(on: boolean) {
    if (this.hidden === on) return
    this.hidden = on
    this.listeners.forEach((l) => l(on))
    this.kick()
  }

  get paused() {
    return this.hidden
  }

  onPause(l: (paused: boolean) => void) {
    this.listeners.add(l)
    return () => void this.listeners.delete(l)
  }

  /** Obergrenze für dekorative Effekte, 0 folgt der Bildwiederholrate. */
  setLimit(fps: number) {
    this.limit = fps
  }

  /** Liegt ein anderes Fenster vorn, etwa ein Spiel, genügen Effekten 15 Bilder. */
  setBackground(on: boolean) {
    this.background = on
  }

  add(fn: Fn, opts: { fps?: number; decorative?: boolean } = {}) {
    const sub: Sub = { fn, min: opts.fps ? 1000 / opts.fps : 0, last: 0, decorative: opts.decorative ?? false }
    this.subs.add(sub)
    this.kick()
    return () => {
      this.subs.delete(sub)
      if (!this.subs.size) this.stop()
    }
  }

  get size() {
    return this.subs.size
  }

  private kick() {
    if (this.hidden || !this.subs.size) return this.stop()
    if (!this.raf) {
      this.lastFrame = 0
      this.raf = requestAnimationFrame(this.frame)
    }
  }

  private stop() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame)
    if (this.measuring && this.lastFrame) this.frames.push(now - this.lastFrame)
    this.lastFrame = now
    for (const s of [...this.subs]) {
      const min = Math.max(s.min, s.decorative && this.limit ? 1000 / this.limit : 0, s.decorative && this.background ? 1000 / 15 : 0)
      // Zwei Millisekunden Toleranz, sonst fällt bei 60 Hz jedes zweite Bild unter die Grenze.
      if (s.last && min && now - s.last < min - 2) continue
      const dt = s.last ? Math.min(100, now - s.last) : 16
      s.last = now
      s.fn(now, dt)
    }
  }
}

export const ticker = new Ticker()
