import type { Art } from "./palettes"
import { stage } from "./stage"
import { still } from "./still"
import { both, clamp, damp, lerp, ticker } from "./ticker"

export type Shape = "square" | "circle" | "vinyl"
interface Goal { slot: string; art: Art; shape: Shape }

/** Anteil des Covers an der Fläche und Eckenrundung je Form. Beim Vinyl ist das Cover nur das Label. */
const FORM: Record<Shape, { part: number; round: number }> = { square: { part: 1, round: 0.035 }, circle: { part: 1, round: 0.5 }, vinyl: { part: 0.49, round: 0.5 } }

/**
 * Wie in der App gibt es genau ein Cover. Es fliegt zwischen den Plätzen der Seite, wendet dabei,
 * sobald ein anderer Titel kommt, und startet bei einer Unterbrechung vom sichtbaren Rechteck.
 */
class Cover {
  private root: HTMLElement | null = null
  private flip!: HTMLElement
  private disc!: HTMLElement
  private faces: HTMLImageElement[] = []
  private slots = new Map<string, HTMLElement>()
  private goal: Goal = { slot: "bar", art: "duene", shape: "square" }
  private from = { x: 0, y: 0, size: 44, round: 0.1 }
  private now = { x: 0, y: 0, size: 44, round: 0.1 }
  private t = 1
  private turn = 0
  private turned = 0
  private spin = 0
  private disk = 0
  private hidden = false
  private alpha = 1
  private placed = false

  mount(root: HTMLElement) {
    this.root = root
    this.flip = root.querySelector(".cover-flip")!
    this.disc = root.querySelector(".cover-disc")!
    this.faces = [...root.querySelectorAll("img")]
    return ticker.add((_, dt) => this.frame(dt))
  }

  slot(id: string, el: HTMLElement | null) {
    if (el) this.slots.set(id, el)
    else this.slots.delete(id)
  }

  hide(on: boolean) {
    this.hidden = on
  }

  to(goal: Goal) {
    const g = this.goal
    if (g.slot === goal.slot && g.art === goal.art && g.shape === goal.shape) return
    if (g.art !== goal.art) {
      this.turn += 180
      this.faces[(this.turn / 180) % 2]!.src = `/covers/${goal.art}.webp`
    }
    this.goal = goal
    this.from = { ...this.now }
    this.t = 0
  }

  private frame(dt: number) {
    const el = this.slots.get(this.goal.slot)
    if (!this.root || !el) return
    const r = el.getBoundingClientRect()
    const f = FORM[this.goal.shape]
    const size = Math.min(r.width, r.height)
    const to = { x: r.left + r.width / 2, y: r.top + r.height / 2, size, round: this.goal.slot === "bar" ? 0.2 : f.round }
    if (!this.placed || still.on) {
      this.t = 1
      this.placed = true
      this.turned = this.turn
    }
    this.t = clamp(this.t + dt / 820)
    const e = both(this.t)
    const n = this.now
    const [dx, dy] = [to.x - this.from.x, to.y - this.from.y]
    // Der Weg ist ein Bogen, quer zur Flugrichtung.
    const bow = Math.sin(e * Math.PI) * 0.16
    n.x = lerp(this.from.x, to.x, e) - dy * bow
    n.y = lerp(this.from.y, to.y, e) + dx * bow * 0.6
    n.size = lerp(this.from.size, to.size, e)
    n.round = lerp(this.from.round, to.round, e)
    this.turned = lerp(this.turned, this.turn, still.on ? 1 : damp(dt, 190))
    this.disk = lerp(this.disk, this.goal.shape === "vinyl" ? 1 : 0, still.on ? 1 : damp(dt, 160))
    this.alpha = lerp(this.alpha, this.hidden ? 0 : 1, still.on ? 1 : damp(dt, this.hidden ? 20 : 120))
    const vinyl = this.disk > 0.02
    if (vinyl && !still.on) this.spin = (this.spin + dt * 0.2) % 360
    else if (!vinyl) this.spin = 0

    const s = n.size * lerp(1, FORM.vinyl.part, this.disk)
    const flight = Math.sin(e * Math.PI)
    const m = stage.at
    const calm = still.on || this.goal.slot === "bar" ? 0 : 1 - flight
    this.root.style.width = this.root.style.height = `${s.toFixed(2)}px`
    this.root.style.transform = `translate3d(${(n.x - s / 2).toFixed(2)}px,${(n.y - s / 2).toFixed(2)}px,0)`
    this.root.style.opacity = this.alpha.toFixed(3)
    this.root.style.setProperty("--round", `${(n.round * s).toFixed(1)}px`)
    this.flip.style.transform = `perspective(1100px) rotateX(${(m.y * 9 * calm + flight * 14).toFixed(2)}deg) rotateY(${(this.turned + m.x * 9 * calm).toFixed(2)}deg) rotate(${(this.spin + Math.sign(dx) * flight * 9).toFixed(2)}deg)`
    this.disc.style.opacity = this.disk.toFixed(3)
    this.disc.style.transform = `rotate(${this.spin.toFixed(2)}deg) scale(${lerp(0.5, 1, this.disk).toFixed(3)})`
    stage.cover = { x: n.x, y: n.y, size: n.size }
  }
}

export const cover = new Cover()
