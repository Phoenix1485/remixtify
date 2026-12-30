import { save } from '@tauri-apps/plugin-dialog'
import { ImageDown, X } from 'lucide-react'
import { Dialog as D } from 'radix-ui'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Cover } from '@/components/Cover'
import { Mark } from '@/components/glyphs'
import { IconButton, Menu, Segment } from '@/components/ui'
import { api, message } from '@/lib/api'
import { count, date, number } from '@/lib/format'
import { SceneRenderer } from '@/lib/gl'
import { t } from '@/lib/i18n'
import { isReduced } from '@/lib/motion'
import { buildRecap, type Recap as Data } from '@/lib/recap'
import { drawRecap, toBlob } from '@/lib/share'
import { ticker } from '@/lib/ticker'
import { lookById } from '@/looks'
import { since, usePlays } from '@/state/plays'
import { player } from '@/state/session'
import { useSettings } from '@/state/settings'
import { toast } from '@/state/toast'
import { useUi } from '@/state/ui'

const PAGES = 5
const STAY = 6000

export function Recap() {
  const open = useUi((s) => s.overlay === 'recap')
  return (
    <D.Root open={open} onOpenChange={(o) => !o && useUi.getState().setOverlay(null)}>
      <D.Portal><D.Content className="recap" aria-describedby={undefined} onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus() }}><D.Title className="sr">{t('Rückblick')}</D.Title><Pages /></D.Content></D.Portal>
    </D.Root>
  )
}

function Sky() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const s = new SceneRenderer(ref.current!, { scale: 0.6, fps: 30 })
    const l = lookById('galaxy')
    s.show(l.id, l.glsl)
    s.start()
    return () => s.dispose()
  }, [])
  return <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden />
}

function Pages() {
  const [span, setSpan] = useState<'year' | 'month'>('year')
  const from = span === 'year' ? new Date(new Date().getFullYear(), 0, 1).getTime() : since(30)
  const { list: plays } = usePlays(from)
  const [page, setPage] = useState(0)
  const bars = useRef<(HTMLElement | null)[]>([])
  const elapsed = useRef(0)
  const held = useRef(false)
  const close = () => useUi.getState().setOverlay(null)
  const data = useMemo(() => (plays ? buildRecap(plays.map((x) => x.play), new Map(plays.map((x) => [x.track.id, x.track]))) : null), [plays])

  const turn = useCallback((to: number) => {
    elapsed.current = 0
    setPage(Math.max(0, Math.min(PAGES - 1, to)))
  }, [])

  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('[role="radio"]')) return
      if (e.key === 'ArrowRight') turn(page + 1)
      if (e.key === 'ArrowLeft') turn(page - 1)
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [page, turn])

  useEffect(() => {
    if (!data) return
    const paint = (_: number, dt: number) => {
      const el = document.activeElement
      // Der Dialog selbst zählt nicht, nur ein Bedienelement darin hält die Seite an.
      const focused = el?.matches(':focus-visible') && !!el.parentElement?.closest('.recap')
      if (!held.current && !focused && !isReduced()) elapsed.current += dt
      const u = Math.min(1, elapsed.current / STAY)
      bars.current.forEach((b, i) => {
        if (b) b.style.transform = `scaleX(${i < page ? 1 : i > page ? 0 : isReduced() ? 1 : u})`
      })
      if (u >= 1 && page < PAGES - 1) turn(page + 1)
    }
    return ticker.add(paint)
  }, [data, page, turn])

  return (
    <div
      className="contents"
      onPointerDown={() => (held.current = true)}
      onPointerUp={() => (held.current = false)}
      onPointerLeave={() => (held.current = false)}
    >
      <Sky />
      {data && (
        <div className="absolute top-11 left-1/2 flex w-[min(400px,60vw)] -translate-x-1/2 gap-1.5">
          {Array.from({ length: PAGES }, (_, i) => <button key={i} type="button" className="relative h-5 flex-1" aria-label={t('Seite {n}', { n: i + 1 })} aria-current={i === page} onClick={() => turn(i)}><span className="absolute inset-x-0 top-2 h-1 overflow-hidden rounded bg-white/25"><i ref={(el) => void (bars.current[i] = el)} className="block h-full origin-left bg-white" style={{ transform: 'scaleX(0)' }} /></span></button>)}
        </div>
      )}
      <div className="absolute top-8 right-8 z-10"><IconButton label={t('Schließen')} keys="Esc" side="bottom" className="bg-black/30" onClick={close}><X size={18} /></IconButton></div>
      <div className="relative flex flex-col items-center gap-6">
        <div className="recap-panel" key={`${span}${page}`}>
          {plays === null ? <div className="skeleton m-auto h-40 w-3/4" /> : data ? <Page data={data} page={page} span={span} /> : (
            <div className="m-auto max-w-md text-center">
              <h2 className="h1">{t('Noch keine eigenen Daten')}</h2>
              <p className="mt-3 text-soft">{t('Der Rückblick entsteht aus deinem Verlauf auf diesem Gerät. Ab der ersten Wiedergabe von mindestens fünf Sekunden zählt sie mit.')}</p>
              <button type="button" className="btn btn-primary press mt-6" onClick={() => { close(); player.surprise() }}>{t('Etwas abspielen')}</button>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {data && page === PAGES - 1 && <><button type="button" className="btn btn-primary press" onClick={() => { player.play({ kind: 'recap', id: span, title: t('Rückblick') }, data.tracks.map((x) => x.track), 0); close() }}>{t('Diese Titel spielen')}</button><Share data={data} span={span} /><button type="button" className="btn press" onClick={() => turn(0)}>{t('Noch einmal')}</button></>}
          <Segment label={t('Zeitraum')} value={span} onChange={(v) => { setSpan(v); turn(0) }} options={[{ value: 'year', label: String(new Date().getFullYear()) }, { value: 'month', label: t('30 Tage') }]} />
        </div>
      </div>
    </div>
  )
}

/** Der Rückblick als Bild, für Chats und Storys. Es entsteht auf dem Gerät und geht nur dorthin, wo der Nutzer es ablegt. */
function Share({ data, span }: { data: Data; span: 'year' | 'month' }) {
  const name = useSettings((s) => s.name)
  const title = span === 'year' ? String(new Date(data.to).getFullYear()) : t('30 Tage')
  const oops = (e: unknown) => void toast({ text: message(e), tone: 'error' })
  const store = async () => {
    const path = await save({ defaultPath: `${t('Rückblick')} ${title}.png`, filters: [{ name: 'PNG', extensions: ['png'] }] })
    if (!path) return
    const c = await drawRecap(data, title, name)
    await api.writeImage(path, c.toDataURL('image/png').split(',')[1]!)
    toast({ text: t('Bild gespeichert') })
  }
  const copy = async () => {
    // Das Bild entsteht erst, die Zwischenablage braucht die Zusage aber schon im Klick.
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': drawRecap(data, title, name).then(toBlob) })])
    toast({ text: t('Bild kopiert') })
  }
  return <Menu side="top" align="center" trigger={<button type="button" className="btn press"><ImageDown size={17} aria-hidden /> {t('Als Bild teilen')}</button>} items={[{ label: t('Bild kopieren'), run: () => void copy().catch(oops) }, { label: t('Bild speichern'), run: () => void store().catch(oops) }]} />
}

function ArtistRows({ data, size }: { data: Data; size: string }) {
  return data.artists.map((a, i) => <div key={a.name} className="rise flex items-center gap-4 py-2" style={{ ['--i' as string]: i }}><span className="w-5 text-right font-bold text-action tnum">{i + 1}</span><Cover id={a.cover} name={a.name} round className={size} /><span className="clip text-[1.0625rem] font-semibold">{a.name}</span></div>)
}
function TrackRows({ data, size }: { data: Data; size: string }) {
  return data.tracks.map((x, i) => <div key={x.track.id} className="rise flex items-center gap-4 py-2" style={{ ['--i' as string]: i }}><span className="w-5 text-right font-bold text-action tnum">{i + 1}</span><Cover id={x.track.cover} name={x.track.title} className={size} /><span className="min-w-0"><span className="clip block text-[1.0625rem] font-semibold">{x.track.title}</span><span className="sub clip block">{x.track.artist}</span></span></div>)
}

function Page({ data, page, span }: { data: Data; page: number; span: 'year' | 'month' }) {
  const name = useSettings((s) => s.name)
  const top = data.artists[0]
  if (page === 0) {
    return (
      <div className="m-auto text-center">
        <span className="rise inline-block"><Mark size={72} /></span>
        <h2 className="rise mt-5 text-[clamp(2.5rem,7vw,4.5rem)] leading-none font-extrabold tracking-[-0.05em]" style={{ ['--i' as string]: 1 }}>{span === 'year' ? new Date(data.to).getFullYear() : t('30 Tage')}</h2>
        <p className="rise mt-5 text-soft" style={{ ['--i' as string]: 3 }}>{t('Deine Daten reichen vom {a} bis zum {b}.', { a: date(data.from), b: date(data.to) })}</p>
      </div>
    )
  }
  if (page === 1) {
    return (
      <div className="m-auto text-center">
        <p className="rise text-soft">{t('So lange lief Musik')}</p>
        <p className="rise mt-2 text-[clamp(3.5rem,12vw,8rem)] leading-none font-extrabold tracking-[-0.06em] tnum" style={{ ['--i' as string]: 1 }}>{number(data.minutes || data.seconds)}</p>
        <p className="rise mt-2 text-[1.25rem] font-semibold" style={{ ['--i' as string]: 2 }}>{data.minutes ? count(data.minutes, 'Minute', 'Minuten').split(' ')[1] : t('Sekunden')}</p>
        <p className="rise mt-6 text-soft" style={{ ['--i' as string]: 4 }}>{t('Verteilt auf {a} und {b}. Am meisten zwischen {h} und {i} Uhr.', { a: count(data.plays, 'Wiedergabe', 'Wiedergaben'), b: count(data.days, 'Tag', 'Tage'), h: data.peakHour, i: (data.peakHour + 1) % 24 })}</p>
      </div>
    )
  }
  if (page === 2) return <><h2 className="h1 mb-5">{t('Deine Interpreten')}</h2><div className="grid flex-1 items-center gap-8 min-[900px]:grid-cols-[1fr_260px]"><div><ArtistRows data={data} size="h-14 w-14" /></div>{top && <Cover id={top.cover} name={top.name} size={384} round className="rise hidden h-[260px] w-[260px] min-[900px]:block" />}</div></>
  if (page === 3) return <><h2 className="h1 mb-5">{t('Deine Titel')}</h2><div className="flex-1"><TrackRows data={data} size="h-14 w-14" /></div></>
  return (
    <>
      <div className="mb-6 flex items-start justify-between gap-4"><h2 className="flex items-center gap-3.5 text-[2.25rem] leading-none font-bold tracking-tight"><Mark size={52} /> {t('Rückblick')}</h2><p className="text-right"><span className="block text-[1.3125rem] font-bold">{name}</span><span className="text-soft">{data.minutes ? t('{n} Minuten Musik', { n: number(data.minutes) }) : t('{n} Sekunden Musik', { n: data.seconds })}</span></p></div>
      <div className="grid gap-x-10 min-[700px]:grid-cols-2"><div><ArtistRows data={data} size="h-[54px] w-[54px]" /></div><div><TrackRows data={data} size="h-[54px] w-[54px]" /></div></div>
    </>
  )
}
