import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Cover } from '@/components/Cover'
import { clock } from '@/lib/clock'
import { clockTime, date, wallClock } from '@/lib/format'
import { flight, type Slot } from '@/lib/flight'
import { SceneRenderer } from '@/lib/gl'
import { ticker } from '@/lib/ticker'
import type { LyricLine, Track, Word } from '@/lib/types'
import { PORTRAIT } from '@/looks'
import { CoverImage, CoverSlot } from '@/stage/CoverSlot'
import { useActiveLine, useLyrics } from '@/stage/lyrics'
import { WordLine } from '@/stage/WordLine'
import { useLibrary } from '@/state/library'
import { trackById, useSession } from '@/state/session'
import { useSettings } from '@/state/settings'
import type { CinemaId } from './modes'

/** Text einer Szene. Ohne Zeitmarken stehen Titel und Interpret an der Stelle des Textes. */
export interface Script { key: string; index: number; line: LyricLine; previous: string; next: string; timed: boolean; lines: LyricLine[] }

const still = (text: string): LyricLine => ({ startMs: 0, endMs: 0, text, words: [], translation: null, voice: 0 })

export function useScript(track: Track): Script {
  const state = useLyrics(track)
  const lyrics = state.status === 'ready' && state.lyrics.synced ? state.lyrics : null
  const index = useActiveLine(lyrics)
  return useMemo(() => {
    if (!lyrics) return { key: `t${track.id}`, index: -1, line: still(track.title), previous: '', next: track.artist, timed: false, lines: [] }
    const { lines } = lyrics
    if (index < 0) return { key: `i${track.id}`, index: -1, line: still(track.title), previous: track.artist, next: lines[0]?.text ?? '', timed: false, lines }
    return { key: `${track.id}:${index}`, index, line: lines[index]!, previous: lines[index - 1]?.text ?? '', next: lines[index + 1]?.text ?? '', timed: true, lines }
  }, [lyrics, index, track])
}

/** Schriftgrad in Entwurfspixeln, sinkt bei langen Zeilen, damit höchstens `rows` Zeilen entstehen. */
export function fit(text: string, width: number, base: number, rows: number, min = 22, ratio = 0.53): number {
  const longest = Math.max(...text.split(/\s+/).map((w) => w.length))
  const total = (width * rows * 0.86) / (text.length * ratio)
  return Math.max(min, Math.min(base, total, width / (longest * (ratio + 0.03))))
}

/** Bricht vorab auf zwei bis vier etwa gleich lange Zeilen um. Danach ändert sich der Umbruch nicht mehr. */
export function breakRows(words: Word[], max = 4): Word[][] {
  const len = (ws: Word[]) => ws.reduce((n, w) => n + w.text.length + 1, 0)
  const total = len(words)
  const n = Math.min(words.length, max, Math.max(2, Math.round(total / 11)))
  if (words.length <= 1) return [words]
  let best: { rows: Word[][]; worst: number } = { rows: [words], worst: Infinity }
  const walk = (from: number, left: number, rows: Word[][], worst: number) => {
    if (worst >= best.worst) return
    if (left === 1) {
      const last = words.slice(from)
      const w = Math.max(worst, len(last))
      if (w < best.worst) best = { rows: [...rows, last], worst: w }
      return
    }
    for (let i = from + 1; i <= words.length - left + 1; i++) walk(i, left - 1, [...rows, words.slice(from, i)], Math.max(worst, len(words.slice(from, i))))
  }
  walk(0, n, [], 0)
  return best.rows
}

export const u = (n: number) => `calc(${n} * var(--u))`

export function ActiveLine({ script, width, size, rows = 2, className, style, ratio, serif }: { script: Script; width: number; size: number; rows?: number; className?: string; style?: CSSProperties; ratio?: number; serif?: boolean }) {
  const fx = useSettings((s) => s.cinemaFx)
  return (
    <div className={`cine-line ${serif ? 'cine-serif' : ''} ${className ?? ''}`} key={script.key} style={{ fontSize: u(fit(script.line.text, width, size, rows, 22, ratio ?? (serif ? 0.5 : 0.53))), ...style }}>
      <WordLine line={script.line} active fx={script.timed ? fx : { ...fx, reveal: 'line', move: 'calm' }} />
    </div>
  )
}

export const Side = ({ text, className }: { text: string; className?: string }) => <p key={text} className={`cine-side ${className ?? ''}`}>{text}</p>

export function useWall() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>
    const plan = () => {
      id = setTimeout(() => {
        setNow(new Date())
        plan()
      }, 60_050 - (Date.now() % 60_000))
    }
    plan()
    return () => clearTimeout(id)
  }, [])
  return { time: wallClock(now), day: date(now.getTime(), { day: 'numeric', month: 'long' }) }
}

/** Uhr, bei der nur geänderte Ziffern wechseln. */
export function Digits({ value, className, style }: { value: string; className?: string; style?: CSSProperties }) {
  return (
    <time className={`cine-digits ${className ?? ''}`} style={style} aria-label={value}>
      {[...value].map((c, i) => <span key={`${i}${c}`} aria-hidden>{c}</span>)}
    </time>
  )
}

/**
 * Konturziffern. Variable Schriften bestehen aus überlappenden Teilformen, eine einfache Textkontur
 * zeigt deren Innenkanten. Die Maske behält nur die äußere Hälfte der Linie.
 */
export function OutlineDigits({ value, style, width = 3.4 }: { value: string; style?: CSSProperties; width?: number }) {
  const id = useId()
  const w = value.length * 62
  const text = { x: w / 2, y: 76, textAnchor: 'middle', fontSize: 100, letterSpacing: '-3' } as const
  return (
    <svg className="cine-outline" viewBox={`0 0 ${w} 88`} style={style} role="img" aria-label={value}>
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="-6" width={w} height="100">
        <text {...text} fill="#000" stroke="#fff" strokeWidth={width} strokeLinejoin="round" paintOrder="stroke">{value}</text>
      </mask>
      <rect x="0" y="-6" width={w} height="100" fill="#fff" fillOpacity=".88" mask={`url(#${id})`} />
    </svg>
  )
}

/** Deckungsgleiche gefüllte Fassung für die große Uhr. */
export function FilledDigits({ value }: { value: string }) {
  const w = value.length * 62
  return <svg viewBox={`0 0 ${w} 88`} aria-hidden><text x={w / 2} y={76} textAnchor="middle" fontSize={100} letterSpacing="-3" fill="currentColor">{value}</text></svg>
}

export function Name({ track, className }: { track: Track; className?: string }) {
  return <div key={track.id} className={`cine-name ${className ?? ''}`}><b>{track.title}</b><span>{track.artist}</span></div>
}

export function Corner({ track, mode, round, cover = true }: { track: Track; mode: CinemaId; round?: boolean; cover?: boolean }) {
  return (
    <div className="cine-corner">
      {cover && <CoverSlot name={`cinema:${mode}`} className="cine-thumb" style={round ? { borderRadius: '50%' } : undefined}><CoverImage track={track} size={192} /></CoverSlot>}
      <Name track={track} />
    </div>
  )
}

export interface Neighbor { id: number; offset: number; track: Track }

/** Umgebung des laufenden Eintrags in der Warteschlange. Schlüssel ist die Eintrags-ID. */
export function useNeighbors(before: number, after: number): Neighbor[] {
  const queue = useSession((s) => s.queue)
  const byId = useLibrary((s) => s.byId)
  return useMemo(() => {
    if (!queue.current) return []
    const past = before ? queue.past.slice(-before) : []
    const list = [...past.map((e, i) => ({ e, offset: i - past.length })), { e: queue.current, offset: 0 }, ...[...queue.manual, ...queue.upcoming].slice(0, after).map((e, i) => ({ e, offset: i + 1 }))]
    return list.flatMap(({ e, offset }) => {
      const track = e.trackId < 0 ? trackById(e.trackId) : byId.get(e.trackId)
      return track ? [{ id: e.id, offset, track }] : []
    })
  }, [queue, byId, before, after])
}

export function useQueueCovers(n: number, exclude?: string | null): Track[] {
  const near = useNeighbors(12, 40)
  const music = useLibrary((s) => s.music)
  return useMemo(() => {
    const seen = new Set<string>(exclude ? [exclude] : [])
    const out: Track[] = []
    for (const x of [...near.filter((x) => x.offset > 0), ...near.filter((x) => x.offset < 0)].map((x) => x.track).concat(music)) {
      if (!x.cover || seen.has(x.cover)) continue
      seen.add(x.cover)
      out.push(x)
      if (out.length === n) break
    }
    return out
  }, [near, music, n, exclude])
}

/** Karte einer Coverreihe. Die mittlere Karte ist zugleich der Landeplatz des Übergangs. */
export function RowCard({ item, slot, className, style, children }: { item: Neighbor; slot: Slot; className: string; style: CSSProperties; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const center = item.offset === 0
  useLayoutEffect(() => {
    const el = ref.current
    if (!center || !el) return
    flight.register(slot, el)
    return () => {
      flight.register(slot, null)
      el.style.visibility = 'visible'
    }
  }, [center, slot])
  return (
    <div ref={ref} data-slot={center ? slot : undefined} className={`cine-card ${className}`} data-offset={item.offset} style={style}>
      <Cover id={item.track.cover} name={item.track.album || item.track.title} size={768} eager className="!h-full !w-full !rounded-none" />
      {children}
    </div>
  )
}

export function PortraitScene({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const playing = useSession((s) => s.playing)
  const scene = useRef<SceneRenderer | null>(null)
  useEffect(() => {
    const s = new SceneRenderer(ref.current!, { reactive: true, fps: 60 })
    s.show('portrait', PORTRAIT)
    scene.current = s
    return () => {
      s.dispose()
      scene.current = null
    }
  }, [])
  useEffect(() => {
    const s = scene.current
    if (!s) return
    s.still = !playing
    if (playing) s.start()
    else {
      const id = setTimeout(() => s.pause(), 900)
      return () => clearTimeout(id)
    }
  }, [playing])
  return <canvas ref={ref} aria-hidden className={`cine-portrait ${className ?? ''}`} />
}

export function Remaining({ className }: { className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const paint = () => {
      const s = `-${clockTime(clock.duration - clock.now())}`
      if (ref.current && ref.current.textContent !== s) ref.current.textContent = s
    }
    paint()
    return ticker.add(paint, { fps: 5 })
  }, [])
  return <span ref={ref} className={`tnum ${className ?? ''}`} />
}

/** Schreibt den Fortschritt als Zahl von 0 bis 1 in eine Funktion, ohne React zu rendern. */
export function useProgress(fn: (p: number) => void, fps = 20) {
  const call = useRef(fn)
  useLayoutEffect(() => {
    call.current = fn
  })
  useEffect(() => {
    call.current(clock.progress())
    return ticker.add(() => call.current(clock.progress()), { fps })
  }, [fps])
}
