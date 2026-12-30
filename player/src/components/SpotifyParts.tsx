import { clsx } from 'clsx'
import { Clock3, MoreHorizontal, Repeat, Repeat1, Shuffle } from 'lucide-react'
import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { api } from '@/lib/api'
import { clockTime } from '@/lib/format'
import { t } from '@/lib/i18n'
import { PageScroll } from '@/shell/page-scroll'
import { idOf, readPage, remember, remembered, spotify, useSpotify, type Img, type Page, type Ref, type SpTrack } from '@/state/spotify'
import { useUi } from '@/state/ui'
import { HeartGlyph, NextGlyph, PauseGlyph, PlayGlyph, PreviousGlyph } from './glyphs'
import { Hint, IconButton, Menu, type MenuItems } from './ui'
import { Levels } from './Transport'
import { VirtualRows } from './VirtualRows'

export const openSpotify = (id?: string, state?: Record<string, unknown>) => useUi.getState().go('spotify', id, state)
export const webLink = (uri: string) => `https://open.spotify.com/${uri.split(':').slice(1).join('/')}`

/** Spotify-Cover bleiben laut Gestaltungsregeln unbeschnitten, unbewegt und ohne Auflage. */
export function Art({ images, name, size = 300, className, round }: { images?: Img[] | null; name: string; size?: number; className?: string; round?: boolean }) {
  const fit = [...(images ?? [])].sort((a, b) => (a.width ?? 640) - (b.width ?? 640))
  const url = (fit.find((x) => (x.width ?? 640) >= size) ?? fit.at(-1))?.url
  return (
    <span className={clsx('sp-art', className)} data-round={round} data-large={size > 100}>
      {url ? <img src={url} alt="" loading="lazy" decoding="async" draggable={false} /> : <span aria-hidden>{[...name][0]?.toUpperCase()}</span>}
    </span>
  )
}

export const Names = ({ artists, className }: { artists: Ref[]; className?: string }) => (
  <span className={clsx('clip', className)}>
    {artists.map((a, i) => <span key={a.uri}>{i > 0 && ', '}<button type="button" className="hover:text-ink hover:underline" onClick={(e) => { e.stopPropagation(); openSpotify(`artist:${a.id}`) }}>{a.name}</button></span>)}
  </span>
)

export const linkItem = (uri: string) => ({ label: t('In Spotify öffnen'), run: () => void api.openLink(webLink(uri)) })

export function SpCard({ title, sub, images, round, uri, onOpen }: { title: string; sub: string; images?: Img[] | null; round?: boolean; uri: string; onOpen: () => void }) {
  const here = useSpotify((s) => s.active && s.now?.context === uri)
  const playing = useSpotify((s) => !!s.now?.playing)
  return (
    <div className="sp-card">
      <Art images={images} name={title} round={round} />
      <span className="mt-2.5 flex items-center gap-1">
        <button type="button" className="stretch min-w-0 flex-1 text-left" onClick={onOpen}>
          <span className="clip block font-semibold" style={{ color: here ? 'var(--action)' : undefined }}>{title}</span>
          <span className="sub clip block">{sub}</span>
        </button>
        <button type="button" className="icon-btn press relative z-[1] shrink-0" aria-label={here && playing ? t('Pause') : t('{x} spielen', { x: title })} onClick={() => (here ? spotify.toggle() : void spotify.play({ context: uri }))}>
          {here && playing ? <PauseGlyph size={18} /> : <PlayGlyph size={18} />}
        </button>
      </span>
    </div>
  )
}

/** Lädt eine Liste seitenweise nach, sobald das Ende in Sicht kommt. */
export function usePaged<T>(path: string | null, pick?: (v: never) => Page<T>) {
  type Data = { items: T[]; total: number; next: string | null }
  const [state, setState] = useState<{ path: string | null; data: Data | null; error: unknown }>({ path: null, data: null, error: null })
  const busy = useRef<string | null>(null)
  const chosen = useRef(pick)
  const load = useCallback(async (from: string, old: Data | null) => {
    if (!path || busy.current === from) return
    busy.current = from
    try {
      const p = await readPage<T>(from, chosen.current)
      const data = { items: [...(old?.items ?? []), ...p.items], total: p.total, next: p.next }
      remember(path, data)
      if (busy.current === from) setState({ path, data, error: null })
    } catch (error) {
      if (busy.current === from) setState({ path, data: old, error })
    } finally {
      if (busy.current === from) busy.current = null
    }
  }, [path])
  useEffect(() => {
    if (path && !remembered(path)) void load(path, null)
    return () => {
      busy.current = null
    }
  }, [path, load])
  const data = (state.path === path ? state.data : null) ?? (path ? (remembered<Data>(path) ?? null) : null)
  const error = state.path === path ? state.error : null
  const more = useCallback(() => {
    if (data?.next && !error) void load(data.next, data)
  }, [data, error, load])
  const retry = () => path && void load(data?.next ?? path, data)
  return { items: data?.items ?? [], total: data?.total ?? 0, loading: !data && !error, done: !!data && !data.next, error, more, retry }
}

/** Unsichtbare Marke am Listenende, die das Nachladen auslöst. */
export function LoadMore({ onSeen }: { onSeen: () => void }) {
  const scroller = useContext(PageScroll)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ref.current) return
    const o = new IntersectionObserver(([e]) => e!.isIntersecting && onSeen(), { root: scroller, rootMargin: '900px' })
    o.observe(ref.current)
    return () => o.disconnect()
  }, [onSeen, scroller])
  return <div ref={ref} className="h-px" />
}

const COLS = '32px minmax(0,3fr) minmax(0,2fr) 52px 40px'
const SLIM = '32px minmax(0,1fr) 52px 40px'

export function SpTracks({ tracks, onPlay, album = true, covers = true, label }: { tracks: SpTrack[]; onPlay: (i: number) => void; album?: boolean; covers?: boolean; label: string }) {
  const scroller = useContext(PageScroll)
  const current = useSpotify((s) => (s.active ? s.now?.uri : undefined))
  const playing = useSpotify((s) => !!s.now?.playing)
  const menu = (x: SpTrack): MenuItems => [
    { label: t('Zur Warteschlange hinzufügen'), disabled: !current, run: () => spotify.enqueue(x.uri) },
    ...(x.album ? [{ label: t('Zum Album'), run: () => openSpotify(`album:${x.album!.id}`) }] : []),
    linkItem(x.uri),
  ]
  return (
    <div style={{ ['--cols' as string]: album ? COLS : SLIM }} className="sp-tracks">
      <div className="table-head"><span className="text-center">#</span><span>{t('Titel')}</span>{album && <span className="wide">{t('Album')}</span>}<span className="text-right"><Clock3 size={15} aria-label={t('Dauer')} className="inline" /></span><span /></div>
      <div role="list" aria-label={label}>
        <VirtualRows count={tracks.length} height={56} scroller={scroller} keyOf={(i) => `${i}:${tracks[i]!.uri}`} render={(i) => {
          const x = tracks[i]!
          const on = current === x.uri
          const off = x.is_playable === false
          return (
            <div role="listitem" className="track-row" data-current={on} style={{ opacity: off ? 0.45 : undefined }} onDoubleClick={() => !off && onPlay(i)}>
              <button type="button" data-index={i} className="sp-lead grid h-8 w-8 place-items-center rounded-full text-faint tnum" disabled={off} aria-label={on && playing ? t('Pause') : t('{x} spielen', { x: x.name })} onClick={() => (on ? spotify.toggle() : onPlay(i))}>
                <span className="rest">{on ? <Levels playing={playing} /> : i + 1}</span>
                <span className="hot">{on && playing ? <PauseGlyph size={16} /> : <PlayGlyph size={16} />}</span>
              </button>
              <span className="flex min-w-0 items-center gap-3">
                {covers && <Art images={x.album?.images} name={x.album?.name ?? x.name} size={64} className="h-10 w-10" />}
                <span className="min-w-0"><span className="track-title clip block font-semibold" title={x.name}>{x.name}</span><Names artists={x.artists} className="sub block" /></span>
              </span>
              {album && <button type="button" className="wide clip text-left text-soft hover:text-ink hover:underline" onClick={() => x.album && openSpotify(`album:${x.album.id}`)}>{x.album?.name}</button>}
              <span className="text-right text-soft tnum">{clockTime(x.duration_ms)}</span>
              <Menu trigger={<button type="button" className="icon-btn press" aria-label={t('Mehr zu {x}', { x: x.name })}><MoreHorizontal size={18} aria-hidden /></button>} items={menu(x)} />
            </div>
          )
        }} />
      </div>
    </div>
  )
}

export function SpHeart({ size = 18 }: { size?: number }) {
  const liked = useSpotify((s) => s.liked)
  const label = liked ? t('Aus Lieblingssongs entfernen') : t('Zu Lieblingssongs')
  return <Hint label={label}><button type="button" className="icon-btn press" aria-label={label} aria-pressed={liked} style={{ color: liked ? 'var(--heart)' : undefined }} onClick={() => void spotify.like()}><HeartGlyph size={size} filled={liked} /></button></Hint>
}

export function SpTransport({ size = 'm', lean }: { size?: 'm' | 'l'; lean?: boolean }) {
  const now = useSpotify((s) => s.now)
  const loading = useSpotify((s) => s.loading)
  const label = now?.playing ? t('Pause') : t('Wiedergabe')
  const glyph = size === 'l' ? 25 : 21
  const repeat = now?.repeat ?? 'off'
  const wrap = (x: ReactNode) => (lean ? null : x)
  return (
    <div className="flex items-center justify-center gap-1.5">
      {wrap(<IconButton label={t('Zufallswiedergabe')} aria-pressed={!!now?.shuffle} onClick={spotify.shuffle}><Shuffle size={18} strokeWidth={1.7} /></IconButton>)}
      {wrap(<IconButton label={t('Zurück')} onClick={spotify.previous}><PreviousGlyph size={glyph} /></IconButton>)}
      <button type="button" className="play-main press" data-size={size} aria-label={label} title={label} aria-busy={loading} onClick={spotify.toggle}>{now?.playing ? <PauseGlyph size={size === 'l' ? 24 : 19} /> : <PlayGlyph size={size === 'l' ? 24 : 19} />}</button>
      <IconButton label={t('Weiter')} onClick={spotify.next}><NextGlyph size={glyph} /></IconButton>
      {wrap(<IconButton label={{ off: t('Wiederholung aus'), all: t('Liste wiederholen'), one: t('Titel wiederholen') }[repeat]} aria-pressed={repeat !== 'off'} onClick={spotify.repeat}>{repeat === 'one' ? <Repeat1 size={18} strokeWidth={1.7} /> : <Repeat size={18} strokeWidth={1.7} />}</IconButton>)}
    </div>
  )
}

export const contextRoute = (uri: string | null) => {
  const kind = uri?.split(':')[1]
  return uri && kind && ['playlist', 'album', 'artist'].includes(kind) ? `${kind}:${idOf(uri)}` : null
}
