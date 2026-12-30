import { X } from 'lucide-react'
import { useEffect, useMemo, type ReactNode } from 'react'
import { Collage, Cover } from '@/components/Cover'
import { LoadMore, openSpotify, usePaged } from '@/components/SpotifyParts'
import { TrackTable, type Row } from '@/components/TrackTable'
import { Chips, Swap } from '@/components/ui'
import { PRESETS } from '@/lib/color'
import { count } from '@/lib/format'
import { t } from '@/lib/i18n'
import type { Playlist, Track } from '@/lib/types'
import { openTrack, playAlbum, playPlaylist } from '@/state/actions'
import { blend, useLocalBadge, useSpotifySearch, type AnyAlbum, type AnyArtist } from '@/state/find'
import { playlistTracks, rank, score, useLibrary, type Album, type Artist } from '@/state/library'
import { player } from '@/state/session'
import { useSettings } from '@/state/settings'
import { guest, picture, spotify, useSpotify, type Page, type SpTrack } from '@/state/spotify'
import { useRoute, useRouteState, useUi } from '@/state/ui'
import { Card, Empty, Section } from './bits'

const TONES = Object.values(PRESETS)

export default function Search() {
  const route = useRoute()
  const q = ((route.state.q as string | undefined) ?? '').trim()
  const [filter, setFilter] = useRouteState('filter', 'all')
  const [genre, setGenre] = useRouteState<string | null>('genre', null)
  const lib = useLibrary()
  const { searches, set } = useSettings()
  const { remember } = useUi.getState()

  useEffect(() => {
    if (q.length < 2) return
    // Erst nach einer Pause merken, sonst landet jeder Zwischenstand im Verlauf.
    const id = setTimeout(() => {
      const s = useSettings.getState().searches
      if (s[0] !== q) set({ searches: [q, ...s.filter((x) => x !== q && !q.startsWith(x))].slice(0, 8) })
    }, 1500)
    return () => clearTimeout(id)
  }, [q, set])

  const r = useMemo(() => {
    if (!q) return null
    return {
      tracks: rank(lib.music, q, (x) => [x.title, x.artist, x.album, x.genre], 100),
      artists: rank(lib.artists.values(), q, (x) => [x.name], 12),
      albums: rank(lib.albums.values(), q, (x) => [x.title, x.artist], 12),
      playlists: rank(lib.playlists, q, (x) => [x.name, x.description], 12),
      episodes: rank(lib.episodes, q, (x) => [x.title, x.album, x.description], 12),
      books: rank(lib.books.values(), q, (x) => [x.title, x.artist], 12),
    }
  }, [q, lib])

  const genres = useMemo(() => {
    const m = new Map<string, { n: number; cover: string | null }>()
    for (const x of lib.music) {
      if (!x.genre) continue
      const g = m.get(x.genre) ?? { n: 0, cover: null }
      g.n++
      g.cover ??= x.cover
      m.set(x.genre, g)
    }
    return [...m.entries()].sort((a, b) => b[1].n - a[1].n)
  }, [lib.music])

  if (!r) {
    const list = genre ? lib.music.filter((x) => x.genre === genre) : []
    return (
      <div className="page-swap">
        <h1 className="h1 pt-3 pb-5">{genre ?? t('Entdecken')}</h1>
        {genre ? (
          <>
            <button type="button" className="btn btn-small press mb-4" onClick={() => setGenre(null)}>{t('Alle Genres')}</button>
            <TrackTable label={genre} rows={list.map((track) => ({ key: track.id, track }))} onPlay={(i) => player.play({ kind: 'genre', id: genre, title: genre }, list, i)} />
          </>
        ) : (
          <>
            {searches.length > 0 && (
              <section className="mb-7 max-w-[560px]">
                <div className="mb-1 flex items-center justify-between"><h2 className="h2">{t('Letzte Suchen')}</h2><button type="button" className="press px-2 py-1 text-[0.8125rem] font-semibold text-soft hover:text-ink" onClick={() => set({ searches: [] })}>{t('Alle löschen')}</button></div>
                {searches.map((s) => (
                  <div key={s} className="flex items-center rounded-xl hover:bg-tile">
                    <button type="button" className="clip h-11 flex-1 px-3 text-left font-medium" onClick={() => remember({ q: s })}>{s}</button>
                    <button type="button" className="icon-btn" aria-label={t('„{x}“ löschen', { x: s })} onClick={() => set({ searches: searches.filter((x) => x !== s) })}><X size={15} aria-hidden /></button>
                  </div>
                ))}
              </section>
            )}
            <h2 className="h2 mb-3">{t('Genres in deiner Bibliothek')}</h2>
            {genres.length ? (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3.5">
                {genres.map(([g, v], i) => {
                  const c = TONES[i % TONES.length]!
                  return <button key={g} type="button" className="genre press" style={{ background: `linear-gradient(140deg, ${c.light}, ${c.second})` }} onClick={() => setGenre(g)}><span className="block max-w-[75%]">{g}</span><span className="sub font-medium">{count(v.n, 'Titel', 'Titel')}</span><Cover id={v.cover} name={g} size={192} /></button>
                })}
              </div>
            ) : (
              <Empty title={t('Noch keine Genres')} text={t('Genres kommen aus den Tags deiner Dateien.')} />
            )}
          </>
        )}
      </div>
    )
  }

  return <Results key={q} q={q} own={r} filter={filter} setFilter={setFilter} />
}

type Own = { tracks: Track[]; artists: Artist[]; albums: Album[]; playlists: Playlist[]; episodes: Track[]; books: Album[] }
interface Tile { key: string; title: string; sub: string; badge?: string; round?: boolean; cover: string | null; art?: ReactNode; open: () => void; play?: () => void; rank: number }

const pickTracks = (v: { tracks: Page<SpTrack> }) => v.tracks

function Results({ q, own, filter, setFilter }: { q: string; own: Own; filter: string; setFilter: (v: string) => void }) {
  const byId = useLibrary((s) => s.byId)
  const connected = useSpotify((s) => s.connected)
  const badge = useLocalBadge()
  const sp = useSpotifySearch(q)
  const long = usePaged<SpTrack>(filter === 'tracks' && connected && q.length > 1 ? `/search?${new URLSearchParams({ q, type: 'track', limit: '10' })}` : null, pickTracks as never)
  const { go } = useUi.getState()

  const rows = useMemo<Row[]>(() => {
    const foreign = filter === 'tracks' && long.items.length ? long.items.map(guest) : sp.tracks
    return blend(own.tracks, foreign, q, (x) => [x.title, x.artist]).map(({ x, local }) => ({ key: x.id, track: x, badge: local ? badge : undefined }))
  }, [own.tracks, sp.tracks, long.items, filter, q, badge])
  const mine = (local: boolean) => (local ? badge : undefined)

  const artists = blend<AnyArtist>(own.artists.map((local) => ({ local })), sp.artists.map((remote) => ({ remote })), q, (x) => [(x.local ?? x.remote)!.name, '']).map(({ x, local, rank }): Tile => x.local
    ? { key: x.local.id, title: x.local.name, sub: count(x.local.tracks.length, 'Titel', 'Titel'), badge: mine(local), round: true, cover: x.local.cover, open: () => go('artist', x.local.id), play: () => player.play({ kind: 'artist', id: x.local.id, title: x.local.name }, x.local.tracks), rank }
    : { key: x.remote.uri, title: x.remote.name, sub: t('Interpret'), round: true, cover: picture(x.remote.images), open: () => openSpotify(`artist:${x.remote.id}`), play: () => void spotify.play({ context: x.remote.uri }), rank })
  const albums = blend<AnyAlbum>(own.albums.map((local) => ({ local })), sp.albums.map((remote) => ({ remote })), q, (x) => (x.local ? [x.local.title, x.local.artist] : [x.remote.name, x.remote.artists[0]?.name ?? ''])).map(({ x, local, rank }): Tile => x.local
    ? { key: x.local.id, title: x.local.title, sub: x.local.artist, badge: mine(local), cover: x.local.cover, open: () => go('album', x.local.id), play: () => playAlbum(x.local), rank }
    : { key: x.remote.uri, title: x.remote.name, sub: x.remote.artists.map((a) => a.name).join(', '), cover: picture(x.remote.images), open: () => openSpotify(`album:${x.remote.id}`), play: () => void spotify.play({ context: x.remote.uri }), rank })
  const playlists: Tile[] = [
    ...own.playlists.map((x): Tile => ({ key: String(x.id), title: x.name, sub: count(x.items.length, 'Titel', 'Titel'), badge, cover: null, art: <Collage ids={playlistTracks(x, byId).map((y) => y.track.cover)} name={x.name} size={384} />, open: () => go('playlist', String(x.id)), play: () => playPlaylist(x), rank: score(q, x.name) })),
    ...sp.playlists.map((x, i): Tile => ({ key: x.uri, title: x.name, sub: x.owner?.display_name ?? t('Playlist'), cover: picture(x.images), open: () => openSpotify(`playlist:${x.id}`), play: () => void spotify.play({ context: x.uri }), rank: 60 - i * 6 })),
  ]
  const spoken = own.episodes.length + own.books.length
  const none = !rows.length && !artists.length && !albums.length && !playlists.length && !spoken
  const show = (k: string) => filter === 'all' || filter === k
  const play = (i: number) => player.play({ kind: 'search', id: q, title: t('Suche nach „{x}“', { x: q }) }, rows.map((x) => x.track), i)

  const lead = rows[0]?.track
  const best = [
    artists[0] && { ...artists[0], sub: t('Interpret'), rank: score(q, artists[0].title) + 1 },
    lead && { key: `t${lead.id}`, title: lead.title, sub: `${t('Titel')}, ${lead.artist}`, badge: rows[0]!.badge, cover: lead.cover, open: () => openTrack(lead), play: () => play(0), rank: score(q, lead.title, lead.artist) } as Tile,
    albums[0] && { ...albums[0], sub: `${t('Album')}, ${albums[0].sub}`, rank: score(q, albums[0].title, albums[0].sub) - 1 },
    playlists[0] && { ...playlists[0], sub: t('Playlist'), rank: score(q, playlists[0].title) - 1 },
  ].filter((x): x is Tile => !!x).sort((a, b) => b.rank - a.rank)[0]
  const shelf = (title: string, list: Tile[]) => list.length > 0 && <Section title={title}><div className="shelf">{list.map((x) => <Card key={x.key} title={x.title} sub={x.sub} badge={x.badge} art={x.art ?? <Cover id={x.cover} name={x.title} round={x.round} size={384} />} onOpen={x.open} onPlay={x.play} />)}</div></Section>
  const top = filter === 'tracks' ? rows : rows.slice(0, 5)
  return (
    <div className="page-swap">
      <div className="pt-3 pb-5"><Chips label={t('Ergebnisse filtern')} value={filter} onChange={(v) => setFilter(v ?? 'all')} options={[{ value: 'all', label: t('Alle') }, { value: 'tracks', label: t('Titel') }, { value: 'artists', label: t('Interpreten') }, { value: 'albums', label: t('Alben') }, { value: 'playlists', label: t('Playlists') }, { value: 'spoken', label: t('Gesprochenes') }]} /></div>
      {sp.error && <p className="sheet !py-3" role="status">{t('Spotify antwortet gerade nicht, zu sehen sind nur lokale Treffer.')} {t(sp.error)}</p>}
      {none && (sp.busy ? <div className="skeleton h-64" aria-busy="true" /> : <Empty title={t('Kein Treffer für „{x}“', { x: q })} text={connected ? t('Gesucht wurde in deiner Bibliothek und auf Spotify.') : t('Gesucht wird in deiner Bibliothek: Titel, Interpreten, Alben, Playlists, Podcasts und Hörbücher.')} />)}
      <Swap id={filter} order={['all', 'tracks', 'artists', 'albums', 'playlists', 'spoken'].indexOf(filter)}>
      {filter === 'all' && best && (
        <div className="grid grid-cols-1 gap-6 min-[1020px]:grid-cols-[minmax(260px,2fr)_3fr]">
          <section>
            <h2 className="h2 mb-2.5">{t('Top-Treffer')}</h2>
            <div className="relative flex h-[248px] flex-col justify-between rounded-[var(--r-l)] bg-tile p-5 hover:bg-tile-hover">
              <span className="block h-24 w-24 [&_.cover]:h-full [&_.cover]:w-full">{best.art ?? <Cover id={best.cover} name={best.title} round={best.round} size={192} />}</span>
              <button type="button" className="stretch text-left" onClick={best.open}><span className="line-clamp-2 block text-[1.75rem] leading-tight font-bold tracking-tight">{best.title}</span><span className="flex items-center gap-1.5 text-soft">{best.badge && <span className="tag">{best.badge}</span>}<span className="clip">{best.sub}</span></span></button>
              {best.play && <button type="button" className="btn btn-primary press !absolute right-5 bottom-5 z-[1]" onClick={best.play}>{t('Wiedergeben')}</button>}
            </div>
          </section>
          {top.length > 0 && <section className="min-w-0"><h2 className="h2 mb-2.5">{t('Titel')}</h2><TrackTable label={t('Titel')} showAlbum={false} rows={top} onPlay={play} /></section>}
        </div>
      )}
      {filter === 'tracks' && top.length > 0 && <><TrackTable label={t('Titel')} rows={top} onPlay={play} />{long.items.length > 0 && !long.done && long.items.length < 200 && <LoadMore onSeen={long.more} />}</>}
      {show('artists') && shelf(t('Interpreten'), artists)}
      {show('albums') && shelf(t('Alben'), albums)}
      {show('playlists') && shelf(t('Playlists'), playlists)}
      {show('spoken') && shelf(t('Folgen'), own.episodes.map((x) => ({ key: String(x.id), title: x.title, sub: x.album, cover: x.cover, open: () => go('episode', String(x.id)), rank: 0 })))}
      {show('spoken') && shelf(t('Hörbücher'), own.books.map((x) => ({ key: x.id, title: x.title, sub: x.artist, cover: x.cover, open: () => go('book', x.id), rank: 0 })))}
      </Swap>
    </div>
  )
}
