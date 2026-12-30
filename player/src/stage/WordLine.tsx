import { memo, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { clock } from '@/lib/clock'
import { ticker } from '@/lib/ticker'
import type { LyricLine, Word } from '@/lib/types'
import { useSettings, type LyricFx } from '@/state/settings'
import { fill, wordsOf } from './lyrics'

interface Props {
  line: LyricLine
  active: boolean
  fx: LyricFx
  className?: string
  style?: CSSProperties
  /** Testzeit für die Vorschau in den Einstellungen. */
  time?: () => number
  upper?: boolean
  /** Fester Umbruch: Wortindizes, nach denen eine neue Zeile beginnt. */
  rows?: Word[][]
}

/**
 * Zwei deckungsgleiche Textlagen je Wort. Unten die Grundfarbe, oben die helle Fassung mit Maske.
 * Pro Bild ändern sich nur Wörter der aktiven Zeile, und davon nur die mit neuem Füllstand.
 */
export const WordLine = memo(function WordLine({ line, active, fx, className, style, time, upper, rows }: Props) {
  const root = useRef<HTMLSpanElement>(null)
  const intensity = useSettings((s) => s.lyricsIntensity)

  useLayoutEffect(() => {
    const words = wordsOf(line)
    const els = [...(root.current?.querySelectorAll<HTMLElement>('.w') ?? [])]
    const last = new Float32Array(els.length).fill(-1)
    const paint = () => {
      const now = time ? time() : (clock.held ?? clock.now())
      els.forEach((el, i) => {
        const w = words[i]
        if (!w) return
        let p = active ? fill(w, now) : 0
        if (active && (fx.reveal === 'line' || !line.words.length)) p = now >= line.startMs ? 1 : 0
        else if (fx.reveal === 'jump') p = p > 0 ? 1 : 0
        if (p === last[i]) return
        last[i] = p
        const top = el.lastElementChild as HTMLElement
        el.dataset.s = p === 0 ? '0' : p < 1 ? '1' : '2'
        if (fx.reveal === 'mask') top.style.clipPath = `inset(-.3em calc(${(1 - p) * 100}% - ${p === 1 ? '.3em' : '0px'}) -.35em -.12em)`
        else if (fx.reveal === 'sheen') top.style.setProperty('--p', `${p * 130 - 15}%`)
      })
    }
    paint()
    if (!active) return
    return ticker.add(paint)
  }, [line, active, fx.reveal, time])

  const groups = rows ?? [wordsOf(line)]
  return (
    <span ref={root} className={`wl ${className ?? ''}`} data-reveal={fx.reveal} data-move={fx.move} data-ink={fx.ink} data-active={active} style={{ ['--power' as string]: intensity, ...style }}>
      <span className="sr">{line.text}</span>
      {groups.map((g, r) => (
        <span key={r} aria-hidden className={rows ? 'wl-row' : undefined} style={{ ['--row' as string]: r }}>
          {g.map((w, i) => {
            const text = upper ? w.text.toLocaleUpperCase('de') : w.text
            return (
              <span key={i}>
                <span className="w" data-s="0"><span className="wb">{text}</span><span className="wt">{text}</span></span>
                {i < g.length - 1 && ' '}
              </span>
            )
          })}
        </span>
      ))}
    </span>
  )
})
