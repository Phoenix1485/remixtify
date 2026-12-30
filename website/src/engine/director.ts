import { audio } from "./audio"
import { cover, type Shape } from "./cover"
import { PALETTES, type Art } from "./palettes"
import { stage } from "./stage"
import { still } from "./still"
import type { TrackId } from "./synth.js"
import { clamp, damp, lerp, ticker } from "./ticker"
import { useSyncExternalStore } from "react"

/** Was ein Abschnitt von Szene, Cover und Ton verlangt. */
export interface Part {
  look: string
  art: Art
  track: TrackId
  dim: number
  slot?: string
  shape?: Shape
  /** Der Abschnitt mischt selbst, etwa zwei Titel gleichzeitig. */
  ownAudio?: boolean
  /** Aufräumen, sobald ein anderer Abschnitt übernimmt. */
  leave?: () => void
}
export interface View { p: number; w: number; h: number; dt: number; now: number }
interface Section { flow?: boolean; id: string; el: HTMLElement; part: Part; frame?: (v: View) => void; rest: number; top: number; height: number }

const sections: Section[] = []
let active: Section | null = null
let scroll = scrollY
const listeners = new Set<() => void>()

const measure = () => {
  for (const s of sections) {
    const r = s.el.getBoundingClientRect()
    s.top = r.top + scrollY
    s.height = r.height
  }
  sections.sort((a, b) => a.top - b.top)
}
const observer = new ResizeObserver(measure)

const apply = () => {
  if (!active) return
  const { look, art, track, dim, slot, shape, ownAudio } = active.part
  stage.show(look, art)
  stage.dim = dim
  document.documentElement.dataset.flow = String(!!active.flow)
  document.documentElement.style.setProperty("--action", PALETTES[art].action)
  cover.to({ slot: slot ?? "bar", art, shape: slot ? shape ?? "square" : "square" })
  if (!ownAudio) audio.play(track)
}

ticker.add((now, dt) => {
  const real = window.scrollY
  scroll = still.on || Math.abs(real - scroll) > innerHeight * 3 ? real : lerp(scroll, real, damp(dt, 85))
  if (Math.abs(real - scroll) < 0.2) scroll = real
  const [w, h] = [innerWidth, innerHeight]
  const mid = real + h * 0.5
  const next = sections.findLast((s) => s.top <= mid) ?? sections[0]
  if (next && next !== active) {
    active?.part.leave?.()
    active = next
    apply()
    listeners.forEach((l) => l())
  }
  for (const s of sections) {
    // Nur Abschnitte rechnen, die zu sehen sind.
    if (!s.frame || s.top > real + h * 1.2 || s.top + s.height < real - h * 0.2) continue
    s.frame({ p: still.on ? s.rest : clamp((scroll - s.top) / Math.max(1, s.height - h)), w, h, dt, now })
  }
})

export const director = {
  add(s: Omit<Section, "top" | "height">) {
    const x = { ...s, top: 0, height: 0 }
    sections.push(x)
    observer.observe(s.el)
    observer.observe(document.body)
    measure()
    return () => {
      sections.splice(sections.indexOf(x), 1)
      observer.unobserve(s.el)
      if (active === x) active = null
    }
  },
  /** Der Abschnitt hat seine Wünsche geändert. */
  refresh(id: string) {
    if (active?.id === id) apply()
  },
  is: (id: string) => active?.id === id,
  /** Springt zu einem Anteil innerhalb eines Abschnitts. */
  jump(id: string, p: number) {
    const s = sections.find((x) => x.id === id)
    if (s) scrollTo({ top: s.top + p * (s.height - innerHeight), behavior: still.on ? "instant" : "smooth" })
  },
  next() {
    const i = sections.indexOf(active!)
    const s = sections[i + 1] ?? sections[0]
    if (s) scrollTo({ top: s.top, behavior: "instant" })
  },
}

export const useActive = () => useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => active?.id ?? "")
