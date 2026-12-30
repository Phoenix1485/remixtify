import { useEffect, useRef } from "react"
import { cover } from "../engine/cover"
import { director, type Part, type View } from "../engine/director"
import { Shards } from "../engine/shards"
import { still } from "../engine/still"
import { span } from "../engine/ticker"
import { useCopy, useLang } from "../copy"
import { Big, Pin, Slot } from "../parts"

const part: Part = { look: "crystal", art: "mosaik", track: "scherbenlicht", dim: 0.5, slot: "shards" }

/** Das Cover „Mosaik“ zerspringt, die Scherben setzen sich zum App-Fenster zusammen. */
export function Library() {
  const c = useCopy().app
  const lang = useLang()
  const canvas = useRef<HTMLCanvasElement>(null)
  const from = useRef<HTMLSpanElement>(null)
  const to = useRef<HTMLImageElement>(null)
  const shards = useRef<Shards | null>(null)
  const src = `/app/home-${lang}.webp`

  useEffect(() => {
    const s = (shards.current ??= new Shards(canvas.current!, "/covers/mosaik.webp", src))
    s.swap(src)
  }, [src])

  const frame = (v: View) => {
    const s = shards.current
    const host = canvas.current!.getBoundingClientRect()
    const box = (el: Element) => {
      const r = el.getBoundingClientRect()
      return { x: r.left - host.left, y: r.top - host.top, w: r.width, h: r.height }
    }
    const usable = !!s?.works && s.loaded && !still.on
    to.current!.style.opacity = usable ? "0" : "1"
    if (!usable) {
      if (part.slot) {
        part.slot = undefined
        director.refresh("app")
      }
      return
    }
    const p = span(v.p, 0.1, 0.8)
    const live = p > 0
    const want = live ? "bar" : "shards"
    if (part.slot !== want) {
      part.slot = want
      director.refresh("app")
    }
    // Solange das Cover zerspringt, gibt es kein zweites in der Leiste.
    if (director.is("app")) cover.hide(live && p < 0.8)
    s!.draw(p, box(from.current!), box(to.current!), live, v.dt, v.now)
  }
  useEffect(() => () => cover.hide(false), [])

  return (
    <Pin id="app" screens={3.4} part={part} frame={frame} className="library">
      <div className="library-copy">
        <Big id="app-h" lines={c.lines} />
        <p className="lead">{c.text}</p>
      </div>
      <div className="library-view">
        <span className="library-from" ref={from}><Slot id="shards" /></span>
        <img ref={to} src={src} width="2560" height="1600" alt={c.alt} loading="lazy" />
      </div>
      <canvas
        ref={canvas}
        className="library-shards"
        aria-hidden="true"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          shards.current?.point(e.clientX - r.left, e.clientY - r.top, e.pointerType === "mouse")
        }}
        onPointerLeave={() => shards.current?.point(0, 0, false)}
      />
    </Pin>
  )
}
