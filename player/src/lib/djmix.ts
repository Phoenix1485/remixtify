import { reliable } from './mix'
import { keyDistance } from './smart'
import type { Track } from './types'

/** Wie sehr ein Wechsel auffällt. Tempo wiegt am meisten, danach die Tonart. */
export function clash(a: Track, b: Track): number {
  const [x, y] = [reliable(a), reliable(b)]
  if (!x || !y) return 20
  const ratio = [x / y, (2 * x) / y, x / (2 * y)].sort((p, q) => Math.abs(Math.log2(p)) - Math.abs(Math.log2(q)))[0]!
  const step = Math.abs(Math.log2(ratio))
  const key = keyDistance(a.key, b.key)
  return step * 24 + (Math.abs(ratio - 1) > 0.08 ? 6 : 0) + (key === null ? 1.5 : key === 0 ? 0 : key === 1 ? 0.3 : 1 + Math.min(key, 6) * 0.5)
    // Ein Mix steigt eher, als dass er abfällt.
    + (y < x ? (x - y) * 0.05 : 0) + (a.artist === b.artist ? 0.4 : 0)
}

const total = (list: Track[]) => list.reduce((n, x, i) => (i ? n + clash(list[i - 1]!, x) : 0), 0)

/** Verbessert die Reihenfolge, bis kein Umhängen eines Titels mehr hilft. Der erste bleibt der ruhigste. */
function polish(list: Track[]): Track[] {
  let best = list
  let cost = total(best)
  for (let round = 0; round < 12; round++) {
    let better = false
    for (let i = 1; i < best.length; i++) {
      for (let j = 1; j < best.length; j++) {
        if (i === j) continue
        const next = [...best]
        next.splice(j, 0, next.splice(i, 1)[0]!)
        const c = total(next)
        if (c < cost - 1e-9) {
          best = next
          cost = c
          better = true
        }
      }
    }
    if (!better) break
  }
  return best
}

/** Reihenfolge nach Tempo und Tonart, beginnend beim ruhigsten Titel. Ohne erkanntes Tempo stehen Titel am Ende. */
export function djOrder(tracks: Track[]): { order: Track[]; loose: number } {
  const unique = [...new Map(tracks.filter((x) => x.kind === 'music' && !x.missing && x.source !== 'spotify').map((x) => [x.id, x])).values()]
  const rest = unique.filter(reliable).sort((a, b) => a.bpm! - b.bpm!)
  const loose = unique.filter((x) => !reliable(x))
  const order = rest.splice(0, 1)
  while (rest.length) {
    const last = order.at(-1)!
    let at = 0
    for (let i = 1; i < rest.length; i++) if (clash(last, rest[i]!) < clash(last, rest[at]!)) at = i
    order.push(rest.splice(at, 1)[0]!)
  }
  // Ab dieser Länge kostet das Verfeinern spürbar Zeit und bringt wenig.
  return { order: [...(order.length <= 60 ? polish(order) : order), ...loose], loose: loose.length }
}
