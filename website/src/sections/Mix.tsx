import { useEffect, useRef } from "react"
import { audio, clock, levels, usePlaying } from "../engine/audio"
import { director, type Part, type View } from "../engine/director"
import { still } from "../engine/still"
import { Synth, TRACKS } from "../engine/synth.js"
import { clamp, damp, lerp, span } from "../engine/ticker"
import { useCopy } from "../copy"
import { Big, Pin } from "../parts"

const part: Part = { look: "waveform", art: "mosaik", track: "scherbenlicht", dim: 0.72, ownAudio: true }
const PER_BEAT = 6
const BEATS = 64

/** Spitzenwerte aus dem echten Demostück, sechs je Schlag. */
function peaks(id: "scherbenlicht" | "glashaus") {
  const s = new Synth(TRACKS[id])
  const spb = 60 / TRACKS[id].bpm
  const o = [0, 0]
  return Float32Array.from({ length: BEATS * PER_BEAT }, (_, i) => {
    let max = 0
    for (let k = 0; k < 28; k++) {
      s.sample((TRACKS[id].from * 4 + (i + k / 28) / PER_BEAT) * spb, i * 28 + k, o)
      max = Math.max(max, Math.abs(o[0]!))
    }
    return max
  })
}

/** Zwei Wellenformen verzahnen sich. Links vom Schieber läuft schon der gemeinsame Takt. */
export function Mix() {
  const c = useCopy().mix
  const playing = usePlaying()
  const canvas = useRef<HTMLCanvasElement>(null)
  const range = useRef<HTMLInputElement>(null)
  const data = useRef<[Float32Array, Float32Array] | null>(null)
  const s = useRef({ x: 0, hand: null as number | null, p: 0, drift: 0 })

  useEffect(() => {
    const run = () => (data.current = [peaks("scherbenlicht"), peaks("glashaus")])
    const id = setTimeout(run, 1800)
    return () => clearTimeout(id)
  }, [])

  const frame = (v: View) => {
    const el = canvas.current!
    const st = s.current
    // Scrollen übernimmt wieder, sobald sich die Seite bewegt.
    if (Math.abs(v.p - st.p) > 0.004) {
      st.hand = null
      st.p = v.p
    }
    const want = st.hand ?? (still.on ? 0.55 : lerp(0.04, 0.96, span(v.p, 0.08, 0.92)))
    st.x = lerp(st.x, want, still.on ? 1 : damp(v.dt, 60))
    if (st.hand === null) range.current!.value = String(Math.round(st.x * 100))
    if (director.is("mix")) audio.mix("scherbenlicht", "glashaus", st.x)
    if (!data.current) return
    const [w, h] = [el.clientWidth, el.clientHeight]
    const d = Math.min(2, devicePixelRatio)
    if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) [el.width, el.height] = [Math.round(w * d), Math.round(h * d)]
    const g = el.getContext("2d")!
    g.setTransform(d, 0, 0, d, 0, 0)
    g.clearRect(0, 0, w, h)
    if (!still.on) st.drift += playing ? 0 : v.dt * 0.0011
    const beat = (playing ? clock.beat : 0) + st.drift
    const step = Math.max(9, w / 118)
    const zip = st.x * w
    const mid = h / 2
    const gape = h * 0.27
    const reach = w * 0.16
    const amp = h * 0.24
    const first = Math.floor(beat * PER_BEAT)
    const off = (beat * PER_BEAT - first) * step
    const [A, B] = data.current
    const len = A.length
    const bar = Math.max(3, step * 0.3)
    g.lineCap = "round"
    for (const [k, wave, dir, color] of [[0, A, -1, "#c3cefd"], [1, B, 1, "#ff9db4"]] as const) {
      g.strokeStyle = color
      for (let i = -1; i * step - off < w + step; i++) {
        const x = i * step - off + (k ? step / 2 : 0)
        const away = Math.max(0, x - zip)
        const open = gape * (1 - Math.exp(-away / reach))
        const tilt = away > 0 ? ((gape / reach) * Math.exp(-away / reach)) * dir : 0
        const n = first + i
        const a = Math.max(0.05, wave[((n % len) + len) % len]!) * amp
        const near = Math.exp(-(((x - zip) / 60) ** 2))
        const pulse = away > 0 || still.on ? 0 : levels.beat * 5
        const y = mid + dir * open
        // Zähne zeigen zur Mitte, die lange Seite trägt den Pegel nach außen.
        const [inner, outer] = [6 + a * 0.32 + near * 8, a + 5]
        const [sx, sy] = [-tilt, 1]
        const l = Math.hypot(sx, sy)
        g.globalAlpha = away > 0 ? 0.5 + 0.35 * near : 0.95
        g.lineWidth = bar + (n % PER_BEAT === 0 ? 1.6 : 0) + pulse * 0.25
        g.beginPath()
        g.moveTo(x - (sx / l) * inner * dir, y - (sy / l) * inner * dir)
        g.lineTo(x + (sx / l) * (outer + pulse) * dir, y + (sy / l) * (outer + pulse) * dir)
        g.stroke()
      }
    }
    // Der Schieber trägt die Form des App-Zeichens.
    g.globalAlpha = 1
    g.beginPath()
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 2
      const r = 25 * (1 + 0.09 * Math.sin(3 * a + 0.7) + 0.05 * Math.sin(5 * a - 1.1)) + levels.beat * 3
      g.lineTo(zip + Math.cos(a) * r, mid + Math.sin(a) * r)
    }
    g.closePath()
    g.fillStyle = "#0d1022"
    g.fill()
    g.lineWidth = 9
    g.strokeStyle = "#fff"
    g.stroke()
  }

  return (
    <Pin id="mix" screens={3} part={part} rest={0.5} frame={frame} className="mix">
      <div className="mix-copy">
        <Big id="mix-h" lines={c.lines} />
        <p className="lead">{c.text}</p>
      </div>
      <div className="mix-zip">
        <canvas ref={canvas} aria-hidden="true" />
        <input
          ref={range}
          type="range"
          min="0"
          max="100"
          defaultValue="4"
          aria-label={c.slider}
          onChange={(e) => (s.current.hand = clamp(Number(e.target.value) / 100))}
        />
      </div>
      <div className="mix-tracks">
        <p className="mix-a"><b>Scherbenlicht</b>124 BPM</p>
        <p className="mix-b"><b>Glashaus</b>126 BPM</p>
        <p className="mix-rate">{c.rate}</p>
      </div>
    </Pin>
  )
}
