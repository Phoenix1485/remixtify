import { Blend, FolderPlus, Grid2x2, List, ListFilter, ListPlus, MoreHorizontal, Pencil, Search, Share2, Shuffle, X } from 'lucide-react'
import { useContext, useEffect, useMemo, useState } from 'react'
import { Collage, Cover, LikedCover } from '@/components/Cover'
import { useColumns, VirtualRows } from '@/components/VirtualRows'
import { TrackTable, type Row } from '@/components/TrackTable'
import { Heart } from '@/components/Transport'
import { Chips, IconButton, Menu, Segment, Select, Swap } from '@/components/ui'
import { api, message } from '@/lib/api'
import { count, date, longDuration } from '@/lib/format'
import { t } from '@/lib/i18n'
import type { Track } from '@/lib/types'
import { pickFolder, saveText } from '@/shell/import'
import { PageScroll } from '@/shell/page-scroll'
import { createItems, FromSpotify, sortEntries, useAllEntries, useGrouped } from '@/shell/Sidebar'
import { albumMenu, isPinned, pinEntry, playAlbum, playDjMix, playlistEntries, playLiked, playPlaylist, removeFromPlaylist, useDialog, visited } from '@/state/actions'
import { playlistTracks, primaryArtist, score, similar, useLibrary } from '@/state/library'
import { openMenu } from '@/state/menu'
import { player } from '@/state/session'
import { useSettings } from '@/state/settings'
import { useSpotify } from '@/state/spotify'
import { toast } from '@/state/toast'
import { useRouteState, useUi } from '@/state/ui'
import { LikedPage } from './Spotify'
import { Card, CompactHead, Empty, Head, More, PlayAll, Section, useRunning } from './bits'

const total = (tracks: Track[]) => tracks.reduce((n, x) => n + x.durationMs, 0)
const useVisit = (kind: string, id: string) => useEffect(() => visited(kind, id), [kind, id])

function ListSearch({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="searchbar ml-auto !h-10 max-w-[240px] !flex-1">
      <Search size={15} aria-hidden />
      <span className="sr">{t('In dieser Liste suchen')}</span>
      <input value={value} placeholder={t('In dieser Liste suchen')} onChange={(e) => onChange(e.target.value)} />
      {value && <button type="button" aria-label={t('Eingabe löschen')} onClick={() => onChange('')}><X size={14} aria-hidden /></button>}
    </label>
  )
}

const ShuffleButton = ({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) => <button type="button" className="btn press" disabled={disabled} onClick={onClick}><Shuffle size={16} aria-hidden /> {t('Zufällig')}</button>

const MixButton = ({ title, id, tracks }: { title: string; id: string; tracks: Track[] }) => <button type="button" className="btn press" title={t('Ordnet nach Tempo und Tonart und blendet passend über')} disabled={tracks.filter((x) => !x.missing).length < 3} onClick={() => playDjMix(title, id, tracks)}><Blend size={16} aria-hidden /> {t('DJ-Mix')}</button>

export function Library() {
  const entries = useAllEntries()
  const grouped = useGrouped()
  const connected = useSpotify((s) => s.connected)
  const from = useSettings((s) => s.libraryFrom)
  const own = useLibrary((s) => s.tracks.length > 0)
  const pins = useLibrary((s) => s.pins)
  const { libraryView: view, librarySort: sort, set } = useSettings()
  const [filter, setFilter] = useRouteState<string | null>('filter', null)
  const [q, setQ] = useRouteState('q', '')
  const scroller = useContext(PageScroll)
  const grid = useColumns(156, 18)
  const playlists = useLibrary((s) => s.playlists)
  const { go } = useUi.getState()
  const folders = useMemo(() => [...new Set(playlists.flatMap((p) => (p.folder ? [p.folder] : [])))].sort(), [playlists])
  const [folder, setFolder] = useRouteState<string | null>('folder', null)
  const list = useMemo(() => {
    const inFolder = folder ? new Set(playlists.filter((p) => p.folder === folder).map((p) => String(p.id))) : null
    return sortEntries(entries.filter((e) => (!filter || e.kind === filter) && (!inFolder || (e.kind === 'playlist' && inFolder.has(e.id))) && (!q || score(q, e.title, e.sub))), sort, pins, grouped)
  }, [entries, filter, q, sort, pins, folder, playlists, grouped])
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 pt-3 pb-5">
        <h1 className="h1 mr-auto">{t('Bibliothek')}</h1>
        {connected && (own || from !== 'all') && <Segment label={t('Quelle der Bibliothek')} value={from} onChange={(libraryFrom) => set({ libraryFrom })} options={[{ value: 'all', label: t('Alle') }, { value: 'local', label: t('Lokal') }, { value: 'spotify', label: 'Spotify' }]} />}
        <Menu trigger={<button type="button" className="btn btn-small press"><FolderPlus size={16} aria-hidden /> {t('Hinzufügen')}</button>} items={createItems()} />
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Chips label={t('Bibliothek filtern')} value={filter} onChange={setFilter} clearable options={[{ value: 'playlist', label: t('Playlists') }, { value: 'album', label: t('Alben') }, { value: 'artist', label: t('Interpreten') }, { value: 'podcast', label: t('Podcasts') }, { value: 'book', label: t('Hörbücher') }]} />
        <ListSearch value={q} onChange={setQ} />
        <Select className="!w-[190px]" label={t('Sortieren')} value={sort} onChange={(v) => set({ librarySort: v })} options={[{ value: 'recent', label: t('Zuletzt hinzugefügt') }, { value: 'name', label: t('Name') }, { value: 'artist', label: t('Interpret') }]} />
        <span className="flex">
          <IconButton label={t('Liste')} aria-pressed={view === 'list'} onClick={() => set({ libraryView: 'list' })}><List size={18} /></IconButton>
          <IconButton label={t('Raster')} aria-pressed={view === 'grid'} onClick={() => set({ libraryView: 'grid' })}><Grid2x2 size={17} /></IconButton>
        </span>
      </div>
      {folders.length > 0 && <div className="mb-5"><Chips label={t('Ordner')} value={folder} onChange={setFolder} clearable options={folders.map((f) => ({ value: f, label: f }))} /></div>}
      {!list.length && <Empty title={q || filter ? t('Nichts gefunden') : t('Die Bibliothek ist leer')} text={q || filter ? t('Ändere Filter oder Suchbegriff.') : t('Binde einen Musikordner ein oder abonniere einen Podcast.')}><button type="button" className="btn btn-primary press" onClick={() => void pickFolder()}>{t('Musikordner einbinden')}</button></Empty>}
      <Swap id={`${filter ?? ''}${view}`} order={['playlist', 'album', 'artist', 'podcast', 'book'].indexOf(filter ?? '') + (view === 'grid' ? 0.5 : 0)}>
      {view === 'grid' ? (
        <div ref={grid.ref}>
          <VirtualRows
            count={Math.ceil(list.length / grid.cols)}
            height={grid.width + 72}
            scroller={scroller}
            keyOf={(r) => `${grid.cols}:${r}`}
            render={(r) => (
              <div className="grid gap-[18px]" style={{ gridTemplateColumns: `repeat(${grid.cols}, minmax(0, 1fr))`, ['--w' as string]: `${grid.width}px` }}>
                {list.slice(r * grid.cols, (r + 1) * grid.cols).map((e) => <Card key={`${e.kind}:${e.id}`} title={e.title} sub={e.sub} badge={grouped && e.foreign ? 'Spotify' : undefined} art={<span className="block aspect-square [&_.cover]:!h-full">{e.art}</span>} onOpen={() => go(e.view, e.view === 'liked' ? undefined : e.id)} onPlay={e.play} onMenu={e.menu ? (ev) => openMenu(ev, e.menu!()) : undefined} />)}
              </div>
            )}
          />
        </div>
      ) : (
        <VirtualRows
          count={list.length}
          height={60}
          scroller={scroller}
          keyOf={(i) => `${list[i]!.kind}:${list[i]!.id}`}
          render={(i) => {
            const e = list[i]!
            return (
              <button type="button" className="lib-row !mx-0 !h-[60px] !w-full !grid-cols-[48px_minmax(0,1fr)_auto]" onClick={() => go(e.view, e.view === 'liked' ? undefined : e.id)} onDoubleClick={e.play} onContextMenu={(ev) => e.menu && openMenu(ev, e.menu())}>
                <span className="h-12 w-12">{e.art}</span>
                <span className="min-w-0"><span className="clip block font-semibold">{e.title}</span><span className="sub flex min-w-0 items-center gap-1">{grouped && e.foreign && <FromSpotify />}<span className="clip">{e.sub}</span></span></span>
                <span className="sub">{isPinned(pins, e) ? t('Angeheftet') : Number.isFinite(e.at) && e.at > 0 ? date(e.at) : ''}</span>
              </button>
            )
          }}
        />
      )}
      </Swap>
    </>
  )
}

/** Beide Quellen auf einer Seite. Es spielt immer eine am Stück, deshalb steht dazwischen ein Umschalter statt einer gemischten Liste. */
export function Liked() {
  const connected = useSpotify((s) => s.connected)
  const remote = useSpotify((s) => s.likedTotal)
  const local = useLibrary((s) => s.liked.length)
  const from = useSettings((s) => s.libraryFrom)
  const [side, setSide] = useRouteState<'local' | 'spotify'>('side', from === 'all' ? (remote > local ? 'spotify' : 'local') : from)
  const own = useLibrary((s) => s.tracks.length > 0)
  if (!connected) return <LocalLiked />
  if (!own) return <LikedPage />
  return (
    <>
      <div className="pt-3"><Segment label={t('Quelle')} value={side} onChange={setSide} options={[{ value: 'local', label: t('Lokal') }, { value: 'spotify', label: 'Spotify' }]} /></div>
      <Swap id={side} order={side === 'local' ? 0 : 1}>{side === 'local' ? <LocalLiked /> : <LikedPage />}</Swap>
    </>
  )
}

function LocalLiked() {
  const liked = useLibrary((s) => s.liked)
  const [genre, setGenre] = useRouteState('genre', 'all')
  const [span, setSpan] = useRouteState<'all' | 'week' | 'month' | 'year'>('span', 'all')
  const genres = useMemo(() => [...new Set(liked.flatMap((x) => (x.genre ? [x.genre] : [])))].sort(), [liked])
  const rows = useMemo<Row[]>(() => {
    const since = { all: 0, week: 7, month: 31, year: 366 }[span]
    const min = since ? Date.now() - since * 86400000 : 0
    return liked.filter((x) => (genre === 'all' || x.genre === genre) && x.likedAt! >= min).map((track) => ({ key: track.id, track, added: track.likedAt! }))
  }, [liked, genre, span])
  const list = rows.map((r) => r.track)
  const play = (i?: number, sh?: boolean) => (list.length === liked.length ? playLiked(i, sh) : player.play({ kind: 'liked', id: 'liked', title: t('Lieblingssongs') }, list, i, sh))
  return (
    <>
      <Head art={<LikedCover />} kind={t('Sammlung')} title={t('Lieblingssongs')} meta={liked.length ? <span>{count(liked.length, 'Titel', 'Titel')}, {longDuration(total(liked))} {t('Zuletzt: {x}', { x: liked[0]!.title })}</span> : null}>
        {liked.length > 0 && (
          <>
            <PlayAll kind="liked" id="liked" onPlay={() => play()} />
            <ShuffleButton onClick={() => play(undefined, true)} />
            <MixButton title={t('Lieblingssongs')} id="liked" tracks={list} />
            <span className="ml-auto flex flex-wrap gap-2.5">
              <Select className="!w-[170px]" label={t('Genre')} value={genre} onChange={setGenre} options={[{ value: 'all', label: t('Alle Genres') }, ...genres.map((g) => ({ value: g, label: g }))]} />
              <Select className="!w-[170px]" label={t('Zeitraum')} value={span} onChange={setSpan} options={[{ value: 'all', label: t('Jeder Zeitraum') }, { value: 'week', label: t('Letzte Woche') }, { value: 'month', label: t('Letzter Monat') }, { value: 'year', label: t('Letztes Jahr') }]} />
            </span>
          </>
        )}
      </Head>
      {rows.length ? <TrackTable label={t('Lieblingssongs')} rows={rows} showAdded onPlay={(i) => play(i)} /> : <Empty title={liked.length ? t('Kein Titel passt zu diesem Filter') : t('Noch keine Lieblingssongs')} text={liked.length ? t('Wähle ein anderes Genre oder einen längeren Zeitraum.') : t('Das Herz neben einem Titel legt ihn hier ab.')} />}
    </>
  )
}

export function PlaylistView({ id }: { id: string }) {
  const p = useLibrary((s) => s.playlists.find((x) => String(x.id) === id))
  const byId = useLibrary((s) => s.byId)
  const [q, setQ] = useRouteState('q', '')
  const [suggested, setSuggested] = useState<Track[]>([])
  useVisit('playlist', id)
  const all = useMemo(() => (p ? playlistTracks(p, byId) : []), [p, byId])
  const rows = useMemo<Row[]>(() => all.filter((r) => !q || score(q, r.track.title, r.track.artist, r.track.album)).map((r) => ({ key: r.item.id, track: r.track, added: r.item.addedAt })), [all, q])
  const { playing } = useRunning('playlist', id)
  useEffect(() => {
    const seed = all[0]?.track
    const have = new Set(all.map((r) => r.track.id))
    setSuggested(seed ? similar(seed, useLibrary.getState().music, 20).filter((x) => !have.has(x.id)).slice(0, 5) : useLibrary.getState().music.slice(0, 5))
  }, [all])
  if (!p) return <Empty title={t('Playlist nicht gefunden')} text={t('Sie wurde gelöscht.')} />
  const tracks = all.map((r) => r.track)
  const covers = tracks.map((x) => x.cover)
  const share = async () => {
    const body = ['#EXTM3U', `#PLAYLIST:${p.name}`, ...tracks.filter((x) => x.source === 'local').flatMap((x) => [`#EXTINF:${Math.round(x.durationMs / 1000)},${x.artist} - ${x.title}`, x.uri])].join('\n')
    try {
      if (await saveText(body, `${p.name}.m3u8`, 'm3u8')) toast({ text: t('Als M3U8 gespeichert. Enthalten sind nur Pfade zu lokalen Dateien.') })
    } catch (e) {
      toast({ text: message(e), tone: 'error' })
    }
  }
  return (
    <>
      <CompactHead art={<Collage ids={covers} name={p.name} className="h-9 w-9" />} title={p.name} playing={playing} onPlay={() => (playing ? player.toggle() : playPlaylist(p))} />
      <Head art={<Collage ids={covers} name={p.name} size={384} />} kind={[p.rules ? t('Intelligente Playlist') : t('Playlist'), p.folder].filter(Boolean).join(' · ')} title={p.name} text={p.description || undefined} meta={<span>{count(tracks.length, 'Titel', 'Titel')}{tracks.length > 0 && `, ${longDuration(total(tracks))}`}</span>}>
        <PlayAll kind="playlist" id={id} disabled={!tracks.length} onPlay={() => playPlaylist(p)} />
        <ShuffleButton disabled={!tracks.length} onClick={() => playPlaylist(p, undefined, true)} />
        <MixButton title={p.name} id={id} tracks={tracks} />
        {!!p.rules && <IconButton label={t('Regeln ändern')} onClick={() => useDialog.getState().open({ kind: 'smart', playlist: p })}><ListFilter size={17} /></IconButton>}
        <IconButton label={t('Bearbeiten')} onClick={() => useDialog.getState().open({ kind: 'playlist', playlist: p, tracks: [] })}><Pencil size={17} /></IconButton>
        <IconButton label={t('Als Datei teilen')} disabled={!tracks.some((x) => x.source === 'local')} onClick={() => void share()}><Share2 size={17} /></IconButton>
        <Menu align="start" trigger={<button type="button" className="icon-btn press" aria-label={t('Mehr')}><MoreHorizontal size={20} aria-hidden /></button>} items={playlistEntries(p)} />
        {tracks.length > 0 && <ListSearch value={q} onChange={setQ} />}
      </Head>
      {rows.length > 0 && (
        <TrackTable
          label={p.name}
          rows={rows}
          showAdded
          onPlay={(i) => playPlaylist(p, all.findIndex((r) => r.item.id === rows[i]!.key))}
          onRemove={p.rules ? undefined : (r) => void removeFromPlaylist(p, r.map((x) => Number(x.key)))}
          onReorder={q || p.rules ? undefined : (from, to) => {
            const items = [...p.items]
            const [m] = items.splice(from, 1)
            items.splice(to, 0, m!)
            useLibrary.setState({ playlists: useLibrary.getState().playlists.map((x) => (x.id === p.id ? { ...x, items } : x)) })
            void api.setPlaylistItems(p.id, items).catch((e) => toast({ text: message(e), tone: 'error' }))
          }}
        />
      )}
      {!rows.length && tracks.length > 0 && <Empty title={t('Nichts gefunden')} text={t('In dieser Playlist kommt „{x}“ nicht vor.', { x: q })} />}
      {!!p.rules && !tracks.length && <Empty title={t('Gerade passt kein Titel')} text={t('Sobald ein Titel die Regeln erfüllt, erscheint er hier von selbst.')}><button type="button" className="btn press" onClick={() => useDialog.getState().open({ kind: 'smart', playlist: p })}>{t('Regeln ändern')}</button></Empty>}
      {!q && !p.rules && suggested.length > 0 && (
        <Section title={tracks.length ? t('Passt dazu') : t('Womit fängst du an?')}>
          <p className="sub mb-3">{tracks.length ? t('Aus deiner Bibliothek, verglichen nach Genre, Tempo und Tonart.') : t('Vorschläge aus deiner Bibliothek.')}</p>
          {suggested.map((x) => (
            <div key={x.id} className="track-row !grid-cols-[40px_minmax(0,1fr)_auto]">
              <Cover id={x.cover} name={x.title} className="h-10 w-10" />
              <span className="min-w-0"><span className="clip block font-semibold">{x.title}</span><span className="sub clip block">{x.artist}</span></span>
              <button type="button" className="btn btn-small press" onClick={() => void api.setPlaylistItems(p.id, [...p.items, { id: 0, trackId: x.id, addedAt: Date.now() }])}><ListPlus size={15} aria-hidden /> {t('Hinzufügen')}</button>
            </div>
          ))}
        </Section>
      )}
    </>
  )
}

export function AlbumView({ id }: { id: string }) {
  const a = useLibrary((s) => s.albums.get(id))
  const artist = useLibrary((s) => (a ? s.artists.get(primaryArtist(a.artist)) : undefined))
  const { go } = useUi.getState()
  useVisit('album', id)
  if (!a) return <Empty title={t('Album nicht gefunden')} text={t('Es ist nicht mehr in der Bibliothek.')} />
  const discs = [...new Set(a.tracks.map((x) => x.discNo ?? 1))]
  const credits = [...new Map(a.tracks.flatMap((x) => x.credits).map((c) => [`${c.role}${c.name}`, c])).values()]
  const others = artist?.albums.filter((x) => x.id !== a.id) ?? []
  return (
    <>
      <Head art={<Cover id={a.cover} name={a.title} size={384} />} kind={a.type === 'single' ? t('Single') : t('Album')} title={a.title} meta={<><button type="button" className="font-semibold text-ink hover:underline" onClick={() => go('artist', primaryArtist(a.artist))}>{a.artist}</button><span>{[a.year, count(a.tracks.length, 'Titel', 'Titel'), longDuration(total(a.tracks))].filter(Boolean).join(', ')}</span></>}>
        <PlayAll kind="album" id={id} onPlay={() => playAlbum(a)} />
        <ShuffleButton onClick={() => playAlbum(a, undefined, true)} />
        {a.tracks.length === 1 && <Heart track={a.tracks[0]!} size={20} />}
        <Menu align="start" trigger={<button type="button" className="icon-btn press" aria-label={t('Mehr')}><MoreHorizontal size={20} aria-hidden /></button>} items={albumMenu(a)} />
      </Head>
      {discs.map((d) => {
        const rows = a.tracks.filter((x) => (x.discNo ?? 1) === d)
        return (
          <div key={d} className="mb-5">
            {discs.length > 1 && <p className="mb-1 font-semibold text-soft">{t('Datenträger {n}', { n: d })}</p>}
            <TrackTable label={a.title} numbered showAlbum={false} rows={rows.map((track) => ({ key: track.id, track }))} onPlay={(i) => playAlbum(a, a.tracks.indexOf(rows[i]!))} />
          </div>
        )
      })}
      {credits.length > 0 && <Section title={t('Mitwirkende')}><dl className="grid max-w-[620px] grid-cols-[180px_1fr] gap-y-2 text-soft">{credits.map((c) => <div key={c.role + c.name} className="contents"><dt>{t(c.role)}</dt><dd className="text-ink">{c.name}</dd></div>)}</dl></Section>}
      {others.length > 0 && <Section title={t('Mehr von {x}', { x: a.artist })}><div className="shelf">{others.map((x) => <Card key={x.id} title={x.title} sub={String(x.year ?? '')} art={<Cover id={x.cover} name={x.title} size={384} />} onOpen={() => go('album', x.id)} onPlay={() => playAlbum(x)} />)}</div></Section>}
    </>
  )
}

export function ArtistView({ id }: { id: string }) {
  const a = useLibrary((s) => s.artists.get(id))
  const artists = useLibrary((s) => s.artists)
  const pins = useLibrary((s) => s.pins)
  const [plays, setPlays] = useState<Map<number, number>>(new Map())
  const [open, setOpen] = useRouteState('open', false)
  const { go } = useUi.getState()
  useVisit('artist', id)
  useEffect(() => {
    let gone = false
    void api.plays(0, Date.now() + 1000).then((list) => {
      if (gone) return
      const m = new Map<number, number>()
      for (const x of list) m.set(x.trackId, (m.get(x.trackId) ?? 0) + 1)
      setPlays(m)
    })
    return () => {
      gone = true
    }
  }, [id])
  const top = useMemo(() => [...(a?.tracks ?? [])].sort((x, y) => (plays.get(y.id) ?? 0) - (plays.get(x.id) ?? 0) || Number(!!y.likedAt) - Number(!!x.likedAt)), [a, plays])
  const near = useMemo(() => {
    if (!a) return []
    const mine = new Set(a.tracks.map((x) => x.genre))
    return [...artists.values()].filter((x) => x.id !== id && x.tracks.some((y) => y.genre && mine.has(y.genre))).slice(0, 10)
  }, [a, artists, id])
  if (!a) return <Empty title={t('Interpret nicht gefunden')} text={t('Zu diesem Namen gibt es keine Titel mehr.')} />
  const shown = open ? top : top.slice(0, 5)
  const pin = { kind: 'artist', id }
  return (
    <>
      <header className="artist-head">
        <div className="art">{a.cover ? <Cover id={a.cover} name={a.name} size={768} className="!h-full !w-full !rounded-none" eager /> : <div className="h-full bg-[linear-gradient(140deg,var(--light),var(--second))]" />}</div>
        <p className="mb-2 text-[0.8125rem] font-semibold text-soft">{t('Interpret')}</p>
        <h1 className="text-[clamp(2.25rem,6vw,4.5rem)] leading-none font-extrabold tracking-[-0.045em]">{a.name}</h1>
        <p className="mt-4 text-soft">{count(a.tracks.length, 'Titel', 'Titel')}, {count(a.albums.length, 'Veröffentlichung', 'Veröffentlichungen')}</p>
      </header>
      <div className="flex flex-wrap items-center gap-2.5 pb-5">
        <PlayAll kind="artist" id={id} onPlay={() => player.play({ kind: 'artist', id, title: a.name }, top)} />
        <ShuffleButton onClick={() => player.play({ kind: 'artist', id, title: a.name }, top, undefined, true)} />
        <button type="button" className="btn press" aria-pressed={isPinned(pins, pin)} onClick={() => pinEntry(pin).run()}>{isPinned(pins, pin) ? t('Folge ich') : t('Folgen')}</button>
      </div>
      <Section title={plays.size ? t('Von dir am meisten gehört') : t('Titel')} action={top.length > 5 && <More label={open ? t('Weniger') : t('Mehr')} onClick={() => setOpen(!open)} />}>
        <TrackTable label={a.name} rows={shown.map((track) => ({ key: track.id, track }))} onPlay={(i) => player.play({ kind: 'artist', id, title: a.name }, top, i)} />
      </Section>
      <Section title={t('Diskografie')}><div className="grid-cards">{a.albums.map((x) => <Card key={x.id} title={x.title} sub={[x.year, x.type === 'single' ? t('Single') : t('Album')].filter(Boolean).join(', ')} art={<Cover id={x.cover} name={x.title} size={384} />} onOpen={() => go('album', x.id)} onPlay={() => playAlbum(x)} onMenu={(e) => openMenu(e, albumMenu(x))} />)}</div></Section>
      {near.length > 0 && <Section title={t('Gleiches Genre in deiner Bibliothek')}><div className="shelf">{near.map((x) => <Card key={x.id} title={x.name} sub={count(x.tracks.length, 'Titel', 'Titel')} art={<Cover id={x.cover} name={x.name} size={384} round />} onOpen={() => go('artist', x.id)} />)}</div></Section>}
    </>
  )
}

export function Radio({ id }: { id: string }) {
  const seed = useLibrary((s) => s.byId.get(Number(id)))
  const music = useLibrary((s) => s.music)
  const list = useMemo(() => (seed ? [seed, ...similar(seed, music, 40)] : []), [seed, music])
  const [view, setView] = useRouteState<'all' | 'same'>('view', 'all')
  if (!seed) return <Empty title={t('Ausgangstitel nicht gefunden')} text={t('Er ist nicht mehr in der Bibliothek.')} />
  const shown = view === 'same' ? list.filter((x) => x.genre === seed.genre) : list
  return (
    <>
      <Head art={<Cover id={seed.cover} name={seed.title} size={384} />} kind={t('Ähnliches hören')} title={seed.title} text={t('Eine Auswahl aus deiner Bibliothek, berechnet auf diesem Gerät aus Genre, Tempo, Tonart, Interpret und Jahr.')} meta={<span>{count(shown.length, 'Titel', 'Titel')}</span>}>
        <PlayAll kind="radio" id={id} onPlay={() => player.play({ kind: 'radio', id, title: t('Ähnlich wie {x}', { x: seed.title }) }, shown)} />
        <button type="button" className="btn press" onClick={() => void api.createPlaylist(t('Ähnlich wie {x}', { x: seed.title }), shown.map((x) => x.id)).then((n) => useUi.getState().go('playlist', String(n)))}>{t('Als Playlist sichern')}</button>
        {seed.genre && <span className="ml-auto"><Segment label={t('Umfang')} value={view} onChange={setView} options={[{ value: 'all', label: t('Alle') }, { value: 'same', label: seed.genre }]} /></span>}
      </Head>
      {shown.length > 1 ? <TrackTable label={t('Ähnliche Titel')} rows={shown.map((track) => ({ key: track.id, track }))} onPlay={(i) => player.play({ kind: 'radio', id, title: t('Ähnlich wie {x}', { x: seed.title }) }, shown, i)} /> : <Empty title={t('Noch zu wenig Vergleichbares')} text={t('Sobald mehr Titel mit Genre oder analysiertem Tempo in der Bibliothek sind, füllt sich diese Seite.')} />}
    </>
  )
}
