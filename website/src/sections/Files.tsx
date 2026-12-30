import { useEffect, useRef } from "react"
import type { Part, View } from "../engine/director"
import { TRACKS, type TrackId } from "../engine/synth.js"
import { still } from "../engine/still"
import { both, clamp, lerp, span } from "../engine/ticker"
import { useCopy } from "../copy"
import { Big, Pin } from "../parts"

const part: Part = { look: "contours", art: "wetterkarte", track: "tiefdruck", dim: 0.5 }
const FILES: [string, TrackId][] = [
  ["01_nachtfaehre_FINAL.flac", "nachtfaehre"],
  ["scherbenlicht (2).mp3", "scherbenlicht"],
  ["signalrot-master.wav", "signalrot"],
  ["ocker_v3_neu.m4a", "ocker"],
  ["bokeh.320kbps.ogg", "bokeh"],
]
interface Letter { a: string; b: string; from: number; to: number }

/** Ordnet jedem Buchstaben des Titels einen aus dem Dateinamen zu. Der Rest fällt weg oder kommt neu dazu. */
function pair(file: string, title: string): Letter[] {
  const used = new Set<number>()
  const out: Letter[] = []
  ;[...title].forEach((b, to) => {
    const low = b.toLowerCase().replace("ä", "a")
    const from = [...file].findIndex((x, i) => !used.has(i) && x.toLowerCase() === low)
    if (from >= 0) used.add(from)
    out.push({ a: from >= 0 ? file[from]! : "", b, from, to })
  })
  ;[...file].forEach((a, from) => !used.has(from) && out.push({ a, b: "", from, to: -1 }))
  return out
}
const ROWS = FILES.map(([file, id]) => ({ file, track: TRACKS[id], letters: pair(file, TRACKS[id].title) }))

export function Files() {
  const c = useCopy().files
  const list = useRef<HTMLUListElement>(null)
  const spots = useRef<{ from: number[]; to: number[] }[] | null>(null)

  useEffect(() => {
    let gone = false
    const run = () => document.fonts.load("640 30px 'Archivo Variable'").then(() => {
      if (gone || !list.current) return
      const g = document.createElement("canvas").getContext("2d")!
      g.font = `640 ${getComputedStyle(list.current.querySelector(".file-text")!).fontSize} 'Archivo Variable'`
      const at = (s: string) => Array.from({ length: s.length }, (_, i) => g.measureText(s.slice(0, i)).width)
      spots.current = ROWS.map((r) => ({ from: at(r.file), to: at(r.track.title) }))
    })
    void run()
    addEventListener("resize", run)
    return () => {
      gone = true
      removeEventListener("resize", run)
    }
  }, [])

  const frame = (v: View) => {
    if (!spots.current) return
    const rows = list.current!.children
    ROWS.forEach((r, k) => {
      const t = still.on ? 1 : span(v.p, 0.1 + k * 0.11, 0.42 + k * 0.11)
      const row = rows[k] as HTMLElement
      const { from, to } = spots.current![k]!
      const els = row.querySelectorAll<HTMLElement>(".file-text > span")
      r.letters.forEach((l, i) => {
        const el = els[i]!
        const p = clamp(t * 1.5 - ((l.to < 0 ? l.from : l.to) / 24) * 0.5)
        if (l.to < 0) {
          // Endung, Unterstriche und Ziffern lösen sich und fallen.
          const f = p * p
          el.style.transform = `translate3d(${(from[l.from]! + Math.sin(l.from * 2.3) * 60 * p).toFixed(1)}px,${(f * 190 - p * 34).toFixed(1)}px,0) rotate(${(Math.sin(l.from * 5.1) * 220 * p).toFixed(1)}deg)`
          el.style.opacity = (1 - span(p, 0.35, 0.95)).toFixed(3)
          return
        }
        const e = both(p)
        const start = l.from >= 0 ? from[l.from]! : to[l.to]!
        const hop = Math.sin(e * Math.PI) * -(10 + Math.abs(to[l.to]! - start) * 0.22)
        el.style.transform = `translate3d(${lerp(start, to[l.to]!, e).toFixed(1)}px,${hop.toFixed(1)}px,0) scale(${l.from >= 0 ? 1 : lerp(0.7, 1, e).toFixed(3)})`
        if (l.from < 0) el.style.opacity = e.toFixed(3)
        const text = l.from >= 0 && e < 0.5 ? l.a : l.b
        if (el.textContent !== text) el.textContent = text
      })
      const done = both(span(t, 0.45, 1))
      const art = row.querySelector<HTMLElement>(".file-art")!
      art.style.transform = `perspective(400px) rotateY(${lerp(-180, 0, done).toFixed(1)}deg)`
      row.querySelector<HTMLElement>(".file-artist")!.style.opacity = span(t, 0.75, 1).toFixed(3)
    })
  }

  return (
    <Pin id="files" screens={2.8} part={part} frame={frame} className="files">
      <div className="files-copy">
        <Big id="files-h" lines={c.lines} />
        <p className="lead">{c.text}</p>
        <p className="fine">{c.formats}</p>
      </div>
      <ul className="files-list" ref={list}>
        {ROWS.map((r) => (
          <li key={r.file}>
            <span className="sr">{r.file}: {r.track.title}, {r.track.artist}</span>
            <span className="file-art" aria-hidden="true">
              <img src={`/covers/${r.track.cover}.webp`} width="64" height="64" alt="" loading="lazy" />
              <span className="file-back" />
            </span>
            <span className="file-text" aria-hidden="true">{r.letters.map((l, i) => <span key={i}>{l.a || l.b}</span>)}</span>
            <span className="file-artist" aria-hidden="true">{r.track.artist}</span>
          </li>
        ))}
      </ul>
    </Pin>
  )
}
