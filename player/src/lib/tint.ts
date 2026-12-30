import { useEffect, useState } from 'react'
import { api } from './api'

const cache = new Map<string, Promise<string | null>>()

/** Lichtton eines Covers für Kacheln. Jedes Cover wird nur einmal angefragt. */
export function useTint(cover: string | null): string | undefined {
  const [tint, setTint] = useState<string | null>(null)
  useEffect(() => {
    if (!cover) return setTint(null)
    let gone = false
    let p = cache.get(cover)
    if (!p) cache.set(cover, (p = (cover.startsWith('https://') ? api.spotifyCover(cover) : Promise.resolve(cover)).then((id) => (id ? api.palette(id) : null)).then((x) => x?.action ?? null, () => null)))
    void p.then((c) => !gone && setTint(c))
    return () => {
      gone = true
    }
  }, [cover])
  return tint ?? undefined
}
