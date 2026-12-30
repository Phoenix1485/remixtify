import { ArrowDownAZ, AudioLines, BookOpen, Clock, Folder, Heart as HeartIcon, LibraryBig, ListFilter, Pin as PinIcon, Plus, Podcast, Radio, Search, Settings2, X } from 'lucide-react'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Collage, Cover, LikedCover } from '@/components/Cover'
import { Art, linkItem } from '@/components/SpotifyParts'
import { Mark } from '@/components/glyphs'
import { Levels } from '@/components/Transport'
import { VirtualRows } from '@/components/VirtualRows'
import { Chips, Hint, Marker, Segment, Swap, IconButton, Menu } from '@/components/ui'
import { count, number } from '@/lib/format'
import { t } from '@/lib/i18n'
import { clamp } from '@/lib/motion'
import { albumMenu, isPinned, pinEntry, playAlbum, playlistEntries, playLiked, playPlaylist, useDialog } from '@/state/actions'
import { playlistTracks, score, useLibrary } from '@/state/library'
import { openMenu } from '@/state/menu'
import { player, useSession } from '@/state/session'
import { useSettings } from '@/state/settings'
import { picture, spotify, useSpotify } from '@/state/spotify'
import { useRoute, useUi, type View } from '@/state/ui'
import type { MenuItems } from '@/components/ui'
import { pickFolder } from './import'

const I = { size: 19, strokeWidth: 1.7, 'aria-hidden': true } as const
type Filter = 'playlist' | 'album' | 'artist' | 'podcast' | 'book'

export interface Entry { kind: Filter | 'liked'; id: string; title: string; sub: string; art: ReactNode; cover: string | null; picture?: string | null; at: number; view: View; menu?: () => MenuItems; play: () => void; /** Eintrag aus der Spotify-Bibliothek. */ foreign?: boolean }

export function useLibraryEntries(): Entry[] {
  const { playlists, albums, artists, books, feeds, byId, liked, episodes } = useLibrary()
  return useMemo(() => {
    const out: Entry[] = []
    if (liked.length) out.push({ kind: 'liked', id: 'liked', title: t('Lieblingssongs'), sub: count(liked.length, 'Titel', 'Titel'), art: <LikedCover className="h-full w-full" />, cover: null, at: Infinity, view: 'liked', play: () => playLiked() })
    for (const p of playlists) {
      const rows = playlistTracks(p, byId)
      out.push({ kind: 'playlist', id: String(p.id), title: p.name, sub: `${p.rules ? t('Intelligente Playlist') : t('Playlist')}, ${count(rows.length, 'Titel', 'Titel')}`, art: <Collage ids={rows.map((r) => r.track.cover)} name={p.name} className="h-full w-full" />, cover: rows[0]?.track.cover ?? null, at: p.createdAt, view: 'playlist', menu: () => playlistEntries(p), play: () => playPlaylist(p) })
    }
    for (const a of albums.values()) out.push({ kind: 'album', id: a.id, title: a.title, sub: `${a.type === 'single' ? t('Single') : t('Album')}, ${a.artist}`, art: <Cover id={a.cover} name={a.title} className="h-full w-full" />, cover: a.cover, at: a.addedAt, view: 'album', menu: () => albumMenu(a), play: () => playAlbum(a) })
    for (const a of artists.values()) out.push({ kind: 'artist', id: a.id, title: a.name, sub: t('Interpret'), art: <Cover id={a.cover} name={a.name} round className="h-full w-full" />, cover: a.cover, at: Math.max(...a.tracks.map((x) => x.addedAt)) - 1, view: 'artist', play: () => player.play({ kind: 'artist', id: a.id, title: a.name }, a.tracks) })
    for (const f of feeds) out.push({ kind: 'podcast', id: String(f.id), title: f.title, sub: `${t('Podcast')}, ${count(episodes.filter((e) => e.feedId === f.id).length, 'Folge', 'Folgen')}`, art: <Cover id={f.cover} name={f.title} className="h-full w-full" />, cover: f.cover, at: f.updatedAt, view: 'feed', play: () => useUi.getState().go('feed', String(f.id)) })
    for (const b of books.values()) out.push({ kind: 'book', id: b.id, title: b.title, sub: `${t('Hörbuch')}, ${b.artist}`, art: <Cover id={b.cover} name={b.title} className="h-full w-full" />, cover: b.cover, at: b.addedAt, view: 'book', menu: () => albumMenu(b), play: () => playAlbum(b) })
    return out
  }, [playlists, albums, artists, books, feeds, byId, liked, episodes])
}

/** Spotify liefert Playlists und Alben schon in der Reihenfolge des Nutzers, das Alter folgt daraus. */
export function useSpotifyEntries(): Entry[] {
  const { playlists, albums, artists, likedTotal } = useSpotify()
  return useMemo(() => {
    const art = (images: Parameters<typeof Art>[0]['images'], name: string, round?: boolean) => <Art images={images} name={name} round={round} size={64} className="h-full w-full" />
    const base = { cover: null, view: 'spotify' as const, foreign: true }
    const out: Entry[] = [{ ...base, kind: 'liked', id: 'liked', title: t('Lieblingssongs'), sub: count(likedTotal, 'Titel', 'Titel'), art: art(null, '♥'), at: Infinity, play: () => useUi.getState().go('spotify', 'liked') }]
    let at = 0
    const add = (kind: Filter, x: { id: string; uri: string; name: string; images?: Parameters<typeof Art>[0]['images'] }, sub: string) =>
      out.push({ ...base, kind, id: `${kind}:${x.id}`, title: x.name, sub, picture: picture(x.images), art: art(x.images, x.name, kind === 'artist'), at: at--, menu: () => [pinEntry({ kind, id: `${kind}:${x.id}` }), linkItem(x.uri)], play: () => void spotify.play({ context: x.uri }) })
    for (const p of playlists) add('playlist', p, [t('Playlist'), p.owner?.display_name].filter(Boolean).join(', '))
    for (const a of albums) add('album', a, `${a.album_type === 'single' ? t('Single') : t('Album')}, ${a.artists[0]?.name ?? ''}`)
    for (const a of artists) add('artist', a, t('Interpret'))
    return out
  }, [playlists, albums, artists, likedTotal])
}

/** Beide Bibliotheken als eine. Lieblingssongs stehen darin nur einmal, ihre Seite zeigt beide Quellen. */
export function useAllEntries(): Entry[] {
  const own = useLibraryEntries()
  const foreign = useSpotifyEntries()
  const connected = useSpotify((s) => s.connected)
  const from = useSettings((s) => s.libraryFrom)
  return useMemo(() => {
    if (!connected || from === 'local') return own
    if (from === 'spotify') return foreign
    const [mine, theirs] = [own.find((e) => e.kind === 'liked'), foreign.find((e) => e.kind === 'liked')!]
    const n = useLibrary.getState().liked.length
    const liked: Entry = { ...theirs, view: 'liked', foreign: undefined, art: <LikedCover className="h-full w-full" />, sub: mine ? t('{a} lokal, {b} bei Spotify', { a: number(n), b: number(useSpotify.getState().likedTotal) }) : theirs.sub, play: mine?.play ?? theirs.play }
    return [liked, ...own.filter((e) => e.kind !== 'liked'), ...foreign.filter((e) => e.kind !== 'liked')]
  }, [own, foreign, connected, from])
}

/**
 * Stehen beide Quellen nebeneinander, brauchen Einträge ein Zeichen für ihre Herkunft. Spotify nennt für Playlists
 * kein Datum, deshalb ordnet dann zuerst die Art und danach das Alter. Wer nur Spotify hört, sieht nichts davon.
 */
export const useGrouped = () => {
  const connected = useSpotify((s) => s.connected)
  const local = useLibrary((s) => s.tracks.length > 0)
  return useSettings((s) => s.libraryFrom) === 'all' && connected && local
}
const KINDS = ['liked', 'playlist', 'album', 'artist', 'podcast', 'book']

export function sortEntries<T extends { title: string; sub: string; at: number; kind: string; id: string }>(list: T[], sort: string, pins: { kind: string; id: string }[], grouped = false) {
  const cmp = sort === 'name' ? (a: T, b: T) => a.title.localeCompare(b.title, 'de') : sort === 'artist' ? (a: T, b: T) => a.sub.localeCompare(b.sub, 'de') : (a: T, b: T) => (grouped ? KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) : 0) || b.at - a.at
  const order = (e: T) => {
    const i = pins.findIndex((p) => p.kind === e.kind && p.id === e.id)
    return i < 0 ? Infinity : i
  }
  return [...list].sort((a, b) => {
    const [x, y] = [order(a), order(b)]
    return x !== y ? x - y : cmp(a, b)
  })
}

/** Kleines Zeichen vor Einträgen von Spotify, solange beide Quellen in einer Liste stehen. */
export const FromSpotify = () => <span className="shrink-0" title={t('Von Spotify')}><Radio size={11} role="img" aria-label={t('Von Spotify')} /></span>

function NavRow({ view, icon, label, collapsed, tint }: { view: View; icon: ReactNode; label: string; collapsed: boolean; tint?: string }) {
  const route = useRoute()
  // Die Lieblingssongs von Spotify gehören zum Herz, nicht zu „Spotify“.
  const heart = route.view === 'spotify' && route.id === 'liked'
  const active = view === 'liked' ? route.view === 'liked' || heart : route.view === view && !heart
  const row = (
    <button type="button" className="nav-row press" aria-current={active ? 'page' : undefined} aria-label={collapsed ? label : undefined} onClick={() => useUi.getState().go(view)}>
      {active && <Marker group="nav" />}
      <span style={{ color: tint }} className="grid shrink-0 place-items-center">{icon}</span>
      {!collapsed && <span className="clip">{label}</span>}
    </button>
  )
  return collapsed ? <Hint label={label} side="right">{row}</Hint> : row
}

export function Sidebar({ collapsed }: { collapsed: boolean }) {
  const entries = useAllEntries()
  const grouped = useGrouped()
  const connected = useSpotify((s) => s.connected)
  const libraryError = useSpotify((s) => s.libraryError)
  const local = useLibrary((s) => s.tracks.length > 0)
  const source = useSettings((s) => s.libraryFrom)
  const remote = connected && source === 'spotify'
  const pins = useLibrary((s) => s.pins)
  const sort = useSettings((s) => s.librarySort)
  const set = useSettings((s) => s.set)
  const width = useSettings((s) => s.sidebarWidth)
  const [filter, setFilter] = useState<Filter | null>(null)
  const [query, setQuery] = useState<string | null>(null)
  const route = useRoute()
  const context = useSession((s) => s.context)
  const localPlaying = useSession((s) => s.playing)
  const nowContext = useSpotify((s) => (s.active ? s.now?.context : null))
  const nowPlaying = useSpotify((s) => !!s.now?.playing)
  const aside = useRef<HTMLElement>(null)
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  const { go } = useUi.getState()

  const list = useMemo(() => {
    const hit = entries.filter((e) => (!filter || e.kind === filter) && (!query || score(query, e.title, e.sub)))
    // Lieblingssongs haben oben schon ihren festen Platz.
    return sortEntries(query ? hit : hit.filter((e) => e.kind !== 'liked'), sort, pins, grouped)
  }, [entries, filter, query, sort, pins, grouped])

  const resize = (to: number) => set({ sidebarWidth: clamp(Math.round(to), 232, 360) })

  return (
    <aside ref={aside} className="sidebar" data-collapsed={collapsed} aria-label={t('Seitenleiste')}>
      <div className="brand" data-tauri-drag-region>
        <Mark size={24} />
        {!collapsed && <span>Remixtify</span>}
      </div>
      <nav className="flex flex-col pt-1" aria-label={t('Hauptnavigation')}>
        <NavRow view="liked" icon={<HeartIcon {...I} fill="var(--heart)" stroke="var(--heart)" />} label={t('Lieblingssongs')} collapsed={collapsed} />
        <NavRow view="history" icon={<Clock {...I} />} label={t('Verlauf')} collapsed={collapsed} />
        <NavRow view="local" icon={<Folder {...I} />} label={t('Lokale Dateien')} collapsed={collapsed} />
        <NavRow view="spotify" icon={<Radio {...I} />} label="Spotify" collapsed={collapsed} />
      </nav>
      <div className="mx-4 my-2.5 h-px bg-line" />
      <div className={collapsed ? 'flex justify-center' : 'flex h-9 items-center pr-3 pl-2'}>
        {collapsed ? (
          <NavRow view="library" icon={<LibraryBig {...I} />} label={t('Bibliothek')} collapsed />
        ) : (
          <>
            <button type="button" className="press flex h-9 flex-1 items-center gap-3.5 rounded-xl px-3 font-semibold text-soft hover:text-ink" aria-current={route.view === 'library' ? 'page' : undefined} onClick={() => go('library')}>
              <LibraryBig {...I} /> {t('Bibliothek')}
            </button>
            <IconButton label={query === null ? t('Bibliothek durchsuchen') : t('Suche schließen')} className="!h-8 !w-8" onClick={() => setQuery(query === null ? '' : null)}>{query === null ? <Search size={16} /> : <X size={16} />}</IconButton>
            <Menu
              trigger={<button type="button" className="icon-btn press !h-8 !w-8" aria-label={t('Sortieren')}><ArrowDownAZ size={16} aria-hidden /></button>}
              items={(['recent', 'name', 'artist'] as const).map((k) => ({ label: { recent: t('Zuletzt hinzugefügt'), name: t('Name'), artist: t('Interpret') }[k], checked: sort === k, run: () => set({ librarySort: k }) }))}
            />
            <Menu trigger={<button type="button" className="icon-btn press !h-8 !w-8" aria-label={t('Hinzufügen')}><Plus size={18} aria-hidden /></button>} items={createItems()} />
          </>
        )}
      </div>
      {!collapsed && connected && (local || source !== 'all') && (
        <div className="mx-3 mt-2"><Segment label={t('Quelle der Bibliothek')} value={source} onChange={(libraryFrom) => { set({ libraryFrom }); setFilter(null) }} options={[{ value: 'all', label: t('Alle') }, { value: 'local', label: t('Lokal') }, { value: 'spotify', label: 'Spotify' }]} /></div>
      )}
      {!collapsed && query !== null && (
        <div className="searchbar mx-3 mt-1 !h-9 !flex-none"><Search size={15} aria-hidden /><input autoFocus aria-label={t('Bibliothek durchsuchen')} placeholder={t('In der Bibliothek suchen')} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setQuery(null))} /></div>
      )}
      {!collapsed && (
        <div className="mx-3 mt-2.5 mb-2 [mask-image:linear-gradient(90deg,#000_86%,transparent)]">
          <Chips label={t('Bibliothek filtern')} value={filter} onChange={setFilter} clearable options={[{ value: 'playlist', label: t('Playlists') }, { value: 'album', label: t('Alben') }, { value: 'artist', label: t('Interpreten') }, ...(remote ? [] : [{ value: 'podcast' as const, label: t('Podcasts') }, { value: 'book' as const, label: t('Hörbücher') }])]} />
        </div>
      )}
      <div ref={setBox} className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto pb-3 [scrollbar-width:none] [mask-image:linear-gradient(#000_calc(100%-28px),transparent)]">
        <Swap id={`${source}:${filter ?? ''}`} order={['all', 'local', 'spotify'].indexOf(source) * 10 + ['playlist', 'album', 'artist', 'podcast', 'book'].indexOf(filter ?? '')}><VirtualRows count={list.length} height={collapsed ? 52 : 44} scroller={box} keyOf={(i) => `${list[i]!.kind}:${list[i]!.id}`} render={(i) => {
          const e = list[i]!
          const plain = e.kind === 'liked' && !e.foreign
          const active = route.view === e.view && (route.id === e.id || plain)
          const running = e.foreign ? !!nowContext && e.id.split(':')[1] === nowContext.split(':').pop() : context?.id === e.id && context.kind === e.kind
          const row = (
            <button type="button" className="lib-row" data-active={active} aria-label={collapsed ? e.title : undefined} onClick={() => go(e.view, plain ? undefined : e.id)} onDoubleClick={e.play} onContextMenu={(ev) => (e.menu ? openMenu(ev, e.menu()) : ev.preventDefault())}>
              <span className={collapsed ? 'h-11 w-11' : 'h-9 w-9'}>{e.art}</span>
              {!collapsed && (
                <>
                  <span className="min-w-0">
                    <span className="clip block font-semibold" style={{ color: running ? 'var(--action)' : undefined }}>{e.title}</span>
                    <span className="sub flex items-center gap-1">{isPinned(pins, e) && <PinIcon size={11} aria-label={t('Angeheftet')} className="shrink-0" fill="currentColor" />}{e.foreign && grouped && <FromSpotify />}<span className="clip">{e.sub}</span></span>
                  </span>
                  {running && <Levels playing={e.foreign ? nowPlaying : localPlaying} />}
                </>
              )}
            </button>
          )
          return collapsed ? <Hint label={e.title} side="right">{row}</Hint> : row
        }} /></Swap>
        {connected && source !== 'local' && libraryError && !collapsed && <button type="button" className="sub mx-4 my-2 block text-left hover:text-ink hover:underline" onClick={() => go('spotify')}>{t('Ein Teil deiner Bibliothek ließ sich nicht laden.')} {t('Details')}</button>}
        {!list.length && !collapsed && <p className="sub px-5 py-3">{query || filter ? t('Nichts gefunden. Ändere Filter oder Suchbegriff.') : t('Noch leer. Über das Plus nimmst du Musik auf.')}</p>}
      </div>
      <div className="py-2"><NavRow view="settings" icon={<Settings2 {...I} />} label={t('Einstellungen')} collapsed={collapsed} /></div>
      {!collapsed && (
        <div
          className="sidebar-grip"
          role="separator"
          aria-orientation="vertical"
          aria-label={t('Breite der Seitenleiste')}
          aria-valuemin={232}
          aria-valuemax={360}
          aria-valuenow={width}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') resize(width - 8)
            if (e.key === 'ArrowRight') resize(width + 8)
          }}
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && resize(e.clientX - aside.current!.getBoundingClientRect().left)}
          onDoubleClick={() => resize(288)}
        />
      )}
    </aside>
  )
}

export function createItems(): MenuItems {
  const J = { size: 16, strokeWidth: 1.8, 'aria-hidden': true } as const
  const { open } = useDialog.getState()
  const both = useSpotify.getState().connected
  const from = useSettings.getState().libraryFrom
  return [
    ...(both && from === 'spotify' ? [] : [{ label: both ? t('Neue lokale Playlist') : t('Neue Playlist'), icon: <Plus {...J} />, run: () => open({ kind: 'playlist', playlist: null, tracks: [] }) }]),
    ...(both && from !== 'local' ? [{ label: t('Neue Playlist bei Spotify'), icon: <Radio {...J} />, run: () => open({ kind: 'remote', tracks: [] }) }] : []),
    { label: t('Intelligente Playlist'), icon: <ListFilter {...J} />, run: () => open({ kind: 'smart', playlist: null }) },
    'line',
    { label: t('Musikordner einbinden'), icon: <AudioLines {...J} />, run: () => void pickFolder() },
    { label: t('Hörbuchordner einbinden'), icon: <BookOpen {...J} />, run: () => void pickFolder('chapter') },
    { label: t('Podcast abonnieren'), icon: <Podcast {...J} />, run: () => useDialog.getState().open({ kind: 'feed' }) },
  ]
}
