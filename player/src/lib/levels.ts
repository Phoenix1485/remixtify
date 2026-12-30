import { useEffect } from 'react'
import { api, on } from './api'
import { ticker } from './ticker'

interface Levels { bands: Float32Array; bass: number; mid: number; high: number }

const value: Levels = { bands: new Float32Array(48), bass: 0, mid: 0, high: 0 }
let users = 0
let off: (() => void) | null = null
let sent = false

/** Meldet nur dann Bedarf an, wenn eine sichtbare Ansicht das Spektrum zeigt. */
function refresh() {
  const want = users > 0 && !ticker.paused
  if (want === sent) return
  sent = want
  void api.wantLevels(want).catch(() => {})
  if (want && !off) {
    off = on('levels', (l) => {
      value.bands.set(l.bands)
      value.bass = l.bass
      value.mid = l.mid
      value.high = l.high
    })
  } else if (!want) {
    off?.()
    off = null
    decay()
  }
}

function decay() {
  value.bands.fill(0)
  value.bass = value.mid = value.high = 0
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
