// Portierung von player/src-tauri/src/audio/synth.rs. Die Demostücke sind reine Funktionen der Zeit,
// deshalb rechnet sie der Browser selbst und es wird keine Audiodatei geladen.
// Dieselbe Datei läuft als AudioWorklet und liefert der Oberfläche die Wellenformen.

const DRIFT = 0, HOUSE = 1, DUB = 2, DAWN = 3

const NACHT = ["Der letzte Bus ist längst vorbei", "Ein Licht im Fenster gegenüber", "Der Fluss wird mit der Stadt vertraut", "Du zeigst mir drüben unser Haus", "", "Wir fahren durch die Nacht", "Die Brücke zieht an uns vorbei", "Der Wind legt sich auf meine Hand", "Am Ufer wird es langsam hell", "", "Und unser Kiosk macht schon auf", "Der Kaffee dampft in deiner Hand", "Wir bleiben noch ein kleines Stück", "", "Wir fahren durch die Nacht", "Und keiner fragt wohin es geht"]
const SCHERBEN = ["Tausend Farben auf dem Boden", "Jede Scherbe hält ein Licht", "Setz sie neu zusammen", "Bis ein anderes Bild entsteht", "", "Halt mich gegen die Sonne", "Halt mich gegen das Licht", "Was zerbrochen ist, das funkelt", "Was ganz ist, tut das nicht", "", "Tausend Farben auf dem Boden", "Und wir tanzen mitten durch", "Halt mich gegen die Sonne", "Halt mich gegen das Licht"]
const OCKER = ["Der Sand erzählt vom letzten Jahr", "Die Spur ist längst verweht", "Ich gehe, bis der Schatten wächst", "Und jede Düne mich versteht", "", "Ocker, Gold und warmer Stein", "Der Tag wird langsam weit", "Ocker, Gold und nichts dabei", "Als eine Handvoll Zeit", "", "Der Wind schreibt meinen Namen auf", "Und wischt ihn wieder fort"]

/** from ist der Takt, an dem die Website einsteigt. */
export const TRACKS = {
  nachtfaehre: { title: "Nachtfähre", artist: "Mira West", cover: "nachtfahrten", bpm: 104, root: 45, minor: true, bars: 56, style: DRIFT, seed: 71, first: 8, lines: NACHT, from: 8 },
  "letzte-linie": { title: "Letzte Linie", artist: "Mira West", cover: "linie", bpm: 118, root: 43, minor: true, bars: 64, style: DRIFT, seed: 33, from: 8 },
  scherbenlicht: { title: "Scherbenlicht", artist: "Fenster Nord", cover: "mosaik", bpm: 124, root: 41, minor: true, bars: 72, style: HOUSE, seed: 5, first: 16, lines: SCHERBEN, from: 8 },
  glashaus: { title: "Glashaus", artist: "Fenster Nord", cover: "mosaik", bpm: 126, root: 48, minor: true, bars: 80, style: HOUSE, seed: 19, from: 8 },
  ocker: { title: "Ocker", artist: "Ida Sandmann", cover: "duene", bpm: 96, root: 45, minor: false, bars: 44, style: DAWN, seed: 8, first: 6, lines: OCKER, from: 8 },
  signalrot: { title: "Signalrot", artist: "Kontor 9", cover: "signalrot", bpm: 132, root: 40, minor: true, bars: 80, style: DUB, seed: 90, from: 8 },
  tiefdruck: { title: "Tiefdruck", artist: "Kontor 9", cover: "wetterkarte", bpm: 110, root: 42, minor: true, bars: 56, style: DUB, seed: 77, from: 8 },
  bokeh: { title: "Bokeh", artist: "Pola Lindgren", cover: "bokeh", bpm: 100, root: 44, minor: true, bars: 52, style: DRIFT, seed: 63, from: 8 },
  formen: { title: "Formenlehre", artist: "Pola Lindgren", cover: "formen", bpm: 108, root: 48, minor: false, bars: 56, style: DRIFT, seed: 15, from: 8 },
}

const syllables = (word) => {
  let n = 0, prev = false
  for (const c of word.toLowerCase()) {
    const v = "aeiouyäöü".includes(c)
    if (v && !prev) n++
    prev = v
  }
  return Math.max(1, n)
}

const hash = (x) => {
  x = ((x ^ 61) ^ (x >>> 16)) >>> 0
  x = Math.imul(x, 9) >>> 0
  x = (x ^ (x >>> 4)) >>> 0
  x = Math.imul(x, 0x27d4eb2d) >>> 0
  x = (x ^ (x >>> 15)) >>> 0
  return x / 4294967295
}
const hz = (note) => 440 * 2 ** ((note - 69) / 12)
const osc = (p) => {
  const x = (p - Math.floor(p)) * 2 - 1
  const y = 4 * x * (1 - Math.abs(x))
  return -(0.225 * (y * Math.abs(y) - y) + y)
}
const mod = (a, n) => ((a % n) + n) % n

export class Synth {
  constructor(t) {
    this.t = t
    const scale = t.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]
    const degree = (d) => t.root + scale[mod(d, 7)] + 12 * Math.floor(d / 7)
    const k = t.seed % 3
    const prog = t.minor ? [[0, 5, 2, 6], [0, 3, 5, 4], [0, 2, 5, 3]][k] : k === 0 ? [0, 4, 5, 3] : [0, 5, 3, 4]
    this.chords = prog.map((p) => [0, 1, 2, 3].map((i) => {
      const n = degree(p + 2 * i) + 12
      return hz(n > t.root + 24 ? n - 12 : n)
    }))
    this.bass = prog.map((p) => {
      const n = degree(p) - 12
      return hz(n > t.root - 4 ? n - 12 : n)
    })
    this.arp = Array.from({ length: 16 }, (_, i) => hz(degree(prog[i >> 2] + 2 * Math.floor(hash(t.seed * 31 + i) * 4)) + 24))
    this.duration = (t.bars * 240) / t.bpm + 1.5
    this.voice = []
    this.vi = 0
    const beat = 60 / t.bpm
    let n = 0
    for (const [i, text] of (t.lines ?? []).entries()) {
      if (!text) continue
      let at = (t.first + i * 2) * 4 * beat
      const words = text.split(" ")
      const weights = words.map(syllables)
      const step = Math.min(6.5 / weights.reduce((a, b) => a + b, 0), 0.75) * beat
      for (const w of weights) {
        n++
        const bar = Math.floor((at * t.bpm) / 240)
        const s = [0, 2, 4, 2][Math.floor(hash(t.seed + n * 7) * 4) % 4]
        this.voice.push({ start: at, end: at + w * step - 0.025, freq: hz(degree(prog[(bar >> 1) % 4] + s) + 12) })
        at += w * step
      }
    }
  }

  lead(time, energy) {
    const eighth = 30 / this.t.bpm
    const step = time / eighth
    const i = Math.floor(step)
    if (!(hash(this.t.seed * 13 + (i % 32)) > 0.42)) return 0
    const f = this.arp[(i >> 1) % 16]
    const since = (step - i) * eighth
    return (osc(f * time) + 0.35 * osc(2 * f * time) + 0.12 * osc(3 * f * time)) * Math.exp(-since * 7) * Math.min(1, since * 400) * energy
  }

  /** Schreibt einen Stereowert nach out[0], out[1]. */
  sample(time, n, out) {
    const t = this.t
    const spb = 60 / t.bpm
    const beat = time / spb
    const bar = beat / 4
    const barI = Math.floor(bar)
    const section = barI >> 3
    const last = barI >= t.bars
    const fade = Math.min(1, Math.max(0, (this.duration - time) / 1.5))
    const intro = barI < 4
    const breakdown = section % 4 === 3 && !last
    const beatI = Math.floor(beat)
    const sinceBeat = (beat - beatI) * spb
    const c = (barI >> 1) % 4
    const chord = this.chords[c]
    const duck = intro || breakdown || t.style === DAWN ? 1 : 1 - 0.65 * Math.exp(-sinceBeat * 9)
    let l = 0, r = 0
    const swell = 0.75 + 0.25 * osc(time / (spb * 32))
    for (let i = 0; i < 4; i++) {
      const f = chord[i], d = 0.0016 * (i + 1)
      const bright = 0.28 + 0.12 * osc(time * 0.07 + i * 0.21)
      const a = osc(f * (1 - d) * time) + bright * osc(2 * f * time) + 0.1 * osc(3 * f * time)
      const b = osc(f * (1 + d) * time) + bright * osc(2 * f * time + 0.3) + 0.1 * osc(3 * f * time + 0.2)
      const pan = 0.35 + 0.1 * i
      l += a * (1 - pan)
      r += b * pan
    }
    const into = (bar / 2 - Math.floor(bar / 2)) * 8 * spb
    const pad = 0.085 * swell * duck * Math.min(into * 60, 1, (8 * spb - into) * 60)
    l *= pad
    r *= pad
    if (!last) {
      const kick = t.style === HOUSE || t.style === DUB ? !intro && !breakdown : t.style === DRIFT ? !intro && !breakdown && beatI % 8 !== 3 && beatI % 8 !== 7 : barI >= 8 && beatI % 2 === 0
      if (kick) {
        const k = osc(46 * sinceBeat + 3.6 * (1 - Math.exp(-sinceBeat * 38))) * Math.exp(-sinceBeat * 11) * (t.style === DAWN ? 0.38 : 0.62)
        l += k
        r += k
      }
      if (!intro && beatI % 2 === 1 && t.style !== DAWN) {
        const s = ((hash((n ^ 0x5bd1) >>> 0) * 2 - 1) * 0.5 + osc(190 * sinceBeat) * 0.4) * Math.exp(-sinceBeat * 20) * (breakdown ? 0.1 : 0.24)
        l += s * 0.95
        r += s
      }
      const six = beat * 4
      const sixI = Math.floor(six)
      const since = ((six - sixI) * spb) / 4
      const hat = hash(t.seed * 3 + (sixI % 16))
      if (section >= 1 && hat > 0.35) {
        const h = (hash(n) - hash((n - 1) >>> 0)) * Math.exp(-since * 70) * 0.09 * hat
        l += h
        r += h * 0.7
      }
      if (!intro) {
        const f = this.bass[c]
        const pat = t.style === DAWN ? 0.6 : t.style === DUB ? (sixI % 8 === 3 ? 1 : 0.35) : sixI % 4 === 2 ? 1 : 0.55
        const b = (osc(f * time) + 0.35 * osc(2 * f * time) + 0.1 * osc(3 * f * time)) * Math.min(1, since * 500) * Math.exp(-since * 5) * pat * 0.26 * duck
        l += b
        r += b
      }
      const energy = intro ? 0.05 : breakdown ? 0.13 : 0.1
      const echo = spb * 0.75
      const d = this.lead(time, energy)
      const e1 = time > echo ? this.lead(time - echo, energy * 0.42) : 0
      const e2 = time > echo * 2 ? this.lead(time - echo * 2, energy * 0.2) : 0
      l += d * 0.7 + e1 + e2 * 0.3
      r += d * 0.9 + e1 * 0.3 + e2
    }
    const V = this.voice
    if (V.length) {
      while (this.vi > 0 && V[this.vi - 1].start > time) this.vi--
      while (this.vi < V.length && V[this.vi].start <= time) this.vi++
      if (this.vi > 0) {
        const v = V[this.vi - 1]
        const rel = v.end - time
        if (rel > -0.12) {
          const env = Math.min(1, (time - v.start) * 45) * (rel < 0 ? 1 + rel / 0.12 : 1) * 0.12
          const p = v.freq * time + (0.004 * v.freq * osc(5.2 * time)) / 5.2
          const s = (osc(p) + 0.55 * osc(2 * p) + 0.32 * osc(3 * p) + 0.2 * osc(4 * p) + 0.08 * osc(5 * p)) * env
          l += s
          r += s * 0.92
        }
      }
    }
    out[0] = Math.tanh(l * fade * 0.95)
    out[1] = Math.tanh(r * fade * 0.95)
  }
}

if (typeof registerProcessor === "function") {
  /** Zwei Decks. Das zweite übernimmt taktgenau, sobald ein Abschnitt einen anderen Titel will. */
  class Player extends AudioWorkletProcessor {
    constructor() {
      super()
      this.decks = []
      this.tick = 0
      this.level = 0
      this.on = false
      this.port.onmessage = ({ data }) => this.take(data)
    }

    deck(key, phase, rate = 1) {
      const s = new Synth(TRACKS[key])
      return { key, s, rate, gain: 0, to: 1, time: ((s.t.from * 4 + phase) * 60) / s.t.bpm }
    }

    phase() {
      const d = this.decks.at(-1)
      return d ? ((d.time * d.s.t.bpm) / 60) % 4 : 0
    }

    take(m) {
      if (m.on !== undefined) this.on = m.on
      if (m.track) {
        if (this.decks.at(-1)?.key !== m.track || this.pair) {
          this.pair = null
          const next = this.deck(m.track, this.phase())
          for (const d of this.decks) d.to = 0
          this.decks = [...this.decks.slice(-1), next]
        }
      }
      if (m.pair) {
        if (this.pair !== m.pair.join()) {
          this.pair = m.pair.join()
          const p = this.phase()
          const a = this.deck(m.pair[0], p)
          const b = this.deck(m.pair[1], p, TRACKS[m.pair[0]].bpm / TRACKS[m.pair[1]].bpm)
          a.gain = b.gain = 0
          this.decks = [a, b]
        }
        this.decks[0].to = Math.cos((m.mix * Math.PI) / 2)
        this.decks[1].to = Math.sin((m.mix * Math.PI) / 2)
      }
    }

    process(_, [[L, R]]) {
      const o = [0, 0]
      const n = L.length
      const fade = 1 - Math.exp(-1 / (sampleRate * 0.28))
      const gate = 1 - Math.exp(-1 / (sampleRate * 0.06))
      const awake = this.on || this.level > 0.0005
      for (let i = 0; i < n; i++) {
        let l = 0, r = 0
        this.level += ((this.on ? 1 : 0) - this.level) * gate
        if (awake) for (const d of this.decks) {
          d.gain += (d.to - d.gain) * fade
          if (d.gain > 0.0005) {
            d.s.sample(d.time, Math.floor(d.time * sampleRate) >>> 0, o)
            l += o[0] * d.gain
            r += o[1] * d.gain
          }
          d.time += d.rate / sampleRate
          // Kurz vor dem Ende zurück an den Einstieg, damit der Ton nicht abreißt.
          const loop = (d.s.t.bars * 240) / d.s.t.bpm
          if (d.time >= loop) d.time -= loop - (d.s.t.from * 240) / d.s.t.bpm
        }
        L[i] = l * this.level
        if (R) R[i] = r * this.level
      }
      if (this.decks.length > 1 && !this.pair && this.decks[0].gain < 0.001) this.decks.shift()
      if (awake && ++this.tick % 4 === 0) {
        const d = this.decks.at(-1)
        if (d) this.port.postMessage((d.time * d.s.t.bpm) / 60)
      }
      return true
    }
  }
  registerProcessor("remixtify-demo", Player)
}
