import { Copy, ExternalLink, MonitorSpeaker, MoreHorizontal, Search, Unplug } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { PauseGlyph, PlayGlyph } from '@/components/glyphs'
import { Art, contextRoute, linkItem, LoadMore, Names, openSpotify, SpCard, SpHeart, SpTracks, SpTransport, usePaged } from '@/components/SpotifyParts'
import { SeekBar } from '@/components/Transport'
import { Field, Menu } from '@/components/ui'
import { api, message } from '@/lib/api'
import { count } from '@/lib/format'
import { t } from '@/lib/i18n'
import { ticker } from '@/lib/ticker'
import { useSeek } from '@/shell/SpotifyBar'
import { useSettings } from '@/state/settings'
import { connect, disconnect, loadLibrary, read, remember, remembered, spotify, useSpotify, type Page, type SpAlbum, type SpArtist, type SpPlaylist, type SpTrack } from '@/state/spotify'
import { toast } from '@/state/toast'
import { useRouteState } from '@/state/ui'
import { Empty, Section } from './bits'

const REDIRECT = 'http://127.0.0.1:8000/callback'
const oops = (e: unknown) => void toast({ text: message(e), tone: 'error' })
const songs = (n: number) => count(n, 'Titel', 'Titel')
const year = (a: SpAlbum) => a.release_date?.slice(0, 4) ?? ''
const size = (p: SpPlaylist) => p.items?.total ?? p.tracks?.total

/** Einzelnes Objekt mit Zwischenspeicher. */
function useItem<T>(path: string) {
  const [state, setState] = useState<{ path: string; data?: T; error?: unknown }>({ path: '' })
  const [round, setRound] = useState(0)
  useEffect(() => {
    if (remembered(path)) return
    let gone = false
    read<T>(path).then((data) => { remember(path, data); if (!gone) setState({ path, data }) }, (error: unknown) => !gone && setState({ path, error }))
    return () => {
      gone = true
    }
  }, [path, round])
  return { data: remembered<T>(path) ?? (state.path === path ? state.data : undefined), error: state.path === path ? state.error : undefined, retry: () => setRound((x) => x + 1) }
}

const Failed = ({ error, retry }: { error: unknown; retry: () => void }) => <Empty title={t('Spotify antwortet nicht wie erwartet')} text={message(error)}><button type="button" className="btn press" onClick={retry}>{t('Erneut laden')}</button></Empty>
const Waiting = () => <div className="grid gap-2 pt-6" aria-busy="true">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-14" />)}</div>

export default function SpotifyView({ id }: { id: string }) {
  const connected = useSpotify((s) => s.connected)
  const problem = useSpotify((s) => s.problem)
  if (!connected) return <Login />
  const cut = id.indexOf(':')
  const [kind, key] = cut < 0 ? [id, ''] : [id.slice(0, cut), id.slice(cut + 1)]
  const page: Record<string, () => ReactNode> = {
    playlist: () => <PlaylistPage id={key} />, album: () => <AlbumPage id={key} />, artist: () => <ArtistPage id={key} />,
    liked: () => <LikedPage />, search: () => <SearchPage />, now: () => <NowPage />, devices: () => <Devices />,
  }
  return (
    <>
      {problem && kind !== 'devices' && <p className="sheet mt-3 !py-3" role="status">{problem}</p>}
      {(page[kind] ?? (() => <Overview />))()}
    </>
  )
}

function Login() {
  const { spotifyId, set } = useSettings()
  const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await connect(spotifyId)
      set({ librarySource: 'spotify' })
      toast({ text: t('Mit Spotify verbunden') })
    } catch (err) {
      oops(err)
    } finally {
      setBusy(false)
    }
  }
  const step = (n: number, title: string, body: ReactNode) => (
    <li className="grid grid-cols-[28px_minmax(0,1fr)] gap-3 py-3"><span className="grid h-7 w-7 place-items-center rounded-full bg-tile text-[0.8125rem] font-bold tnum">{n}</span><div><p className="font-semibold">{title}</p><div className="mt-1 text-soft">{body}</div></div></li>
  )
  return (
    <div className="max-w-[640px]">
      <h1 className="h1 pt-3">{t('Mit Spotify anmelden')}</h1>
      <p className="mt-2 text-soft">{t('Danach findest du deine Playlists, Alben und Lieblingssongs hier und hörst sie direkt in Remixtify. Du brauchst Spotify Premium.')}</p>
      <form className="sheet mt-5 !py-4" onSubmit={(e) => void submit(e)}>
        <h2 className="h2">{t('Einmal einrichten')}</h2>
        <p className="sub mt-1">{t('Spotify verlangt für jede eigene App einen Schlüssel, die Client-ID. Das dauert ein paar Minuten und ist nur einmal nötig.')}</p>
        <ol className="mt-1 mb-3">
          {step(1, t('App bei Spotify anlegen'), <><p>{t('Melde dich im Entwicklerbereich mit deinem Spotify-Konto an und wähle „Create app“. Name und Beschreibung sind frei wählbar.')}</p><button type="button" className="btn btn-small press mt-2" onClick={() => void api.openLink('https://developer.spotify.com/dashboard').catch(oops)}><ExternalLink size={15} aria-hidden /> {t('Entwicklerbereich öffnen')}</button></>)}
          {step(2, t('Diese Adresse als Redirect URI eintragen'), <><p>{t('Fragt Spotify nach Schnittstellen, wähle „Web API“ und „Web Playback SDK“. Dann speichern.')}</p><span className="mt-2 flex flex-wrap items-center gap-2"><code data-selectable className="rounded-lg bg-tile px-2.5 py-1.5 text-[0.8125rem] text-ink select-text">{REDIRECT}</code><button type="button" className="btn btn-small press" onClick={() => void navigator.clipboard.writeText(REDIRECT).then(() => toast({ text: t('Kopiert') }), oops)}><Copy size={14} aria-hidden /> {t('Kopieren')}</button></span></>)}
          {step(3, t('Client-ID hier einfügen'), t('Sie steht auf der Seite deiner neuen App. Das Client Secret brauchst du nicht.'))}
        </ol>
        <Field label={t('Client-ID')}>{(id) => <input id={id} className="field" value={spotifyId} spellCheck={false} autoComplete="off" placeholder={t('32 Zeichen')} onChange={(e) => set({ spotifyId: e.target.value.trim() })} />}</Field>
        <button type="submit" className="btn btn-primary press" disabled={busy || !spotifyId}>{busy ? t('Warte auf den Browser') : t('Im Browser anmelden')}</button>
        <p className="sub mt-3">{t('Dein Passwort gibst du nur bei Spotify ein. Remixtify speichert die Anmeldung in der Windows-Anmeldeinformationsverwaltung.')}</p>
      </form>
    </div>
  )
}

function SearchField({ initial = '' }: { initial?: string }) {
  const [q, setQ] = useState(initial)
  return (
    <form role="search" className="max-w-[480px] flex-1" onSubmit={(e) => { e.preventDefault(); if (q.trim()) openSpotify('search', { q: q.trim() }) }}>
      <label className="searchbar"><Search size={16} aria-hidden /><span className="sr">{t('Auf Spotify suchen')}</span><input value={q} placeholder={t('Auf Spotify suchen')} onChange={(e) => setQ(e.target.value)} /></label>
    </form>
  )
}

function Overview() {
  const { me, playlists, albums, artists, likedTotal, libraryError, now } = useSpotify()
  const recent = usePaged<{ track: SpTrack; played_at: string }>('/me/player/recently-played?limit=30')
  const heard = [...new Map(recent.items.map((x) => [x.track.uri, x.track])).values()].slice(0, 6)
  if (libraryError) return <Failed error={libraryError} retry={() => void loadLibrary()} />
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 pt-3 pb-5">
        <h1 className="h1 mr-3">{me?.display_name ? t('Musik von {x}', { x: me.display_name }) : 'Spotify'}</h1>
        <SearchField />
        <Menu trigger={<button type="button" className="icon-btn press" aria-label={t('Mehr')}><MoreHorizontal size={20} aria-hidden /></button>} items={[
          ...(now ? [{ label: t('Aktueller Titel'), run: () => openSpotify('now') }] : []),
          { label: t('Bibliothek neu laden'), run: () => void loadLibrary() },
          { label: t('Andere Geräte'), icon: <MonitorSpeaker size={16} aria-hidden />, run: () => openSpotify('devices') },
          'line',
          { label: t('Von Spotify abmelden'), icon: <Unplug size={16} aria-hidden />, danger: true, run: () => void disconnect().catch(oops) },
        ]} />
      </div>
      <button type="button" className="press flex w-full max-w-[480px] items-center justify-between rounded-[var(--r-m)] bg-tile px-5 py-4 text-left hover:bg-tile-hover" onClick={() => openSpotify('liked')}><span><span className="block font-semibold">{t('Lieblingssongs')}</span><span className="sub">{songs(likedTotal)}</span></span><SpArrow /></button>
      {playlists.length > 0 && <Section title={t('Playlists')}><div className="sp-grid">{playlists.map((p) => <SpCard key={p.id} title={p.name} sub={p.owner?.display_name ?? t('Playlist')} images={p.images} uri={p.uri} onOpen={() => openSpotify(`playlist:${p.id}`)} />)}</div></Section>}
      {heard.length > 0 && <Section title={t('Zuletzt gehört')}><SpTracks label={t('Zuletzt gehört')} tracks={heard} onPlay={(i) => void spotify.play({ uris: heard.slice(i).map((x) => x.uri) })} /></Section>}
      {albums.length > 0 && <Section title={t('Alben')}><div className="sp-grid">{albums.map((a) => <AlbumCard key={a.id} album={a} />)}</div></Section>}
      {artists.length > 0 && <Section title={t('Interpreten')}><div className="sp-grid">{artists.map((a) => <SpCard key={a.id} round title={a.name} sub={t('Interpret')} images={a.images} uri={a.uri} onOpen={() => openSpotify(`artist:${a.id}`)} />)}</div></Section>}
      <Source />
    </>
  )
}

const SpArrow = () => <span aria-hidden className="text-soft">›</span>
const Source = () => <p className="sub pt-8">{t('Musik, Cover und Titeldaten stammen von Spotify.')}</p>
const AlbumCard = ({ album: a, sub }: { album: SpAlbum; sub?: string }) => <SpCard title={a.name} sub={sub ?? a.artists.map((x) => x.name).join(', ')} images={a.images} uri={a.uri} onOpen={() => openSpotify(`album:${a.id}`)} />

function Top({ images, name, kind, meta, text, uri, round, onPlay, onShuffle }: { images?: SpAlbum['images'] | null; name: string; kind: string; meta: ReactNode; text?: string | null; uri?: string; round?: boolean; onPlay: () => void; onShuffle?: () => void }) {
  const here = useSpotify((s) => s.active && !!uri && s.now?.context === uri)
  const playing = useSpotify((s) => !!s.now?.playing) && here
  return (
    <>
      <header className="flex flex-wrap items-end gap-6 pt-4 pb-6">
        {images !== undefined && <Art images={images} name={name} size={300} round={round} className="h-[200px] w-[200px] shrink-0" />}
        <div className="min-w-[240px] flex-1">
          <p className="mb-2 text-[0.8125rem] font-semibold text-soft">{kind}</p>
          <h1 className="text-[clamp(1.75rem,3.6vw,3.25rem)] leading-[1.06] font-bold tracking-[-0.035em] text-balance">{name}</h1>
          {text && <p className="mt-3 max-w-[64ch] text-soft">{text}</p>}
          <div className="mt-3 text-soft">{meta}</div>
        </div>
      </header>
      <div className="mb-5 flex flex-wrap items-center gap-2.5">
        <button type="button" className="btn btn-primary press" onClick={here ? spotify.toggle : onPlay}>{playing ? <PauseGlyph size={18} /> : <PlayGlyph size={18} />} {playing ? t('Pause') : t('Wiedergeben')}</button>
        {onShuffle && <button type="button" className="btn press" onClick={onShuffle}>{t('Zufällig')}</button>}
        {uri && <button type="button" className="btn press" onClick={() => linkItem(uri).run()}><ExternalLink size={15} aria-hidden /> {t('In Spotify öffnen')}</button>}
      </div>
    </>
  )
}

/** Beschreibungen kommen als HTML mit Links, angezeigt wird nur der Text. */
const plain = (html?: string | null) => (html ? (new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '') : '')

const pickRow = (v: Page<{ item?: SpTrack | null; track?: SpTrack | null }>): Page<SpTrack> => ({ ...v, items: v.items.map((x) => x?.item ?? x?.track ?? null) })

function PlaylistPage({ id }: { id: string }) {
  const { data: p, error, retry } = useItem<SpPlaylist>(`/playlists/${id}`)
  const list = usePaged<SpTrack>(`/playlists/${id}/items?limit=50`, pickRow as never)
  if (error) return <Failed error={error} retry={retry} />
  if (!p) return <Waiting />
  const total = size(p) ?? list.total
  return (
    <>
      <Top images={p.images} name={p.name} kind={t('Playlist')} text={plain(p.description)} uri={p.uri} meta={[p.owner?.display_name, total ? songs(total) : ''].filter(Boolean).join(', ')} onPlay={() => void spotify.play({ context: p.uri, shuffle: false })} onShuffle={() => void spotify.play({ context: p.uri, shuffle: true })} />
      {list.error && !list.items.length ? <Empty title={t('Titelliste nicht verfügbar')} text={t('Spotify gibt die Titel dieser Playlist nicht an andere Apps weiter. Abspielen kannst du sie trotzdem.')} /> : list.loading ? <Waiting /> : (
        <SpTracks label={p.name} tracks={list.items} onPlay={(i) => void spotify.play({ context: p.uri, uri: list.items[i]!.uri })} />
      )}
      <More list={list} />
      <Source />
    </>
  )
}

function More({ list }: { list: { items: unknown[]; done: boolean; error: unknown; more: () => void; retry: () => unknown } }) {
  if (list.done || !list.items.length) return null
  if (list.error) return <div className="py-4"><button type="button" className="btn press" onClick={() => list.retry()}>{t('Weitere Titel laden')}</button></div>
  return <LoadMore onSeen={list.more} />
}

function LikedPage() {
  const list = usePaged<SpTrack>('/me/tracks?limit=50', pickRow as never)
  if (list.error && !list.items.length) return <Failed error={list.error} retry={() => list.retry()} />
  const from = (i: number) => void spotify.play({ uris: list.items.slice(i, i + 300).map((x) => x.uri), shuffle: false })
  const mixed = () => {
    const uris = list.items.map((x) => x.uri)
    for (let i = uris.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[uris[i], uris[j]] = [uris[j]!, uris[i]!]
    }
    void spotify.play({ uris: uris.slice(0, 300), shuffle: false })
  }
  return (
    <>
      <Top name={t('Lieblingssongs')} kind="Spotify" meta={songs(list.total)} onPlay={() => from(0)} onShuffle={mixed} />
      {list.loading ? <Waiting /> : list.items.length ? <SpTracks label={t('Lieblingssongs')} tracks={list.items} onPlay={from} /> : <Empty title={t('Noch keine Lieblingssongs')} text={t('Markiere Titel mit dem Herz, dann erscheinen sie hier und in Spotify.')} />}
      <More list={list} />
      <Source />
    </>
  )
}

function AlbumPage({ id }: { id: string }) {
  const { data: a, error, retry } = useItem<SpAlbum>(`/albums/${id}`)
  const list = usePaged<SpTrack>(`/albums/${id}/tracks?limit=50`)
  if (error) return <Failed error={error} retry={retry} />
  if (!a) return <Waiting />
  return (
    <>
      <Top images={a.images} name={a.name} kind={a.album_type === 'single' ? t('Single') : t('Album')} uri={a.uri} meta={<><Names artists={a.artists} className="font-semibold text-ink" /><span className="block">{[year(a), songs(a.total_tracks ?? list.total)].filter(Boolean).join(', ')}</span></>} onPlay={() => void spotify.play({ context: a.uri, shuffle: false })} onShuffle={() => void spotify.play({ context: a.uri, shuffle: true })} />
      {list.error && !list.items.length ? <Failed error={list.error} retry={() => list.retry()} /> : list.loading ? <Waiting /> : <SpTracks label={a.name} album={false} covers={false} tracks={list.items} onPlay={(i) => void spotify.play({ context: a.uri, uri: list.items[i]!.uri })} />}
      <More list={list} />
      <Source />
    </>
  )
}

function ArtistPage({ id }: { id: string }) {
  const { data: a, error, retry } = useItem<SpArtist>(`/artists/${id}`)
  const list = usePaged<SpAlbum>(`/artists/${id}/albums?include_groups=album,single`)
  if (error) return <Failed error={error} retry={retry} />
  if (!a) return <Waiting />
  return (
    <>
      <Top round images={a.images} name={a.name} kind={t('Interpret')} uri={a.uri} meta={list.total ? count(list.total, 'Veröffentlichung', 'Veröffentlichungen') : ''} onPlay={() => void spotify.play({ context: a.uri })} />
      {list.items.length > 0 && <div className="sp-grid">{list.items.map((x) => <AlbumCard key={x.id} album={x} sub={[x.album_type === 'single' ? t('Single') : t('Album'), year(x)].filter(Boolean).join(', ')} />)}</div>}
      <More list={list} />
      <Source />
    </>
  )
}

interface Hits { tracks?: Page<SpTrack>; albums?: Page<SpAlbum>; artists?: Page<SpArtist>; playlists?: Page<SpPlaylist> }
const real = <T,>(p?: Page<T>) => (p?.items ?? []).filter((x): x is T => !!x)

function SearchPage() {
  const [q] = useRouteState('q', '')
  const { data, error, retry } = useItem<Hits>(`/search?${new URLSearchParams({ q, type: 'track,album,artist,playlist', limit: '10' })}`)
  const [tracks, albums, artists, playlists] = [real(data?.tracks), real(data?.albums), real(data?.artists), real(data?.playlists)]
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 pt-3 pb-3"><h1 className="h1 mr-3">{t('Suche auf Spotify')}</h1><SearchField key={q} initial={q} /></div>
      {error ? <Failed error={error} retry={retry} /> : !data ? <Waiting /> : !tracks.length && !albums.length && !artists.length && !playlists.length ? <Empty title={t('Kein Treffer für „{x}“', { x: q })} text={t('Prüfe die Schreibweise oder suche nach etwas anderem.')} /> : (
        <>
          {tracks.length > 0 && <Section title={t('Titel')}><SpTracks label={t('Titel')} tracks={tracks} onPlay={(i) => void spotify.play({ uris: tracks.slice(i).map((x) => x.uri) })} /></Section>}
          {artists.length > 0 && <Section title={t('Interpreten')}><div className="sp-grid">{artists.map((a) => <SpCard key={a.id} round title={a.name} sub={t('Interpret')} images={a.images} uri={a.uri} onOpen={() => openSpotify(`artist:${a.id}`)} />)}</div></Section>}
          {albums.length > 0 && <Section title={t('Alben')}><div className="sp-grid">{albums.map((a) => <AlbumCard key={a.id} album={a} />)}</div></Section>}
          {playlists.length > 0 && <Section title={t('Playlists')}><div className="sp-grid">{playlists.map((p) => <SpCard key={p.id} title={p.name} sub={p.owner?.display_name ?? t('Playlist')} images={p.images} uri={p.uri} onOpen={() => openSpotify(`playlist:${p.id}`)} />)}</div></Section>}
        </>
      )}
      <Source />
    </>
  )
}

function NowPage() {
  const now = useSpotify((s) => s.now)
  const active = useSpotify((s) => s.active)
  const source = useSeek(now?.durationMs ?? 0)
  if (!now || !active) return <Empty title={t('Gerade spielt nichts von Spotify')} text={t('Starte einen Titel aus deiner Bibliothek.')}><button type="button" className="btn btn-primary press" onClick={() => openSpotify()}>{t('Zur Bibliothek')}</button></Empty>
  const from = contextRoute(now.context)
  return (
    <div className="grid items-center gap-10 pt-6 min-[1100px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Art images={now.images} name={now.album.name} size={640} className="mx-auto aspect-square w-full max-w-[min(480px,58vh)]" />
      <div className="mx-auto w-full max-w-[520px]">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1"><h1 className="text-[2rem] leading-tight font-bold tracking-tight text-balance">{now.name}</h1><Names artists={now.artists} className="mt-1 block text-[1.0625rem] text-soft" /><button type="button" className="clip mt-0.5 block max-w-full text-soft hover:text-ink hover:underline" onClick={() => openSpotify(`album:${now.album.id}`)}>{now.album.name}</button></div>
          <SpHeart size={22} />
        </div>
        <div className="mt-6"><SeekBar source={source} /></div>
        <div className="mt-3"><SpTransport size="l" /></div>
        {now.next.length > 0 && <Section title={t('Als Nächstes')}>{now.next.map((x, i) => <p key={`${i}:${x.uri}`} className="py-1.5"><span className="clip block font-semibold">{x.name}</span><span className="sub clip block">{x.artists}</span></p>)}</Section>}
        <div className="mt-5 flex flex-wrap gap-2.5">{from && <button type="button" className="btn btn-small press" onClick={() => openSpotify(from)}>{t('Zur Quelle')}</button>}<button type="button" className="btn btn-small press" onClick={() => linkItem(now.uri).run()}><ExternalLink size={14} aria-hidden /> {t('In Spotify öffnen')}</button></div>
      </div>
    </div>
  )
}

interface Dev { id: string | null; name: string; type: string; is_active: boolean; is_restricted: boolean }

function Devices() {
  const [list, setList] = useState<Dev[] | null>(null)
  const [error, setError] = useState<unknown>(null)
  const refresh = useCallback(async () => {
    try {
      setList((await read<{ devices: Dev[] }>('/me/player/devices')).devices)
      setError(null)
    } catch (e) {
      setError(e)
    }
  }, [])
  useEffect(() => {
    void refresh()
    // Abfragen kosten Kontingent, deshalb selten und nie im Hintergrund.
    const id = setInterval(() => !ticker.paused && void refresh(), 8000)
    return () => clearInterval(id)
  }, [refresh])
  const move = async (d: Dev) => {
    try {
      await api.spotifyControl('transfer', { device: d.id, play: true })
      setTimeout(() => void refresh(), 500)
    } catch (e) {
      oops(e)
    }
  }
  return (
    <div className="max-w-[640px]">
      <h1 className="h1 pt-3">{t('Andere Geräte')}</h1>
      <p className="mt-2 mb-5 text-soft">{t('Wähle, wo Spotify weiterspielt. „Remixtify“ ist dieser PC.')}</p>
      {error ? <Failed error={error} retry={() => void refresh()} /> : !list ? <Waiting /> : (
        <div className="sheet">
          {list.map((d) => <button key={d.id ?? d.name} type="button" className="menu-item !min-h-[48px] w-full text-left" disabled={d.is_restricted || !d.id} onClick={() => void move(d)}><MonitorSpeaker size={18} aria-hidden style={{ color: d.is_active ? 'var(--action)' : undefined }} /><span className="flex-1 font-semibold">{d.name}</span><span className="sub">{d.is_active ? t('Aktiv') : d.type}</span></button>)}
          {!list.length && <p className="py-3 text-soft">{t('Kein Gerät gefunden.')}</p>}
        </div>
      )}
    </div>
  )
}
