import { useEffect, useMemo, useRef, useState } from "react"
import { director, type Part, type View } from "../engine/director"
import { useStill, still } from "../engine/still"
import { both, clamp, lerp, span } from "../engine/ticker"
import { useCopy } from "../copy"
import { Big, Pin, Slot } from "../parts"

const part: Part = { look: "dunes", art: "duene", track: "ocker", dim: 0.4 }
const WORDS = ["OCKER", "GOLD", "UND", "WARMER", "STEIN"]
const ROWS = [[0], [1, 2], [3, 4]]
const TILES = [[0, 1], [2, 3], [4]]
const LETTERS = WORDS.flatMap((w, k) => [...w].map((c, i) => ({ c, k, i })))
const N = LETTERS.length
const MODES = 6
const FRAMES = 9

interface Spot { x: number; y: number; r: number; s: number; o: number }
interface Plate { x: number; y: number; w: number; h: number }
type Row = { words: number[]; width: number }

let widths: number[] | null = null
/** Laufweiten bei 100 px. Erst messen, wenn die Schrift geladen ist. */
function measure() {
  if (widths || !document.fonts.check("800 100px 'Archivo Variable'")) return widths
  const g = document.createElement("canvas").getContext("2d")!
  g.font = "800 100px 'Archivo Variable'"
  return (widths = LETTERS.map((l) => g.measureText(l.c).width))
}

const SPACE = 26
function rows(adv: number[], groups: number[][], gap = SPACE): Row[] {
  return groups.map((words) => ({ words, width: LETTERS.reduce((s, l, i) => s + (words.includes(l.k) ? adv[i]! : 0), 0) + gap * (words.length - 1) }))
}

/** Setzt Wörter zeilenweise, Koordinaten sind Buchstabenmitten. */
function set(adv: number[], row: Row, x: number, y: number, s: number, out: Spot[], gap = SPACE) {
  for (const k of row.words) {
    LETTERS.forEach((l, i) => {
      if (l.k !== k) return
      out[i] = { x: x + (adv[i]! * s) / 2, y, r: 0, s, o: 1 }
      x += adv[i]! * s
    })
    x += gap * s
  }
}

function layout(mode: number, adv: number[], cx: number, cy: number, w: number, h: number, t: number): { spots: Spot[]; plates: Plate[] } {
  const spots: Spot[] = new Array(N)
  const plates: Plate[] = []
  const small = w < 1000
  if (mode === 0) {
    const g = rows(adv, ROWS)
    const s = Math.min((small ? w * 0.86 : w * 0.5) / Math.max(...g.map((r) => r.width)), h * 0.0021)
    const left = cx - (Math.max(...g.map((r) => r.width)) * s) / 2
    g.forEach((r, i) => set(adv, r, left, cy + (i - 1) * 88 * s, s, spots))
  } else if (mode === 1) {
    const R = Math.min(w * 0.37, h * 0.27)
    const total = adv.reduce((a, b) => a + b, 0) + SPACE * 5
    const s = (R * Math.PI * 1.72) / total
    let a = -Math.PI / 2 - (total * s) / R / 2 + t * 0.16
    LETTERS.forEach((l, i) => {
      const half = (adv[i]! * s) / R / 2
      a += half
      spots[i] = { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, r: a + Math.PI / 2, s, o: 1 }
      a += half
      if (LETTERS[i + 1]?.k !== l.k) a += (SPACE * s) / R
    })
  } else if (mode === 2) {
    const rx = Math.min(small ? w * 0.4 : w * 0.28, h * 0.5)
    LETTERS.forEach((_, i) => {
      // Vorn liest man von links nach rechts, die Zeile zieht nach links vorbei.
      const a = t * 0.42 - (i / N) * Math.PI * 2
      const z = (Math.sin(a) + 1) / 2
      const [x, y] = [Math.cos(a) * rx, Math.sin(a) * rx * 0.44]
      spots[i] = { x: cx + x * 0.97 + y * 0.24, y: cy + y * 0.97 - x * 0.24, r: 0, s: lerp(0.28, 0.86, z) * (small ? Math.max(0.5, w / 1000) : Math.min(1, w / 900)), o: lerp(0.35, 1, z) }
    })
  } else if (mode === 3) {
    const pad = 22
    const groups = rows(adv, TILES, pad * 2 + 14)
    const s = Math.min((small ? w * 0.78 : w * 0.44) / Math.max(...groups.map((r) => r.width)), h * 0.0014)
    groups.forEach((r, j) => {
      let x = cx - (r.width * s) / 2
      const y = cy + (j - 1) * 122 * s
      set(adv, r, x, y, s, spots, pad * 2 + 14)
      for (const k of r.words) {
        const ww = LETTERS.reduce((a, l, i) => a + (l.k === k ? adv[i]! : 0), 0) * s
        plates.push({ x: x - pad * s, y: y - 54 * s, w: ww + pad * 2 * s, h: 108 * s })
        x += ww + (pad * 2 + 14) * s
      }
    })
  } else if (mode === 4) {
    WORDS.forEach((_, k) => {
      const z = (k / WORDS.length + t * 0.13) % 1
      const s = (0.1 / (1.06 - z)) * Math.min(1.5, w / 620)
      const r = rows(adv, [[k]])[0]!
      const o = span(z, 0.7, 0.8) * (1 - span(z, 0.92, 0.99))
      set(adv, r, cx - (r.width * s) / 2, cy, s, spots)
      LETTERS.forEach((l, i) => l.k === k && (spots[i]!.o = o))
    })
  } else {
    const groups = rows(adv, [[0, 1], [2, 3, 4]])
    const s = Math.min((small ? w * 0.7 : w * 0.38) / groups[1]!.width, h * 0.001)
    const [pw, ph] = [34 * s, 78 * s]
    const span_ = small ? w * 0.45 : w * 0.27
    groups.forEach((r, j) => {
      const x = j ? cx + span_ - r.width * s - pw : cx - span_ + pw
      const y = cy + (j - 0.5) * 190 * s
      set(adv, r, x, y, s, spots)
      plates.push({ x: x - pw, y: y - ph, w: r.width * s + pw * 2, h: ph * 2 })
    })
  }
  return { spots, plates }
}

/** Eine Zeile, sechs Inszenierungen: Jeder Buchstabe fliegt einzeln von einem Aufbau in den nächsten. */
export function Cinema() {
  const c = useCopy().cinema
  const calm = useStill()
  const [mode, setMode] = useState(0)
  const shown = useRef(0)
  const letters = useRef<HTMLDivElement>(null)
  const plates = useRef<HTMLDivElement>(null)
  const frames = useRef<HTMLDivElement>(null)
  const slot = useRef<HTMLDivElement>(null)
  const start = useMemo(() => performance.now(), [])
  useEffect(() => void document.fonts.load("800 100px 'Archivo Variable'"), [])

  const frame = (v: View) => {
    const adv = measure()
    if (!adv) return
    const t = still.on ? 2 : (v.now - start) / 1000
    const P = still.on ? shown.current : Math.min(MODES - 1, v.p * (MODES - 1 + 0.45))
    const a = Math.min(MODES - 1, Math.floor(P))
    const b = Math.min(MODES - 1, a + 1)
    const m = still.on ? 0 : span(P - a, 0.42, 0.98)
    const [cx, cy] = v.w < 1000 ? [v.w / 2, v.h * 0.55] : [v.w * 0.69, v.h * 0.49]
    const A = layout(a, adv, cx, cy, v.w, v.h, t)
    const B = m > 0 ? layout(b, adv, cx, cy, v.w, v.h, t) : A
    const els = letters.current!.children
    for (let i = 0; i < N; i++) {
      const [f, g] = [A.spots[i]!, B.spots[i]!]
      const e = both(clamp(m * 1.55 - (i / N) * 0.55))
      const air = Math.sin(e * Math.PI)
      const side = i % 2 ? 1 : -1
      const [dx, dy] = [g.x - f.x, g.y - f.y]
      const x = lerp(f.x, g.x, e) - dy * air * 0.32 * side
      const y = lerp(f.y, g.y, e) + dx * air * 0.32 * side - air * v.h * 0.04
      let turn = (g.r - f.r) % (Math.PI * 2)
      if (turn > Math.PI) turn -= Math.PI * 2
      if (turn < -Math.PI) turn += Math.PI * 2
      const el = els[i] as HTMLElement
      el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%) rotate(${(f.r + turn * e + air * side * 0.9).toFixed(3)}rad) scale(${(lerp(f.s, g.s, e) * (1 + air * 0.25)).toFixed(4)})`
      el.style.opacity = lerp(f.o, g.o, e).toFixed(3)
    }
    // Fünf Platten für „Bühne“, zwei Blasen für „Nachrichten“.
    const sets = [{ mode: 3, at: 0, n: 5 }, { mode: 5, at: 5, n: 2 }]
    for (const s of sets) {
      const on = a === s.mode ? 1 - span(m, 0, 0.35) : b === s.mode ? span(m, 0.62, 1) : 0
      const src = a === s.mode ? A : b === s.mode ? B : null
      for (let i = 0; i < s.n; i++) {
        const el = plates.current!.children[s.at + i] as HTMLElement
        const r = src?.plates[i]
        el.style.opacity = r ? on.toFixed(3) : "0"
        if (!r || !on) continue
        el.style.width = `${r.w.toFixed(1)}px`
        el.style.height = `${r.h.toFixed(1)}px`
        el.style.transform = `translate3d(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px,0) scale(${lerp(0.9, 1, both(on)).toFixed(3)})`
      }
    }
    const deep = a === 4 ? 1 - span(m, 0, 0.5) : b === 4 ? span(m, 0.4, 1) : 0
    ;[...frames.current!.children].forEach((el, i) => {
      const z = (i / FRAMES + t * 0.13) % 1
      const f = el as HTMLElement
      f.style.opacity = (deep * span(z, 0, 0.3) * (1 - span(z, 0.85, 1)) * 0.75).toFixed(3)
      if (deep) f.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0) translate(-50%,-50%) rotate(${((1 - z) * 16).toFixed(2)}deg) scale(${(0.1 / (1.06 - z)).toFixed(4)})`
    })
    const now = m > 0.5 ? b : a
    const size = now === 1 ? Math.min(v.w * 0.37, v.h * 0.27) * 1.42 : Math.min(v.w < 1000 ? v.w * 0.4 : v.w * 0.28, v.h * 0.5) * 0.46
    slot.current!.style.cssText = `width:${size}px;height:${size}px;transform:translate3d(${cx - size / 2}px,${cy - size / 2}px,0)`
    if (now !== shown.current && !still.on) {
      shown.current = now
      setMode(now)
    }
    const want = shown.current === 1 || shown.current === 2 ? "cinema" : undefined
    if (part.slot !== want) {
      part.slot = want
      part.shape = "circle"
      director.refresh("cinema")
    }
  }
  const go = (i: number) => {
    if (!calm) return director.jump("cinema", Math.min(1, (i + 0.12) / (MODES - 1 + 0.45)))
    shown.current = i
    setMode(i)
  }

  return (
    <Pin id="cinema" screens={7} part={part} frame={frame} className="cinema">
      <div className="cinema-screen" aria-hidden="true">
        <div ref={frames}>{Array.from({ length: FRAMES }, (_, i) => <i className="cinema-frame" key={i} />)}</div>
        <div ref={plates}>{Array.from({ length: 7 }, (_, i) => <i className={i < 5 ? "cinema-tile" : "cinema-bubble"} key={i} />)}</div>
        <div ref={slot} className="cinema-slot"><Slot id="cinema" /></div>
        <div ref={letters}>{LETTERS.map((l, i) => <span className="cinema-letter" key={i}>{l.c}</span>)}</div>
      </div>
      <div className="cinema-copy">
        <Big id="cinema-h" lines={c.lines} />
        <p className="lead">{c.text}</p>
        <div className="cinema-list" role="group" aria-label={c.list}>
          {c.modes.map((x, i) => <button type="button" key={x} aria-pressed={i === mode} onClick={() => go(i)}>{x}</button>)}
        </div>
        <p className="fine cinema-more">{c.more}</p>
      </div>
    </Pin>
  )
}
