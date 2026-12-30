import { Search, X } from 'lucide-react'
import { Dialog as D } from 'radix-ui'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Collage, Cover, LikedCover } from '@/components/Cover'
import { t } from '@/lib/i18n'
import type { Track } from '@/lib/types'
import { playlistTracks, rank, useLibrary } from '@/state/library'
import { useSpotifyEntries } from '@/shell/Sidebar'
import { blend, useLocalBadge, useSpotifySearch } from '@/state/find'
import { player } from '@/state/session'
import { picture } from '@/state/spotify'
import { useSettings } from '@/state/settings'
import { useUi, type View } from '@/state/ui'

interface Hit { key: string; title: string; sub: string; badge?: string; art: ReactNode; run: () => void; queue?: Track[] }

const VIEWS: [View, string][] = [['liked', 'Lieblingssongs'], ['history', 'Verlauf'], ['local', 'Lokale Dateien'], ['themes', 'Designs'], ['settings', 'Einstellungen'], ['podcasts', 'Podcasts'], ['books', 'Hörbücher'], ['library', 'Bibliothek']]

function useHits(q: string): Hit[] {
  const lib = useLibrary()
  const sp = useSpotifySearch(q)
  const badge = useLocalBadge()
  const foreign = useSpotifyEntries()
  const recents = useSettings((s) => s.recents)
  return useMemo(() => {
    const { go } = useUi.getState()
    const art = 'h-[34px] w-[34px]'
    const track = (x: Track): Hit => ({
      key: `t${x.id}`, title: x.title, sub: `${x.kind === 'music' ? t('Titel') : x.kind === 'episode' ? t('Folge') : t('Kapitel')}, ${x.artist}`, art: <Cover id={x.cover} name={x.title} className={art} />,
      run: () => player.play({ kind: 'search', id: q, title: t('Suche') }, [x], 0), queue: [x],
    })
    const album = (id: string): Hit | null => {
      const a = lib.albums.get(id) ?? lib.books.get(id)
      return a ? { key: `a${id}`, title: a.title, sub: `${a.type === 'book' ? t('Hörbuch') : t('Album')}, ${a.artist}`, art: <Cover id={a.cover} name={a.title} className={art} />, run: () => go(a.type === 'book' ? 'book' : 'album', id), queue: a.tracks } : null
    }
    const artist = (id: string): Hit | null => {
      const a = lib.artists.get(id)
      return a ? { key: `r${id}`, title: a.name, sub: t('Interpret'), art: <Cover id={a.cover} name={a.name} round className={art} />, run: () => go('artist', id), queue: a.tracks } : null
    }
    const playlist = (id: string): Hit | null => {
      const p = lib.playlists.find((x) => String(x.id) === id)
      if (!p) return null
      const rows = playlistTracks(p, lib.byId).map((r) => r.track)
      return { key: `p${id}`, title: p.name, sub: t('Playlist'), art: <Collage ids={rows.map((r) => r.cover)} name={p.name} className={art} />, run: () => go('playlist', id), queue: rows }
    }
    const feed = (id: string): Hit | null => {
      const f = lib.feeds.find((x) => String(x.id) === id)
      return f ? { key: `f${id}`, title: f.title, sub: t('Podcast'), art: <Cover id={f.cover} name={f.title} className={art} />, run: () => go('feed', id) } : null
    }
    const by: Record<string, (id: string) => Hit | null> = { album, book: album, artist, playlist, podcast: feed }
    // Zuletzt geöffnete Spotify-Ziele tragen ihre Art in der Nummer.
    const remote = (kind: string, id: string): Hit | null => {
      const e = foreign.find((x) => x.kind === kind && x.id === id)
      return e ? { key: `s${id}`, title: e.title, sub: e.sub, art: <span className={`block ${art}`}>{e.art}</span>, run: () => go('spotify', id) } : null
    }
    if (!q.trim()) return recents.flatMap((r) => by[r.kind]?.(r.id) ?? remote(r.kind, r.id) ?? []).slice(0, 8)
    const mark = (h: Hit): Hit => (badge ? { ...h, badge } : h)
    const some = <T,>(xs: (T | null)[]) => xs.filter((x): x is T => x !== null)
    const pages = rank(VIEWS, q, (v) => [t(v[1])], 2).map(([view, name]): Hit => ({ key: `v${view}`, title: t(name), sub: t('Ansicht'), art: view === 'liked' ? <LikedCover className={art} /> : <span className="cover grid h-[34px] w-[34px] place-items-center"><Search size={15} aria-hidden /></span>, run: () => go(view) }))
    return [
      ...blend(rank(lib.music, q, (x) => [x.title, x.artist, x.album], 5), sp.tracks.slice(0, 6), q, (x) => [x.title, x.artist]).slice(0, 7).map(({ x, local }) => (local ? mark(track(x)) : track(x))),
      ...some(rank(lib.artists.values(), q, (x) => [x.name], 2).map((x) => artist(x.id))).map(mark),
      ...sp.artists.slice(0, 2).map((x): Hit => ({ key: x.uri, title: x.name, sub: t('Interpret'), art: <Cover id={picture(x.images)} name={x.name} round className={art} />, run: () => go('spotify', `artist:${x.id}`) })),
      ...some(rank(lib.albums.values(), q, (x) => [x.title, x.artist], 3).map((x) => album(x.id))).map(mark),
      ...sp.albums.slice(0, 3).map((x): Hit => ({ key: x.uri, title: x.name, sub: `${t('Album')}, ${x.artists[0]?.name ?? ''}`, art: <Cover id={picture(x.images)} name={x.name} className={art} />, run: () => go('spotify', `album:${x.id}`) })),
      ...some(rank(lib.playlists, q, (x) => [x.name], 3).map((x) => playlist(String(x.id)))),
      ...some(rank(lib.feeds, q, (x) => [x.title, x.author], 2).map((x) => feed(String(x.id)))),
      ...rank(lib.episodes, q, (x) => [x.title, x.album], 2).map(track),
      ...some(rank(lib.books.values(), q, (x) => [x.title, x.artist], 2).map((x) => album(x.id))),
      ...pages,
    ]
  }, [lib, q, recents, sp.tracks, sp.artists, sp.albums, badge, foreign])
}

export function QuickSearch() {
  const open = useUi((s) => s.overlay === 'search')
  const close = () => useUi.getState().setOverlay(null)
  // Wer während der Schließbewegung erneut öffnet, bekommt ein leeres Feld statt des alten Begriffs.
  const [round, setRound] = useState({ open: false, n: 0 })
  if (round.open !== open) setRound({ open, n: open ? round.n + 1 : round.n })
  return (
    <D.Root open={open} onOpenChange={(o) => !o && close()}>
      <D.Portal>
        <D.Overlay className="scrim" />
        <D.Content className="quick" aria-describedby={undefined}>
          <D.Title className="sr">{t('Schnellsuche')}</D.Title>
          <Palette key={round.n} close={close} />
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}

function Palette({ close }: { close: () => void }) {
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)
  const hits = useHits(q)
  const list = useRef<HTMLDivElement>(null)
  const all: Hit | null = q.trim()
    ? { key: 'all', title: t('Alle Ergebnisse für „{x}“', { x: q.trim() }), sub: t('Suche öffnen'), art: <span className="cover grid h-[34px] w-[34px] place-items-center"><Search size={16} aria-hidden /></span>, run: () => useUi.getState().go('search', undefined, { q: q.trim() }) }
    : null
  const rows = all ? [...hits, all] : hits
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [at])
  const run = (h: Hit) => {
    close()
    h.run()
  }
  return (
    <>
      <div className="searchbar !flex-none">
        <Search size={17} aria-hidden />
        <input
          autoFocus
          role="combobox"
          aria-expanded
          aria-controls="quick-list"
          aria-activedescendant={rows[at] ? `quick-${at}` : undefined}
          aria-label={t('Schnellsuche')}
          placeholder={t('Was möchtest du hören?')}
          value={q}
          onChange={(e) => { setQ(e.target.value); setAt(0) }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              if (rows.length) setAt((at + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length)
            } else if (e.key === 'Enter' && rows[at]) {
              e.preventDefault()
              const h = rows[at]
              if ((e.ctrlKey || e.metaKey) && h.queue) {
                player.enqueue(h.queue)
                close()
              } else run(h)
            }
          }}
        />
        {q && <button type="button" className="icon-btn !h-7 !w-7" aria-label={t('Eingabe löschen')} onClick={() => { setQ(''); setAt(0) }}><X size={15} aria-hidden /></button>}
      </div>
      <div ref={list} id="quick-list" role="listbox" aria-label={t('Treffer')} className="mt-2 min-h-0 flex-1 overflow-y-auto">
        {!q.trim() && hits.length > 0 && <p className="menu-label">{t('Zuletzt geöffnet')}</p>}
        {q.trim() && !hits.length && <p className="px-3 py-4 text-soft">{t('Kein Treffer für „{x}“', { x: q.trim() })}</p>}
        {!q.trim() && !hits.length && <p className="px-3 py-4 text-soft">{t('Tippe einen Titel, ein Album oder eine Ansicht.')}</p>}
        {rows.map((h, i) => (
          <button key={h.key} id={`quick-${i}`} type="button" role="option" aria-selected={i === at} tabIndex={-1} className="quick-row" onPointerMove={() => i !== at && setAt(i)} onClick={() => run(h)}>
            {h.art}
            <span className="min-w-0"><span className="clip block font-semibold">{h.title}</span><span className="sub flex min-w-0 items-center gap-1.5">{h.badge && <span className="tag">{h.badge}</span>}<span className="clip">{h.sub}</span></span></span>
          </button>
        ))}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 px-2 pt-2.5 text-[0.75rem] text-soft">
        <span><span className="kbd">Enter</span> {t('Öffnen')}</span>
        <span><span className="kbd">Strg+Enter</span> {t('Zur Warteschlange')}</span>
        <span><span className="kbd">Esc</span> {t('Schließen')}</span>
      </div>
    </>
  )
}
