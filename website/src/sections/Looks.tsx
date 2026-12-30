import { useEffect, useRef, useState } from "react"
import { director, type Part, type View } from "../engine/director"
import { LOOKS } from "../engine/looks"
import { LOOKS_EN } from "../engine/looks-en"
import { ARTS } from "../engine/palettes"
import { stage } from "../engine/stage"
import { still } from "../engine/still"
import { both, clamp, damp, lerp, span } from "../engine/ticker"
import { useCopy, useLang } from "../copy"
import { Big, Pin } from "../parts"

const N = LOOKS.length
const FIRST = LOOKS.findIndex((l) => l.id === "galaxy")
const artOf = (i: number) => ARTS[(i + 4) % ARTS.length]!
const last = { at: FIRST }
const part: Part = {
  look: "galaxy", art: "bokeh", track: "bokeh", dim: 0,
  // Die gewählte Szene füllt beim Verlassen wieder das ganze Bild, darüber öffnet sich das nächste Portal.
  leave: () => {
    stage.strips = null
    stage.show(LOOKS[last.at]!.id, artOf(last.at), true)
  },
}

/** Eine Fläche, 30 Shader: Die Szene klappt in Streifen auf, der gewählte schiebt die anderen zusammen. */
export function Looks() {
  const c = useCopy().looks
  const lang = useLang()
  const [pick, setPick] = useState(FIRST)
  const state = useRef({ focus: FIRST, want: FIRST, pull: 0, hand: -1, shown: FIRST, widths: new Float32Array(N).fill(1 / N) })
  const buttons = useRef<HTMLDivElement>(null)

  useEffect(() => stage.prepare(LOOKS.map((l) => l.id)), [])

  const frame = (v: View) => {
    const s = state.current
    if (!director.is("looks")) return
    const open = still.on ? 1 : both(span(v.p, 0.0, 0.2)) * (1 - both(span(v.p, 0.84, 0.98)))
    // Ohne Zeiger wandert die Auswahl mit dem Scrollen.
    s.want = s.hand >= 0 ? s.hand : lerp(FIRST, N - 1, span(v.p, 0.24, 0.8))
    s.focus = lerp(s.focus, s.want, damp(v.dt, 110))
    s.pull = lerp(s.pull, s.hand >= 0 ? 1 : 0.72, damp(v.dt, 160))
    const at = clamp(Math.round(s.focus), 0, N - 1)
    const wide = v.w < 700 ? 12 : 9
    let sum = 0
    const w = s.widths
    for (let i = 0; i < N; i++) sum += w[i] = 1 + s.pull * (wide * Math.exp(-((i - s.focus) ** 2) * 1.7) + 1.1 * Math.exp(-((i - s.focus) ** 2) * 0.12))
    for (let i = 0; i < N; i++) w[i] = lerp(i === at ? 1 : 0, w[i]! / sum, open)
    // Erst aufklappen, wenn das Portal in die Szene fertig ist.
    if (stage.strips || stage.settled) stage.strips = { widths: w, edge: open, art: artOf }
    last.at = at
    if (at !== s.shown) setPick((s.shown = at))
    let x = 0
    for (const [i, b] of [...buttons.current!.children].entries()) {
      ;(b as HTMLElement).style.transform = `translate3d(${(x * v.w).toFixed(1)}px,0,0) scaleX(${(w[i]! * v.w / 100).toFixed(4)})`
      x += w[i]!
    }
  }
  const find = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    const at = (e.clientX - r.left) / r.width
    let x = 0
    state.current.hand = state.current.widths.findIndex((w) => (x += w) >= at)
  }
  const label = (i: number) => (lang === "en" ? LOOKS_EN[LOOKS[i]!.id]! : [LOOKS[i]!.name, LOOKS[i]!.note])
  const [name, note] = label(pick)

  return (
    <Pin id="looks" screens={4} part={part} rest={0.5} frame={frame} className="looks">
      <div ref={buttons} className="looks-strips" role="group" aria-label={c.list} onPointerMove={find} onPointerDown={find} onPointerLeave={() => (state.current.hand = -1)}>
        {LOOKS.map((l, i) => <button type="button" key={l.id} aria-label={label(i)[0]} aria-pressed={i === pick} onFocus={() => (state.current.hand = i)} onBlur={() => (state.current.hand = -1)} onClick={() => (state.current.hand = i)} />)}
      </div>
      <div className="looks-copy">
        <Big id="looks-h" lines={c.lines} />
        <p className="lead">{c.text}</p>
      </div>
      <div className="looks-label" aria-hidden="true">
        <p className="looks-name" key={name}>{[...name!].map((ch, i) => <span key={i} style={{ ["--i" as string]: i }}>{ch === " " ? "\u00a0" : ch}</span>)}</p>
        <p className="looks-note">{note}</p>
      </div>
    </Pin>
  )
}
