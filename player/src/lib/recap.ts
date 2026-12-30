import type { Play, Track } from './types'
import { primaryArtist } from '@/state/library'

export interface Recap {
  from: number
  to: number
  minutes: number
  seconds: number
  plays: number
  days: number
  artists: { name: string; ms: number; cover: string | null }[]
  tracks: { track: Track; count: number; ms: number }[]
  peakHour: number
}

/** Auswertung ausschließlich aus dem lokalen Verlauf. Ohne Daten gibt es `null`, nie Beispielzahlen. */
export function buildRecap(plays: Play[], byId: Map<number, Track>): Recap | null {
  const usable = plays.flatMap((p) => {
    const track = byId.get(p.trackId)
    return track && track.kind === 'music' ? [{ p, track }] : []
  })
  if (!usable.length) return null
  const artists = new Map<string, { name: string; ms: number; cover: string | null }>()
  const tracks = new Map<number, { track: Track; count: number; ms: number }>()
  const days = new Set<string>()
  const hours = new Array<number>(24).fill(0)
  let ms = 0
  for (const { p, track } of usable) {
    ms += p.ms
    const d = new Date(p.startedAt)
    days.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`)
    hours[d.getHours()]! += p.ms
    const name = primaryArtist(track.artist)
    const a = artists.get(name) ?? { name, ms: 0, cover: track.cover }
    a.ms += p.ms
    a.cover ??= track.cover
    artists.set(name, a)
    const x = tracks.get(track.id) ?? { track, count: 0, ms: 0 }
    x.count++
    x.ms += p.ms
    tracks.set(track.id, x)
  }
  return {
    from: Math.min(...usable.map((x) => x.p.startedAt)),
    to: Math.max(...usable.map((x) => x.p.startedAt)),
    minutes: Math.round(ms / 60000),
    seconds: Math.round(ms / 1000),
    plays: usable.length,
    days: days.size,
    artists: [...artists.values()].sort((a, b) => b.ms - a.ms).slice(0, 5),
    tracks: [...tracks.values()].sort((a, b) => b.ms - a.ms || b.count - a.count).slice(0, 5),
    peakHour: hours.indexOf(Math.max(...hours)),
  }
}
