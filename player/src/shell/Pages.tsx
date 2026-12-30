import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { History, Local, Podcasts, FeedView, EpisodeView, TrackView } from '@/views/Details'
import { AlbumView, ArtistView, Library, Liked, PlaylistView, Radio } from '@/views/Collections'
import { Books, BookView } from '@/views/Books'
import Home from '@/views/Home'
import Search from '@/views/Search'
import Settings from '@/views/Settings'
import Profile from '@/views/Profile'
import SpotifyView from '@/views/Spotify'
import { Appearance } from '@/views/Appearance'
import { t } from '@/lib/i18n'
import { ms, time } from '@/lib/motion'
import { scrollMemory, useUi, type Route } from '@/state/ui'
import { PageScroll } from './page-scroll'

function render(r: Route): ReactNode {
  const id = r.id ?? ''
  switch (r.view) {
    case 'home': return <Home />
    case 'search': return <Search />
    case 'library': return <Library />
    case 'liked': return <Liked />
    case 'history': return <History />
    case 'local': return <Local />
    case 'themes': return <div className="mx-auto max-w-[860px] pb-6"><h1 className="h1 pt-3 pb-5">{t('Designs')}</h1><Appearance /></div>
    case 'playlist': return <PlaylistView id={id} />
    case 'album': return <AlbumView id={id} />
    case 'artist': return <ArtistView id={id} />
    case 'track': return <TrackView id={id} />
    case 'radio': return <Radio id={id} />
    case 'podcasts': return <Podcasts />
    case 'feed': return <FeedView id={id} />
    case 'episode': return <EpisodeView id={id} />
    case 'books': return <Books />
    case 'book': return <BookView id={id} />
    case 'profile': return <Profile />
    case 'settings': return <Settings />
    case 'spotify': return <SpotifyView id={id} />
  }
}

/** Beim Wechsel des Einstellungsbereichs bleibt die Seite stehen, nur der Inhalt tauscht. */
const pageKey = (r: Route) => (r.view === 'settings' ? 'settings' : `${r.view}:${r.id ?? ''}:${r.key}`)

function Page({ route, leaving, onScroll }: { route: Route; leaving: boolean; onScroll: (top: number) => void }) {
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  const key = route.key
  useLayoutEffect(() => {
    if (!box || leaving) return
    const memo = scrollMemory.get(key)
    if (memo) {
      box.scrollTop = memo.top
      // Virtualisierte Listen wachsen erst nach dem ersten Messen auf volle Höhe.
      requestAnimationFrame(() => {
        box.scrollTop = memo.top
        if (memo.focus) box.querySelector<HTMLElement>(memo.focus)?.focus({ preventScroll: true })
      })
    }
    onScroll(box.scrollTop)
  }, [box, key, leaving, onScroll])
  return (
    <div
      ref={setBox}
      className={`page ${leaving ? 'page-out' : 'page-in'}`}
      data-view={route.view}
      inert={leaving}
      onScroll={(e) => {
        if (leaving) return
        const top = e.currentTarget.scrollTop
        scrollMemory.set(key, { top, focus: scrollMemory.get(key)?.focus ?? null })
        onScroll(top)
      }}
      onFocusCapture={(e) => {
        const i = (e.target as HTMLElement).dataset.index
        scrollMemory.set(key, { top: e.currentTarget.scrollTop, focus: i ? `[data-index="${i}"]` : null })
      }}
    >
      <PageScroll value={box}><div>{render(route)}</div></PageScroll>
    </div>
  )
}

export function Pages({ onScroll }: { onScroll: (top: number) => void }) {
  const route = useUi((s) => s.history[s.index]!)
  const dir = useUi((s) => s.direction)
  const [old, setOld] = useState<Route | null>(null)
  const last = useRef(route)
  useLayoutEffect(() => {
    const before = last.current
    last.current = route
    if (pageKey(before) === pageKey(route)) return
    setOld(before)
    const id = setTimeout(() => setOld(null), ms(time.pageOut) + 20)
    return () => clearTimeout(id)
  }, [route])
  return (
    <main className="page-host" style={{ ['--dir' as string]: dir }}>
      {old && pageKey(old) !== pageKey(route) && <Page key={pageKey(old)} route={old} leaving onScroll={onScroll} />}
      <Page key={pageKey(route)} route={route} leaving={false} onScroll={onScroll} />
    </main>
  )
}
