import { Play } from 'lucide-react'
import { useContext, useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import { PauseGlyph, PlayGlyph } from '@/components/glyphs'
import { IconButton } from '@/components/ui'
import { t } from '@/lib/i18n'
import { PageScroll } from '@/shell/page-scroll'
import { player, useSession } from '@/state/session'

export function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <h2 className="h2">{title}</h2>
      <p className="text-soft">{text}</p>
      {children && <div className="mt-3 flex flex-wrap gap-2.5">{children}</div>}
    </div>
  )
}

export const useRunning = (kind: string, id: string) => {
  const ctx = useSession((s) => s.context)
  const playing = useSession((s) => s.playing)
  const here = ctx?.kind === kind && ctx.id === id
  return { here, playing: here && playing }
}

/** Kachel mit getrennter Play-Taste. Die Taste startet direkt und öffnet das Objekt nicht. */
export function Card({ title, sub, badge, art, onOpen, onPlay, onMenu, running }: { title: string; sub: string; badge?: string; art: ReactNode; onOpen: () => void; onPlay?: () => void; onMenu?: (e: MouseEvent) => void; running?: boolean }) {
  return (
    <div className="card" onContextMenu={onMenu}>
      {art}
      <button type="button" className="stretch mt-2.5 block w-full text-left" onClick={onOpen}>
        <span className="clip block font-semibold" style={{ color: running ? 'var(--action)' : undefined }}>{title}</span>
        <span className="sub flex min-w-0 items-center gap-1.5">{badge && <span className="tag">{badge}</span>}<span className="clip">{sub}</span></span>
      </button>
      {onPlay && (
        <button type="button" className="play-main press tile-play !h-11 !w-11" aria-label={t('{x} spielen', { x: title })} onClick={running ? player.toggle : onPlay}>
          {running ? <PauseGlyph size={21} /> : <PlayGlyph size={21} />}
        </button>
      )}
    </div>
  )
}

export function Head({ art, kind, title, meta, text, children }: { art: ReactNode; kind: string; title: string; meta: ReactNode; text?: string; children?: ReactNode }) {
  return (
    <>
      <header className="head">
        {art}
        <div className="min-w-0 flex-1 pb-1">
          <p className="mb-2 text-[0.8125rem] font-semibold text-soft">{kind}</p>
          <h1>{title}</h1>
          {text && <p className="mt-3 max-w-[64ch] text-soft">{text}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-x-2 text-soft">{meta}</div>
        </div>
      </header>
      {children && <div className="mb-5 flex flex-wrap items-center gap-2.5">{children}</div>}
    </>
  )
}

export function PlayAll({ kind, id, onPlay, disabled, label }: { kind: string; id: string; onPlay: () => void; disabled?: boolean; label?: string }) {
  const { here, playing } = useRunning(kind, id)
  return (
    <button type="button" className="btn btn-primary press" disabled={disabled} onClick={here ? player.toggle : onPlay}>
      {playing ? <PauseGlyph size={18} /> : <PlayGlyph size={18} />} {playing ? t('Pause') : (label ?? t('Wiedergeben'))}
    </button>
  )
}

/** Kompakte Kopfzeile, die ab 140 px Scrollweg erscheint. */
export function CompactHead({ art, title, onPlay, playing }: { art: ReactNode; title: string; onPlay: () => void; playing: boolean }) {
  const scroller = useContext(PageScroll)
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!scroller) return
    const f = () => setShow(scroller.scrollTop > 140)
    f()
    scroller.addEventListener('scroll', f, { passive: true })
    return () => scroller.removeEventListener('scroll', f)
  }, [scroller])
  return (
    <div className="compact" data-show={show} aria-hidden={!show}>
      <div inert={!show}>
        <span className="h-9 w-9">{art}</span>
        <span className="clip flex-1 font-semibold">{title}</span>
        <IconButton label={playing ? t('Pause') : t('Wiedergeben')} className="!bg-white !text-[#17142b]" onClick={onPlay}>{playing ? <PauseGlyph size={18} /> : <Play size={16} fill="currentColor" aria-hidden />}</IconButton>
      </div>
    </div>
  )
}

export const Section = ({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) => (
  <section className="mt-7">
    <div className="mb-2.5 flex items-center justify-between gap-3"><h2 className="h2">{title}</h2>{action}</div>
    {children}
  </section>
)

export const More = ({ label, onClick }: { label: string; onClick: () => void }) => <button type="button" className="press rounded-full px-3 py-1.5 text-[0.8125rem] font-semibold text-soft hover:text-ink" onClick={onClick}>{label}</button>
