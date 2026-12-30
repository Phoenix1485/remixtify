import { describe, expect, it } from 'vitest'
import { contrast, PRESETS as PALETTES, readable } from './color'
import { bandResponse, basic, EQ_PRESETS, freqAt, mixBands, preamp, presetBands, response, xOf } from './eq'
import { clockTime, dayLabel } from './format'
import { barSeconds, bassGains, gains, snap, syncRatio } from './mix'
import { bezier, curve } from './motion'
import { buildRecap } from './recap'
import type { Play } from './types'
import { track } from '@/test-data'

describe('Bewegung', () => {
  it('löst die Bézierkurve wie im Browser', () => {
    const f = bezier(curve.glide)
    expect(f(0)).toBe(0)
    expect(f(1)).toBe(1)
    expect(f(0.25)).toBeGreaterThan(0.7)
    let last = 0
    for (let i = 0; i <= 50; i++) {
      const v = f(i / 50)
      expect(v).toBeGreaterThanOrEqual(last - 1e-6)
      last = v
    }
    expect(bezier([0.25, 0.25, 0.75, 0.75])(0.4)).toBeCloseTo(0.4, 3)
  })
})

describe('Farben', () => {
  it('hält jede Aktionsfarbe auf ihrem Grund lesbar', () => {
    for (const p of Object.values(PALETTES)) expect(contrast(p.action, p.ground)).toBeGreaterThan(7)
  })
  it('hellt einen zu dunklen Akzent auf', () => {
    expect(contrast('#30205a', '#101326')).toBeLessThan(2)
    expect(contrast(readable('#30205a', '#101326'), '#101326')).toBeGreaterThanOrEqual(4.5)
  })
})

describe('Equalizer', () => {
  it('trifft die Verstärkung in der Bandmitte', () => {
    expect(bandResponse({ freq: 1000, gain: 5, q: 1, kind: 'peak' }, 1000)).toBeCloseTo(5, 2)
    expect(Math.abs(bandResponse({ freq: 1000, gain: 5, q: 1, kind: 'peak' }, 40))).toBeLessThan(0.2)
  })
  it('gleicht Anhebungen im Vorverstärker aus', () => {
    // Kein Preset verlässt den Bereich der Regler, sonst stünde ein Knopf außerhalb der Fläche.
    for (const p of EQ_PRESETS) {
      expect(p.gains, p.id).toHaveLength(6)
      expect(p.gains.every((g) => Math.abs(g) <= 6), p.id).toBe(true)
      const b = presetBands(p.id, 'pro')
      expect(b, p.id).toHaveLength(8)
      expect(b.every((x, i) => Math.abs(x.gain) <= 12 && (!i || x.freq > b[i - 1]!.freq)), p.id).toBe(true)
    }
    expect(new Set(EQ_PRESETS.map((p) => p.id)).size).toBe(EQ_PRESETS.length)
    const bass = basic(EQ_PRESETS.find((p) => p.id === 'bass')!.gains)
    expect(bass.map((b) => b.gain)).toEqual([5, 4, 3, 1, 0, 0])
    expect(preamp(bass)).toBeLessThan(-5)
    expect(preamp(basic([]))).toBe(0)
    expect(response(bass, 25)).toBeGreaterThan(4.5)
  })
  it('rechnet Frequenz und Position verlustfrei um', () => {
    for (const f of [20, 60, 1000, 15000]) expect(freqAt(xOf(f))).toBeCloseTo(f, 6)
  })
  it('mischt Presets auf halbem Weg', () => {
    expect(mixBands(basic([0]), basic([6]), 0.5)[0]!.gain).toBe(3)
  })
})

describe('Übergang', () => {
  it('hält die Leistung konstant', () => {
    for (let u = 0; u <= 1; u += 0.1) {
      const [a, b] = gains('smooth', u)
      expect(a * a + b * b).toBeCloseTo(1, 9)
    }
  })
  it('rechnet acht Takte bei 120 BPM zu 16 Sekunden', () => expect(barSeconds(8, 120)).toBe(16))
  it('gleicht nur nahe Tempi an', () => {
    const t = (bpm: number, c = 0.9) => track(1, { bpm, bpmConfidence: c })
    expect(syncRatio(t(124), t(126))).toBeCloseTo(124 / 126)
    expect(syncRatio(t(87), t(174))).toBe(1)
    expect(syncRatio(t(90), t(120))).toBeNull()
    expect(syncRatio(t(124, 0.1), t(126))).toBeNull()
  })
  it('rastet auf den Taktanfang ein', () => {
    expect(snap(9.2, track(1, { bpm: 120, bpmConfidence: 1, firstBeat: 0.5 }))).toBe(8.5)
    expect(snap(9.2, track(1))).toBe(9.2)
  })
  it('lässt den Bass ohne EQ unverändert', () => expect(bassGains('none', 0.5)).toBeNull())
})

describe('Rückblick', () => {
  const play = (id: number, trackId: number, ms: number, at: number): Play => ({ id, trackId, ms, startedAt: at, context: null })
  it('erfindet ohne Verlauf nichts', () => expect(buildRecap([], new Map())).toBeNull())
  it('zählt nur Musik und ordnet nach Hördauer', () => {
    const byId = new Map([track(1, { artist: 'A feat. B' }), track(2, { artist: 'C' }), track(3, { kind: 'episode' })].map((x) => [x.id, x]))
    const day = new Date(2026, 5, 1, 20).getTime()
    const r = buildRecap([play(1, 1, 60000, day), play(2, 2, 180000, day + 86400000), play(3, 3, 9e6, day), play(4, 99, 9e6, day)], byId)!
    expect(r.minutes).toBe(4)
    expect(r.artists.map((a) => a.name)).toEqual(['C', 'A'])
    expect(r.days).toBe(2)
    expect(r.peakHour).toBe(20)
  })
})

describe('Formate', () => {
  it('formatiert Zeiten', () => {
    expect(clockTime(75999)).toBe('1:15')
    expect(clockTime(3_723_000)).toBe('1:02:03')
    expect(clockTime(-5)).toBe('0:00')
  })
  it('benennt Tage relativ', () => {
    const now = new Date(2026, 0, 10, 1).getTime()
    expect(dayLabel(new Date(2026, 0, 9, 23).getTime(), now)).toBe('Gestern')
    expect(dayLabel(now - 1000, now)).toBe('Heute')
  })
})
