import { useEffect, useRef, useState } from "react"
import { audio, EQ_FREQS, levels, usePlaying } from "../engine/audio"
import type { Part, View } from "../engine/director"
import { still } from "../engine/still"
import { clamp, damp, lerp } from "../engine/ticker"
import { useCopy, useLang } from "../copy"
import { Action, Big, Glyph, Pin } from "../parts"

const part: Part = { look: "embers", art: "signalrot", track: "signalrot", dim: 0.45 }
const MAX = 6
const BASS = [5, 4, 3, 1, 0, 0]
const label = (f: number) => (f < 1000 ? `${f} Hz` : `${f / 1000} kHz`)

/**
 * Der Equalizer ist das Wort. Höhe kommt aus der Schriftgröße, die Breite bleibt über die Schnittweite gleich:
 * leise ist breit und flach, laut ist schmal und hoch.
 */
export function Sound() {
  const c = useCopy().sound
  const en = useLang() === "en"
  const playing = usePlaying()
  const [gains, setGains] = useState([0, 0, 0, 0, 0, 0])
  const row = useRef<HTMLDivElement>(null)
  const heights = useRef(new Array(6).fill(0.5) as number[])
  const advance = useRef<Record<string, [number, number]>>({})
  const drag = useRef<{ i: number; y: number; g: number } | null>(null)
  const cell = useRef({ w: 0, h: 0 })

  useEffect(() => gains.forEach((g, i) => audio.eq(i, g)), [gains])
  useEffect(() => {
    const o = new ResizeObserver(() => {
      const b = row.current!.querySelector(".eq-well")!
      cell.current = { w: b.clientWidth, h: b.clientHeight }
    })
    o.observe(row.current!)
    return () => o.disconnect()
  }, [])
  useEffect(() => {
    // Laufweite je Buchstabe an beiden Enden der Weitenachse, bei 100 px.
    let gone = false
    void document.fonts.load("800 100px 'Archivo Variable'").then(() => {
      if (gone) return
      const probe = document.createElement("span")
      probe.className = "eq-probe"
      document.body.append(probe)
      for (const ch of new Set("LAUTEROD")) {
        probe.textContent = ch
        const at = (w: number) => {
          probe.style.fontVariationSettings = `'wdth' ${w}, 'wght' 860`
          return probe.getBoundingClientRect().width
        }
        advance.current[ch] = [at(62), at(125)]
      }
      probe.remove()
    })
    return () => void (gone = true)
  }, [])

  const frame = (v: View) => {
    const { w, h } = cell.current
    if (!w || !row.current) return
    row.current.querySelectorAll<HTMLElement>(".eq-letter").forEach((el, i) => {
      const adv = advance.current[c.word[i]!]
      if (!adv) return
      const beat = still.on ? 0 : playing ? (levels.bands[i]! - 0.45) * 0.34 : 0
      const target = clamp(0.56 + (gains[i]! / MAX) * 0.36 + beat, 0.12, 1)
      const x = (heights.current[i] = lerp(heights.current[i]!, target, damp(v.dt, drag.current?.i === i ? 30 : 75)))
      const cap = 0.686
      const size = (x * h) / cap
      const need = (w * 100) / size
      // Ganze Stufen, damit der Browser jede Schriftinstanz nur einmal baut.
      const wdth = Math.round(clamp(62 + ((need - adv[0]) / (adv[1] - adv[0])) * 63, 62, 125))
      const real = (lerp(adv[0], adv[1], (wdth - 62) / 63) * size) / 100
      if (el.dataset.w !== String(wdth)) {
        el.dataset.w = String(wdth)
        el.style.fontVariationSettings = `'wdth' ${wdth}, 'wght' 860`
      }
      el.style.transform = `scale(${((size / 100) * (w / real)).toFixed(4)},${(size / 100).toFixed(4)})`
    })
  }
  const put = (i: number, g: number) => setGains((s) => s.map((x, j) => (j === i ? clamp(Math.round(g * 2) / 2, -MAX, MAX) : x)))
  const db = (g: number) => `${g > 0 ? "+" : ""}${en ? g : String(g).replace(".", ",")} dB`

  return (
    <Pin id="sound" screens={1.8} part={part} rest={0} frame={frame} className="sound">
      <div className="sound-copy">
        <Big id="sound-h" lines={c.lines} />
        <div>
          <p className="lead">{c.text}</p>
          <div className="actions">
            <Action kind="quiet" onClick={() => void audio.toggle()}><Glyph name={playing ? "pause" : "play"} />{playing ? en ? "Pause" : "Anhalten" : en ? "Listen" : "Mithören"}</Action>
            <Action kind="quiet" onClick={() => setGains(BASS)} pressed={gains.join() === BASS.join()}>{c.bass}</Action>
            <Action kind="quiet" onClick={() => setGains([0, 0, 0, 0, 0, 0])} pressed={gains.every((g) => !g)}>{c.flat}</Action>
          </div>
        </div>
      </div>
      <div className="eq" ref={row}>
        {EQ_FREQS.map((f, i) => (
          <div
            key={f}
            className="eq-band"
            role="slider"
            tabIndex={0}
            aria-orientation="vertical"
            aria-label={`${c.band} ${label(f)}`}
            aria-valuemin={-MAX}
            aria-valuemax={MAX}
            aria-valuenow={gains[i]}
            aria-valuetext={db(gains[i]!)}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              drag.current = { i, y: e.clientY, g: gains[i]! }
            }}
            onPointerMove={(e) => drag.current?.i === i && put(i, drag.current.g + ((drag.current.y - e.clientY) / (cell.current.h * 0.72)) * MAX * 2)}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onDoubleClick={() => put(i, 0)}
            onKeyDown={(e) => {
              const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 3, PageDown: -3 }[e.key]
              if (step) put(i, gains[i]! + step)
              else if (e.key === "Home") put(i, -MAX)
              else if (e.key === "End") put(i, MAX)
              else return
              e.preventDefault()
            }}
          >
            <span className="eq-well" aria-hidden="true"><span className="eq-letter">{c.word[i]}</span></span>
            <span className="eq-info" aria-hidden="true"><b>{db(gains[i]!)}</b>{label(f)}</span>
          </div>
        ))}
      </div>
    </Pin>
  )
}
