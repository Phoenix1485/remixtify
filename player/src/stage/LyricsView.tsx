import { ArrowDownToLine, FileText, Timer } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { clock } from '@/lib/clock'
import { t } from '@/lib/i18n'
import { bezier, clamp, curve, isReduced, ms, time } from '@/lib/motion'
import { ticker } from '@/lib/ticker'
import type { Lyrics, Track } from '@/lib/types'
import { useDialog } from '@/state/actions'
import { player } from '@/state/session'
import { useSettings } from '@/state/settings'
import { gapBefore, useActiveLine, useLyrics } from './lyrics'
import { TapSync } from './TapSync'
import { WordLine } from './WordLine'

const HOLD = 5000

function Dots({ from, to }: { from: number; to: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => ticker.add(() => {
    const u = clamp((clock.now() - from) / (to - from))
    ;[...(ref.current?.children ?? [])].forEach((el, i) => ((el as HTMLElement).style.opacity = String(0.2 + 0.8 * clamp(u * 3 - i))))
  }, { fps: 20 }), [from, to])
  return <span ref={ref} className="lyric-dots" aria-hidden><i /><i /><i /></span>
}

export function LyricsView({ track, shown }: { track: Track; shown: boolean }) {
  const state = useLyrics(track)
  const [tapping, setTapping] = useState<number | null>(null)
  if (state.status === 'ready' && !state.lyrics.synced && shown && tapping === track.id) return <TapSync track={track} lines={state.lyrics.lines} close={() => setTapping(null)} />
  if (state.status === 'ready') return <Lines key={track.id} lyrics={state.lyrics} shown={shown} onSync={() => setTapping(track.id)} />
  if (state.status === 'loading') return <div className="grid h-full place-items-center"><div className="flex w-3/5 flex-col items-center gap-8">{[70, 90, 60].map((w) => <div key={w} className="skeleton h-8" style={{ width: `${w}%` }} />)}</div></div>
  return (
    <div className="grid h-full place-items-center p-8">
      <div className="max-w-sm text-center">
        <p className="h2">{state.status === 'none' ? t('Kein Text zu diesem Titel') : t('Der Text ließ sich nicht laden')}</p>
        <p className="mt-2 text-soft">{track.source === 'demo' ? t('Dieses Demostück ist instrumental.') : track.source === 'spotify' ? t('Er steht nicht in der Datenbank LRCLIB. Füge den Text ein, danach bringst du ihn mit der Leertaste zum Mitlaufen.') : t('Lege eine LRC-Datei mit gleichem Namen neben die Musikdatei oder füge eigenen Text ein.')}</p>
        <button type="button" className="btn press mt-5" onClick={() => useDialog.getState().open({ kind: 'lyrics', track })}><FileText size={16} aria-hidden /> {t('Text hinzufügen')}</button>
      </div>
    </div>
  )
}

function Lines({ lyrics, shown, onSync }: { lyrics: Lyrics; shown: boolean; onSync: () => void }) {
  const { lyricsFx, lyricsSize, lyricsTranslation } = useSettings()
  const active = useActiveLine(lyrics)
  const box = useRef<HTMLDivElement>(null)
  const refs = useRef<(HTMLElement | null)[]>([])
  const [free, setFree] = useState(false)
  const release = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const tween = useRef<(() => void) | null>(null)
  const { lines, synced } = lyrics
  const upcoming = active + 1
  const gap = synced ? gapBefore(lines, upcoming) : null
  const inGap = gap !== null && (active < 0 || clock.now() > gap.from - 200)

  const center = useCallback((index: number, jump = false) => {
    const b = box.current
    const el = refs.current[Math.max(0, index)]
    if (!b || !el) return
    tween.current?.()
    const from = b.scrollTop
    const to = el.offsetTop + el.offsetHeight / 2 - b.clientHeight / 2
    if (jump || isReduced()) {
      b.scrollTop = to
      return
    }
    const ease = bezier(curve.glide)
    const total = ms(time.line)
    let start = -1
    tween.current = ticker.add((now) => {
      if (start < 0) start = now
      const u = clamp((now - start) / total)
      b.scrollTop = from + (to - from) * ease(u)
      if (u >= 1) {
        tween.current?.()
        tween.current = null
      }
    })
  }, [])

  const wasShown = useRef(false)
  useEffect(() => {
    if (!shown || !synced || free) {
      wasShown.current = shown && !free
      return
    }
    center(active, !wasShown.current)
    wasShown.current = true
  }, [active, shown, synced, free, center])

  useEffect(() => {
    const b = box.current
    if (!b || !synced) return
    const o = new ResizeObserver(() => !free && center(active, true))
    o.observe(b)
    return () => o.disconnect()
  }, [active, synced, free, center])

  useEffect(() => () => {
    clearTimeout(release.current)
    tween.current?.()
  }, [])

  const manual = () => {
    if (!synced) return
    tween.current?.()
    tween.current = null
    setFree(true)
    clearTimeout(release.current)
    release.current = setTimeout(() => setFree(false), HOLD)
  }

  return (
    <div className="relative h-full">
      <div
        ref={box}
        className="lyrics"
        data-synced={synced}
        style={{ ['--size' as string]: lyricsSize }}
        onWheel={manual}
        onTouchMove={manual}
        onKeyDown={(e) => ['PageDown', 'PageUp', 'Home', 'End'].includes(e.key) && manual()}
        tabIndex={-1}
      >
        <div className="lyrics-pad" aria-hidden />
        {lines.map((line, i) => {
          const d = synced ? Math.min(5, Math.abs(i - Math.max(0, active))) : 0
          return (
            <div key={i} ref={(el) => void (refs.current[i] = el)}>
              {inGap && i === upcoming && <Dots {...gap} />}
              <button
                type="button"
                className="lyric"
                data-active={i === active}
                data-d={active < 0 && synced ? Math.min(5, i + 1) : d}
                aria-current={i === active ? 'true' : undefined}
                style={{ transitionDelay: undefined, ['--d' as string]: Math.min(4, d) }}
                disabled={!synced}
                tabIndex={synced ? 0 : -1}
                onClick={() => {
                  player.seek(line.startMs)
                  setFree(false)
                }}
              >
                <WordLine line={line} active={i === active} fx={lyricsFx} />
                {lyricsTranslation && line.translation && <span className="lyric-tr">{line.translation}</span>}
              </button>
            </div>
          )
        })}
        <div className="lyrics-pad" aria-hidden />
      </div>
      <button type="button" className="btn btn-small press lyric-back" data-show={free} inert={!free} onClick={() => { clearTimeout(release.current); setFree(false) }}>
        <ArrowDownToLine size={15} aria-hidden /> {t('Zur aktuellen Zeile')}
      </button>
      {!synced && <button type="button" className="btn btn-small press lyric-sync" onClick={onSync}><Timer size={15} aria-hidden /> {t('Zum Mitlaufen bringen')}</button>}
      <p className="lyric-source">{lyrics.source}{!synced && ` · ${t('ohne Zeitmarken')}`}</p>
    </div>
  )
}
