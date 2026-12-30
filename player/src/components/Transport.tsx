import { clsx } from 'clsx'
import { FastForward, Repeat, Repeat1, Rewind, Shuffle, Volume1, Volume2, VolumeX } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { clock } from '@/lib/clock'
import { clockTime } from '@/lib/format'
import { t } from '@/lib/i18n'
import { clamp } from '@/lib/motion'
import { ticker } from '@/lib/ticker'
import type { Track } from '@/lib/types'
import { useLibrary } from '@/state/library'
import { player, useCurrentTrack, useSession } from '@/state/session'
import { HeartGlyph, NextGlyph, PauseGlyph, PlayGlyph, PreviousGlyph } from './glyphs'
import { Hint, IconButton, Slider } from './ui'

export function PlayButton({ size = 'm' }: { size?: 'm' | 'l' }) {
  const playing = useSession((s) => s.playing)
  const loading = useSession((s) => s.loading)
  const label = playing ? t('Pause') : t('Wiedergabe')
  return (
    <button type="button" className="play-main press" data-size={size} aria-label={label} title={label} aria-busy={loading} onClick={player.toggle}>
      {playing ? <PauseGlyph size={size === 'l' ? 24 : 19} /> : <PlayGlyph size={size === 'l' ? 24 : 19} />}
    </button>
  )
}

/** `lean` lässt nur Wiedergabe und Weiter stehen, für die schmale Leiste am Handy. */
export function TransportButtons({ size = 'm', lean }: { size?: 'm' | 'l'; lean?: boolean }) {
  const shuffle = useSession((s) => s.shuffle)
  const repeat = useSession((s) => s.repeat)
  const speech = useCurrentTrack()?.kind
  const spoken = speech === 'episode' || speech === 'chapter'
  if (lean) return <div className="flex items-center gap-1"><PlayButton size={size} /><IconButton label={t('Weiter')} onClick={player.next}><NextGlyph size={22} /></IconButton></div>
  const names = { off: t('Wiederholung aus'), all: t('Liste wiederholen'), one: t('Titel wiederholen') }
  return (
    <div className="flex items-center justify-center gap-1.5">
      {spoken ? (
        <IconButton label={t('15 Sekunden zurück')} onClick={() => player.nudge(-15000)}><Rewind size={18} strokeWidth={1.7} /></IconButton>
      ) : (
        <IconButton label={t('Zufallswiedergabe')} aria-pressed={shuffle} onClick={player.shuffle}><Shuffle size={18} strokeWidth={1.7} /></IconButton>
      )}
      <IconButton label={t('Zurück')} onClick={player.previous}><PreviousGlyph size={size === 'l' ? 25 : 21} /></IconButton>
      <PlayButton size={size} />
      <IconButton label={t('Weiter')} onClick={player.next}><NextGlyph size={size === 'l' ? 25 : 21} /></IconButton>
      {spoken ? (
        <IconButton label={t('30 Sekunden vor')} onClick={() => player.nudge(30000)}><FastForward size={18} strokeWidth={1.7} /></IconButton>
      ) : (
        <IconButton label={names[repeat]} aria-pressed={repeat !== 'off'} onClick={player.repeat}>
          {repeat === 'one' ? <Repeat1 size={18} strokeWidth={1.7} /> : <Repeat size={18} strokeWidth={1.7} />}
        </IconButton>
      )}
    </div>
  )
}

/**
 * Zeitspur. Die Position schreibt direkt ins DOM, React rendert dabei nicht.
 * Der Sprung passiert erst beim Loslassen, Escape verwirft ihn.
 */
export interface SeekSource { clock: typeof clock; durationMs: number; seek: (ms: number) => void; nudge: (delta: number) => void }

export function SeekBar({ times = true, className, source }: { times?: boolean; className?: string; source?: SeekSource }) {
  const local = useSession((s) => s.durationMs)
  const loaded = useSession((s) => s.trackId !== null)
  const duration = source?.durationMs ?? local
  const has = source ? true : loaded
  const time = source?.clock ?? clock
  const { seek, nudge } = source ?? player
  const bar = useRef<HTMLDivElement>(null)
  const fill = useRef<HTMLDivElement>(null)
  const lane = useRef<HTMLDivElement>(null)
  const now = useRef<HTMLSpanElement>(null)
  const drag = useRef<number | null>(null)
  const [dragging, setDragging] = useState(false)
  const [tip, setTip] = useState<{ x: number; ms: number } | null>(null)

  const paint = useCallback(() => {
    const ms = drag.current ?? time.now()
    const u = duration > 0 ? clamp(ms / duration) : 0
    if (fill.current) fill.current.style.transform = `scaleX(${u})`
    if (lane.current) lane.current.style.transform = `translateX(${u * 100}%)`
    const label = clockTime(ms)
    if (now.current && now.current.textContent !== label) {
      now.current.textContent = label
      bar.current?.setAttribute('aria-valuenow', String(Math.round(ms / 1000)))
      bar.current?.setAttribute('aria-valuetext', label)
    }
  }, [duration, time])

  useEffect(() => {
    paint()
    // Ein Pixel der Spur entspricht mehreren Millisekunden, 20 Bilder pro Sekunde reichen dafür.
    return ticker.add(paint, { fps: dragging ? 0 : 20 })
  }, [paint, dragging])

  const at = (e: PointerEvent) => {
    const r = bar.current!.getBoundingClientRect()
    const u = clamp((e.clientX - r.left) / r.width)
    return { x: u * r.width, ms: u * duration }
  }
  const end = (commit: boolean) => {
    const v = drag.current
    drag.current = null
    time.hold(null)
    setDragging(false)
    setTip(null)
    if (commit && v !== null) seek(v)
    paint()
  }
  const keys = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -5000, ArrowRight: 5000, PageDown: -30000, PageUp: 30000 }[e.key]
    if (e.key === 'Escape' && drag.current !== null) {
      e.stopPropagation()
      end(false)
    } else if (step) {
      e.preventDefault()
      e.stopPropagation()
      nudge(step)
    } else if (e.key === 'Home') seek(0)
  }
  useEffect(() => {
    if (!dragging) return
    const cancel = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      drag.current = null
      time.hold(null)
      setDragging(false)
      setTip(null)
    }
    window.addEventListener('keydown', cancel, true)
    return () => window.removeEventListener('keydown', cancel, true)
  }, [dragging, time])

  return (
    <div className={clsx('flex w-full items-center gap-2.5 text-[0.75rem] text-soft tnum', className)}>
      {times && <span ref={now} className="w-10 text-right">0:00</span>}
      <div
        ref={bar}
        className="seek"
        data-drag={dragging}
        role="slider"
        tabIndex={has ? 0 : -1}
        aria-label={t('Position im Titel')}
        aria-valuemin={0}
        aria-valuemax={Math.round(duration / 1000)}
        aria-valuenow={0}
        aria-disabled={!has}
        onKeyDown={keys}
        onPointerDown={(e) => {
          if (!has || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          const p = at(e)
          drag.current = p.ms
          time.hold(p.ms)
          setTip(p)
          setDragging(true)
          paint()
        }}
        onPointerMove={(e) => {
          if (!has) return
          const p = at(e)
          if (drag.current !== null) {
            drag.current = p.ms
            time.hold(p.ms)
            paint()
          }
          setTip(p)
        }}
        onPointerUp={() => drag.current !== null && end(true)}
        onPointerCancel={() => end(false)}
        onPointerLeave={() => drag.current === null && setTip(null)}
      >
        <div className="seek-track"><div ref={fill} className="seek-fill" /></div>
        <div ref={lane} className="seek-knob-lane"><div className="seek-knob" style={{ opacity: has ? 1 : 0 }} /></div>
        {tip && <span className="seek-tip" style={{ left: tip.x }}>{clockTime(tip.ms)}</span>}
      </div>
      {times && <span className="w-10">{clockTime(duration)}</span>}
    </div>
  )
}

export function Volume({ className }: { className?: string }) {
  const volume = useSession((s) => s.volume)
  const muted = useSession((s) => s.muted)
  const shown = muted ? 0 : volume
  const Icon = shown === 0 ? VolumeX : shown < 0.5 ? Volume1 : Volume2
  return (
    <div
      className={clsx('flex items-center gap-1', className)}
      onWheel={(e) => player.volume(clamp(volume - Math.sign(e.deltaY) * 0.04))}
    >
      <IconButton label={muted ? t('Ton einschalten') : t('Stummschalten')} keys="M" onClick={player.mute}><Icon size={19} strokeWidth={1.7} /></IconButton>
      <Slider className="min-w-[64px]" label={t('Lautstärke')} value={shown} min={0} max={1} step={0.01} text={`${Math.round(shown * 100)} %`} onChange={(v) => player.volume(v)} />
    </div>
  )
}

/** `plain` verzichtet auf den Tooltip, damit lange Listen beim Scrollen leicht bleiben. */
export function Heart({ track, size = 18, className, plain }: { track: Track; size?: number; className?: string; plain?: boolean }) {
  const toggle = useLibrary((s) => s.toggleLike)
  const ref = useRef<HTMLSpanElement>(null)
  const liked = !!track.likedAt
  const label = liked ? t('Aus Lieblingssongs entfernen') : t('Zu Lieblingssongs')
  const button = (
    <button
      type="button"
      aria-label={label}
      aria-pressed={liked}
      className={clsx('icon-btn press after:hidden', className)}
      style={{ color: liked ? 'var(--heart)' : undefined }}
      onClick={(e) => {
        e.stopPropagation()
        void toggle(track.id)
        if (document.documentElement.dataset.motion !== 'reduced') {
          ref.current?.animate(
            [{ transform: 'scale(1)' }, { transform: 'scale(.84)', offset: 0.24 }, { transform: 'scale(1.16)', offset: 0.6 }, { transform: 'scale(1)' }],
            { duration: 260, easing: 'ease-out' },
          )
        }
      }}
    >
      <span ref={ref} className="grid"><HeartGlyph size={size} filled={liked} /></span>
    </button>
  )
  return plain ? button : <Hint label={label}>{button}</Hint>
}

export function Levels({ playing }: { playing: boolean }) {
  return <span className="levels" data-paused={!playing} role="img" aria-label={playing ? t('Läuft gerade') : t('Angehalten')}><i /><i /><i /></span>
}
