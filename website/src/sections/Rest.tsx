import { useRef, useState } from "react"
import { director, type Part, type View } from "../engine/director"
import { stage } from "../engine/stage"
import { still } from "../engine/still"
import { both, lerp, span } from "../engine/ticker"
import { DOWNLOAD, REPO, useCopy } from "../copy"
import { Action, Big, Flow, Mark, Pin, useSeen, vars } from "../parts"

const sources: Part = { look: "glasswork", art: "formen", track: "formen", dim: 0.7 }

/** Was mit Spotify nicht geht, schrumpft auf die schmalste Schrift und wird durchgestrichen. */
export function Sources() {
  const c = useCopy().sources
  const [spotify, setSpotify] = useState(false)
  const list = useRef<HTMLUListElement>(null)
  const seen = useSeen(list)
  return (
    <Flow id="spotify" part={sources} className="sources">
      <div className="sources-copy">
        <Big id="spotify-h" lines={c.lines} />
        <p className="lead">{c.text}</p>
        <div className="switch" role="group" aria-label={c.switch} data-on={spotify}>
          <button type="button" aria-pressed={!spotify} onClick={() => setSpotify(false)}>{c.local}</button>
          <button type="button" aria-pressed={spotify} onClick={() => setSpotify(true)}>{c.spotify}</button>
        </div>
        <p className="fine" aria-live="polite">{spotify ? c.noteSpotify : c.noteLocal}</p>
      </div>
      <ul className="sources-list" ref={list} data-in={seen}>
        {c.rows.map(([name, both_], i) => {
          const off = spotify && !both_
          return <li key={name} data-off={off} style={vars({ "--i": i })}><span>{name}</span><span className="sr">{off ? c.no : c.yes}</span></li>
        })}
      </ul>
    </Flow>
  )
}

const faq: Part = { look: "rain", art: "bokeh", track: "bokeh", dim: 0.3 }

export function Faq() {
  const c = useCopy().faq
  return (
    <Flow id="faq" part={faq} className="faq">
      <Big id="faq-h" lines={c.lines} />
      <div className="faq-list">
        {c.items.map(([q, a]) => <details key={q} name="faq"><summary>{q}</summary><p>{a}</p></details>)}
      </div>
    </Flow>
  )
}

const end: Part = { look: "ring", art: "linie", track: "letzte-linie", dim: 0 }

/** Der Ring aus dem App-Zeichen wächst um den Download und gibt dem Zeiger nach. */
export function End() {
  const c = useCopy()
  const box = useRef<HTMLDivElement>(null)
  const frame = (v: View) => {
    const e = still.on ? 1 : both(span(v.p, 0, 0.7))
    const max = Math.min(0.36, (v.w / v.h) * 0.43)
    if (director.is("get")) stage.aux = [lerp(max * 0.22, max, e), stage.at.x, stage.at.y, 0]
    box.current!.style.transform = `scale(${lerp(0.86, 1, e).toFixed(3)})`
    box.current!.style.opacity = span(e, 0.25, 0.7).toFixed(3)
  }
  return (
    <Pin id="get" screens={2} part={end} frame={frame} className="end">
      <div className="end-box" ref={box}>
        <Big id="get-h" lines={c.end.lines} />
        <p className="lead">{c.end.text}</p>
        <Action href={DOWNLOAD}>{c.end.get}</Action>
      </div>
    </Pin>
  )
}

export function Footer() {
  const c = useCopy().foot
  return (
    <footer className="foot">
      <a className="brand" href="/"><Mark />Remixtify</a>
      <p>{c.note}</p>
      <nav aria-label="Links">
        <a href={REPO}>{c.code}</a>
        <a href="/changelogs">{c.versions}</a>
        <a href={`${REPO}/blob/main/LICENSE`}>{c.license}</a>
      </nav>
    </footer>
  )
}
