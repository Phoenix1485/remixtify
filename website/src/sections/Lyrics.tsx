import { useRef } from "react"
import { director, type Part, type View } from "../engine/director"
import { TRACKS } from "../engine/synth.js"
import { stage } from "../engine/stage"
import { still } from "../engine/still"
import { both, clamp, damp, lerp, span } from "../engine/ticker"
import { useCopy } from "../copy"
import { Big, Pin } from "../parts"

const part: Part = { look: "lighthouse", art: "nachtfahrten", track: "nachtfaehre", dim: 0 }
const LINES = TRACKS.nachtfaehre.lines!.filter(Boolean).slice(3, 8)
/** Lampe in Szenenkoordinaten, Ursprung Bildmitte, auf die Höhe normiert. */
const LAMP = -0.13

/** Der Leuchtturm aus dem Cover singt mit: Wo der Strahl die Zeile trifft, leuchtet das Wort auf. */
export function Lyrics() {
  const c = useCopy().lyrics
  const list = useRef<HTMLOListElement>(null)
  const angle = useRef(-1.2)
  const glow = useRef(0)

  const frame = (v: View) => {
    const rows = [...list.current!.children] as HTMLElement[]
    const n = rows.length
    const q = still.on ? n - 0.001 : span(v.p, 0.06, 0.95) * n
    const at = Math.min(n - 1, Math.floor(q))
    const f = q - at
    const sweep = span(f, 0.06, 0.8)
    const gap = rows[0]!.offsetHeight
    // Die Zeile rückt weiter, während der Strahl hinter dem Turm zurückläuft.
    const shift = at + (at < n - 1 ? both(span(f, 0.82, 1)) : 0)
    list.current!.style.transform = still.on ? "" : `translate3d(0,${(-shift * gap).toFixed(1)}px,0)`
    const lampX = v.w / 2
    const lampY = v.h * (0.5 - LAMP)
    const row = rows[at]!
    const words = [...row.querySelectorAll<HTMLElement>(".ray")]
    const box = row.getBoundingClientRect()
    const first = words[0]!.getBoundingClientRect()
    const end = words.at(-1)!.getBoundingClientRect()
    const y = box.top + box.height / 2
    const beam = lerp(first.left - 30, end.right + 30, sweep)
    const target = Math.atan2(beam - lampX, Math.max(40, lampY - y))
    const turning = f > 0.8
    const k = damp(v.dt, turning ? 130 : 30)
    angle.current = lerp(angle.current, turning && at < n - 1 ? -1.15 : target, still.on ? 1 : k)
    glow.current = lerp(glow.current, v.p <= 0.01 && !still.on ? 0.25 : turning ? 0.12 : 1, damp(v.dt, 110))
    if (director.is("lyrics")) stage.aux = [angle.current, glow.current, 0, LAMP]
    // Gelesen wird der gezeigte Winkel, damit Licht und Wort nie auseinanderlaufen.
    const lit = lampX + Math.tan(clamp(angle.current, -1.4, 1.4)) * (lampY - y)
    rows.forEach((r, i) => {
      const d = i - shift
      r.style.opacity = still.on ? "1" : (d < -0.6 ? 0 : clamp(1.62 - Math.max(0.62, d) * 1.0)).toFixed(3)
      if (Math.abs(i - at) > 1 && !still.on) return
      r.querySelectorAll<HTMLElement>(".ray").forEach((w) => {
        let p = i < at || still.on ? 1 : 0
        if (i === at && !still.on) {
          const b = w.getBoundingClientRect()
          p = sweep >= 1 ? 1 : f < 0.05 ? 0 : clamp((lit - b.left) / b.width)
        }
        const top = w.lastElementChild as HTMLElement
        const clip = `inset(-20% ${((1 - p) * 100).toFixed(1)}% -20% -4%)`
        if (top.style.clipPath !== clip) top.style.clipPath = clip
      })
    })
  }

  return (
    <Pin id="lyrics" screens={5} part={part} frame={frame} className="lyrics">
      <div className="lyrics-copy">
        <Big id="lyrics-h" lines={c.lines} />
        <p className="lead">{c.text}</p>
      </div>
      <div className="lyrics-window" lang="de">
        <ol ref={list}>
          {LINES.map((l) => (
            <li key={l}>
              <span className="sr">{l}</span>
              <span aria-hidden="true">{l.split(" ").map((w, i) => <span key={i}><span className="ray"><span>{w}</span><span className="ray-lit">{w}</span></span>{" "}</span>)}</span>
            </li>
          ))}
        </ol>
      </div>
    </Pin>
  )
}
