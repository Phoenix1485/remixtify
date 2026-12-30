import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { api, on } from '@/lib/api'
import { clock } from '@/lib/clock'
import { clamp } from '@/lib/motion'
import { ticker } from '@/lib/ticker'
import { artistsOf } from '@/state/spotify'
import { useSettings } from '@/state/settings'
import type { LyricLine, Lyrics, Track, Word } from '@/lib/types'

export const fill = (w: Pick<Word, 'startMs' | 'endMs'>, ms: number) => clamp((ms - w.startMs) / Math.max(1, w.endMs - w.startMs))

/** Letzte Zeile, die schon begonnen hat. -1 vor der ersten Zeile. */
export function activeLine(lines: LyricLine[], ms: number): number {
  let lo = 0
  let hi = lines.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (lines[mid]!.startMs <= ms) lo = mid + 1
    else hi = mid
  }
  return lo - 1
}

/** Wörter einer Zeile. Ohne Wortzeiten zählt die ganze Zeile als ein Abschnitt. */
export function wordsOf(line: LyricLine): Word[] {
  return line.words.length ? line.words : line.text.split(/\s+/).map((text) => ({ text, startMs: line.startMs, endMs: line.startMs }))
}

export type LyricState = { status: 'loading' } | { status: 'none' } | { status: 'error' } | { status: 'ready'; lyrics: Lyrics }

const cache = new Map<number, Promise<Lyrics | null>>()
on('lyrics', ({ id }) => {
  cache.delete(id)
  window.dispatchEvent(new CustomEvent('lyrics-changed', { detail: id }))
})

/** Eigener Text zuerst. Fehlt er, fragt das Backend die freie Datenbank LRCLIB. */
async function load(track: Track): Promise<Lyrics | null> {
  const online = useSettings.getState().onlineLyrics
  const own = track.id < 0 ? null : await api.lyrics(track.id)
  if (own || track.kind !== 'music' || (track.source !== 'spotify' && (track.source !== 'local' || !online))) return own
  return api.findLyrics({ uri: track.uri, artists: artistsOf(track), title: track.title, album: track.album, seconds: track.durationMs / 1000, online })
}

function request(track: Track) {
  let p = cache.get(track.id)
  if (!p) {
    cache.set(track.id, (p = load(track)))
    if (cache.size > 30) cache.delete(cache.keys().next().value!)
    // Ein Netzfehler darf den Titel nicht für die ganze Sitzung ohne Text lassen.
    p.catch(() => cache.delete(track.id))
  }
  return p
}

/** Holt den Text schon beim Titelstart, damit er beim Öffnen da ist. */
export function warmLyrics(track: Track | undefined) {
  if (track?.kind === 'music') request(track).catch(() => {})
}

export function useLyrics(track: Track | undefined): LyricState {
  const id = track?.id
  const [state, setState] = useState<{ id: number | undefined; value: LyricState }>({ id: undefined, value: { status: 'loading' } })
  useEffect(() => {
    if (id === undefined || !track) return
    let gone = false
    const fetch = () => {
      request(track).then(
        (l) => !gone && setState({ id, value: l ? { status: 'ready', lyrics: l } : { status: 'none' } }),
        () => !gone && setState({ id, value: { status: 'error' } }),
      )
    }
    fetch()
    const changed = (e: Event) => (e as CustomEvent<number>).detail === id && fetch()
    window.addEventListener('lyrics-changed', changed)
    return () => {
      gone = true
      window.removeEventListener('lyrics-changed', changed)
    }
    // Der Titel gehört fest zur Nummer, nur sein Cover kommt später dazu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  return state.id === id ? state.value : { status: 'loading' }
}

/** Index der aktiven Zeile. Rendert nur bei einem Zeilenwechsel neu. */
export function useActiveLine(lyrics: Lyrics | null): number {
  const lines = lyrics?.synced ? lyrics.lines : null
  const store = useMemo(() => {
    // Ein Sprung an den Zeilenanfang darf nicht an der Rundung der Position scheitern.
    const get = () => (lines ? activeLine(lines, (clock.held ?? clock.now()) + 8) : -1)
    return {
      get,
      sub: (cb: () => void) => {
        let last = get()
        return ticker.add(() => {
          const n = get()
          if (n !== last) {
            last = n
            cb()
          }
        }, { fps: 60 })
      },
    }
  }, [lines])
  return useSyncExternalStore(store.sub, store.get)
}

/** Pause vor der nächsten Zeile, ab vier Sekunden erscheinen die drei Punkte. */
export function gapBefore(lines: LyricLine[], next: number): { from: number; to: number } | null {
  const line = lines[next]
  if (!line) return null
  const from = next > 0 ? lines[next - 1]!.endMs : 0
  return line.startMs - from > 4000 ? { from, to: line.startMs } : null
}
