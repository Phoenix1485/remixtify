import { useEffect } from 'react'
import { api, on } from './api'
import { external } from '@/state/session'
import { clock } from './clock'
import { ticker } from './ticker'

interface Levels { bands: Float32Array; bass: number; mid: number; high: number; beat: number }

const value: Levels = { bands: new Float32Array(48), bass: 0, mid: 0, high: 0, beat: 0 }
let users = 0
let off: (() => void) | null = null
let heard = -Infinity
let drift: (() => void) | null = null
let sent = false

/** Meldet nur dann Bedarf an, wenn eine sichtbare Ansicht das Spektrum zeigt. */
function refresh() {
  const want = users > 0 && !ticker.paused
  if (want === sent) return
  sent = want
  void api.wantLevels(want).catch(() => {})
  if (want && !off) {
    drift = ticker.add(sway, { fps: 30 })
    off = on('levels', (l) => {
      if (l.bass > 0) heard = performance.now()
      else if (external.current) return
      value.bands.set(l.bands)
      value.bass = l.bass
      value.mid = l.mid
      value.high = l.high
      value.beat = l.beat
    })
  } else if (!want) {
    off?.()
    off = null
    drift?.()
    drift = null
    decay()
  }
}

/**
 * Rückfall, wenn sich der Ton von Spotify nicht messen lässt, etwa weil er auf einem anderen Gerät läuft.
 * Dann bewegt eine ruhige Welle aus der Titelzeit die Szenen.
 */
function sway() {
  if (!external.current || performance.now() - heard < 1500) return
  if (!clock.playing) return decay()
  const s = clock.now() / 1000
  const wave = (speed: number, phase: number) => 0.5 + 0.5 * Math.sin(s * speed + phase)
  value.bass = 0.18 + 0.4 * wave(2.1, 0) * wave(0.37, 1)
  value.mid = 0.16 + 0.32 * wave(1.3, 2) * wave(0.51, 4)
  value.high = 0.1 + 0.28 * wave(2.9, 1) * wave(0.43, 3)
  for (let i = 0; i < value.bands.length; i++) value.bands[i] = (0.62 - i * 0.007) * (0.35 + 0.65 * wave(1.1 + (i % 7) * 0.23, i * 0.8) * wave(0.6, i * 0.21))
}

function decay() {
  value.bands.fill(0)
  value.bass = value.mid = value.high = value.beat = 0
}

ticker.onPause(refresh)

export const levels = {
  value,
  /** Ohne Signal läuft die Anzeige auf null aus. */
  quiet: decay,
}

export function useLevels(active = true) {
  useEffect(() => {
    if (!active) return
    users++
    refresh()
    return () => {
      users--
      refresh()
    }
  }, [active])
}
