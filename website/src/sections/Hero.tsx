import { useEffect, useRef, useState } from "react"
import { audio, usePlaying } from "../engine/audio"
import { director, type Part } from "../engine/director"
import { LOOKS } from "../engine/looks"
import { LOOKS_EN } from "../engine/looks-en"
import { useStill } from "../engine/still"
import { DOWNLOAD, useCopy, useLang } from "../copy"
import { Action, Big, Glyph, Pin, Slot } from "../parts"

const SHOW: Pick<Part, "look" | "art" | "track" | "shape">[] = [
  { look: "blackhole", art: "duene", track: "ocker", shape: "circle" },
  { look: "vinyl", art: "mosaik", track: "scherbenlicht", shape: "vinyl" },
  { look: "neon", art: "signalrot", track: "signalrot", shape: "square" },
  { look: "galaxy", art: "bokeh", track: "bokeh", shape: "square" },
  { look: "fire", art: "linie", track: "letzte-linie", shape: "square" },
  { look: "liquid", art: "wetterkarte", track: "tiefdruck", shape: "square" },
]
const part: Part = { ...SHOW[0]!, dim: 0.06, slot: "hero" }

export function Hero() {
  const c = useCopy().hero
  const lang = useLang()
  const playing = usePlaying()
  const calm = useStill()
  const [i, setI] = useState(0)
  const held = useRef(0)

  useEffect(() => {
    Object.assign(part, SHOW[i])
    director.refresh("top")
  }, [i])
  // Wechselt von selbst, solange niemand eingreift und der Abschnitt vorn ist.
  useEffect(() => {
    if (calm) return
    const id = setInterval(() => {
      if (director.is("top") && !document.hidden && performance.now() - held.current > 9000) setI((x) => (x + 1) % SHOW.length)
    }, 7500)
    return () => clearInterval(id)
  }, [calm])
  const swap = () => {
    held.current = performance.now()
    setI((x) => (x + 1) % SHOW.length)
  }
  const look = LOOKS.find((l) => l.id === SHOW[i]!.look)!
  const name = lang === "en" ? LOOKS_EN[look.id]![0] : look.name

  return (
    <Pin id="top" screens={1.35} part={part} rest={0} className="hero">
      <div className="hero-copy">
        <Big as="h1" id="top-h" lines={c.lines} />
        <p className="lead">{c.text}</p>
        <div className="actions">
          <Action href={DOWNLOAD}>{c.get}</Action>
          <Action kind="quiet" onClick={() => { held.current = performance.now(); void audio.toggle() }}><Glyph name={playing ? "pause" : "play"} />{playing ? c.pause : c.play}</Action>
        </div>
        <p className="fine">{c.fine}</p>
      </div>
      <div className="hero-cover">
        <button type="button" className="hero-swap" onClick={swap} aria-label={`${c.swap}, ${name}`}>
          <Slot id="hero" />
          <span className="hero-name" key={name}><span>{name}</span><Glyph name="next" /></span>
        </button>
      </div>
    </Pin>
  )
}
