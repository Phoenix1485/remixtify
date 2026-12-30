import synthUrl from "./synth.js?url"
import type { TrackId } from "./synth.js"
import { ticker } from "./ticker"
import { useSyncExternalStore } from "react"

export const EQ_FREQS = [60, 150, 400, 1000, 2400, 15000]

/** Pegel für die Szenen. Ohne Musik stehen alle auf null. */
export const levels = { bass: 0, mid: 0, high: 0, beat: 0, bands: new Float32Array(6) }

let ctx: AudioContext | null = null
let node: AudioWorkletNode | null = null
let filters: BiquadFilterNode[] = []
let bins: Uint8Array<ArrayBuffer>
let analyser: AnalyserNode
let on = false
let failed = false
let track: TrackId = "ocker"
let pair: { pair: [TrackId, TrackId]; mix: number } | null = null
const gains = [0, 0, 0, 0, 0, 0]
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((l) => l())
let beatAt = 0
export const clock = { beat: 0 }

async function build() {
  const c = new AudioContext({ latencyHint: "playback" })
  await c.audioWorklet.addModule(synthUrl)
  node = new AudioWorkletNode(c, "remixtify-demo", { numberOfInputs: 0, outputChannelCount: [2] })
  filters = EQ_FREQS.map((f, i) => new BiquadFilterNode(c, { type: i === 0 ? "lowshelf" : i === 5 ? "highshelf" : "peaking", frequency: Math.min(f, c.sampleRate * 0.45), Q: 0.9, gain: gains[i] }))
  analyser = new AnalyserNode(c, { fftSize: 2048, smoothingTimeConstant: 0.6 })
  bins = new Uint8Array(analyser.frequencyBinCount)
  const limiter = new DynamicsCompressorNode(c, { threshold: -3, ratio: 12, attack: 0.003, release: 0.12, knee: 3 })
  const out = new GainNode(c, { gain: 0.7 })
  ;([node, ...filters, limiter, analyser, out, c.destination] as AudioNode[]).reduce((a, b) => a.connect(b))
  node.port.onmessage = ({ data }: MessageEvent<number>) => {
    if (Math.floor(data) !== Math.floor(clock.beat)) beatAt = performance.now()
    clock.beat = data
  }
  ctx = c
}

const mean = (a: number, b: number) => {
  const hz = ctx!.sampleRate / 2048
  const [x, y] = [Math.max(1, Math.floor(a / hz)), Math.ceil(b / hz)]
  let s = 0
  for (let i = x; i <= y; i++) s += bins[i] ?? 0
  return s / (y - x + 1) / 255
}

const EDGES = [30, 100, 250, 640, 1600, 5000, 15000]

ticker.add((now, dt) => {
  const live = on && ctx?.state === "running"
  if (live) analyser.getByteFrequencyData(bins)
  const k = 1 - Math.exp(-dt / 60)
  const set = (key: "bass" | "mid" | "high", v: number) => (levels[key] += (v - levels[key]) * k)
  set("bass", live ? Math.max(0, mean(30, 130) - 0.25) * 1.3 : 0)
  set("mid", live ? mean(250, 2000) * 1.25 : 0)
  set("high", live ? mean(3000, 11000) * 1.5 : 0)
  levels.beat = live ? Math.exp(-(now - beatAt) / 170) : levels.beat * Math.exp(-dt / 170)
  for (let i = 0; i < 6; i++) levels.bands[i]! += ((live ? mean(EDGES[i]!, EDGES[i + 1]!) : 0) - levels.bands[i]!) * k
})

export const audio = {
  get on() {
    return on
  },
  async toggle(want = !on) {
    if (want && !ctx) {
      try {
        await build()
      } catch {
        failed = true
        return tell()
      }
      node!.port.postMessage(pair ?? { track })
    }
    on = want
    if (want) await ctx!.resume()
    node?.port.postMessage({ on })
    tell()
  },
  play(id: TrackId) {
    pair = null
    if (track !== id) {
      track = id
      tell()
    }
    node?.port.postMessage({ track: id })
  },
  mix(a: TrackId, b: TrackId, mix: number) {
    if (pair && Math.abs(pair.mix - mix) < 0.002) return
    pair = { pair: [a, b], mix }
    const lead = mix < 0.5 ? a : b
    if (track !== lead) {
      track = lead
      tell()
    }
    node?.port.postMessage(pair)
  },
  eq(i: number, gain: number) {
    gains[i] = gain
    const f = filters[i]
    if (f && ctx) f.gain.setTargetAtTime(gain, ctx.currentTime, 0.03)
  },
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}
export const usePlaying = () => useSyncExternalStore(subscribe, () => on)
export const useTrack = () => useSyncExternalStore(subscribe, () => track)
export const useAudioFailed = () => useSyncExternalStore(subscribe, () => failed)
