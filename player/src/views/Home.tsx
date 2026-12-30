import { Dices, FolderPlus, Podcast, Radio, Sunset } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Collage, Cover, LikedCover } from '@/components/Cover'
import { PlayGlyph } from '@/components/glyphs'
import { Heart } from '@/components/Transport'
import { Chips, Segment, Swap } from '@/components/ui'
import { coverUrl } from '@/lib/api'
import { useTint } from '@/lib/tint'
import { count } from '@/lib/format'
import { SceneRenderer } from '@/lib/gl'
import { t } from '@/lib/i18n'
import { levels, useLevels } from '@/lib/levels'
import { quality } from '@/lib/theme'
import { ticker } from '@/lib/ticker'
import { BANDS } from '@/looks'
import { pickFolder } from '@/shell/import'
import { useLibraryEntries, useSpotifyEntries } from '@/shell/Sidebar'
import { albumMenu, playAlbum, playlistEntries, playPlaylist, useDialog, openAlbum, openArtist, openTrack, trackMenu } from '@/state/actions'
import { playlistTracks, primaryArtist, useLibrary } from '@/state/library'
import { openMenu } from '@/state/menu'
import { since, usePlays, useTops } from '@/state/plays'
import { picture, renew, spotify, useSpotify } from '@/state/spotify'
import type { Track } from '@/lib/types'
import { player, useCurrentTrack, useSession } from '@/state/session'
import { useSettings } from '@/state/settings'
import { useRouteState, useUi } from '@/state/ui'
import { Card, Empty, More, Section, useRunning } from './bits'

export function greeting(hour: number): string {
  if (hour < 5) return 'Gute Nacht'
  if (hour < 11) return 'Guten Morgen'
  if (hour < 18) return 'Guten Tag'
  return 'Guten Abend'
}

/** Lichtring mit 64 Strichen. Zwei Sinuskurven über 7 und 11 Sekunden verformen ihn, Bass weitet ihn. */
function Orb({ cover }: { cover: string | null }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const playing = useSession((s) => s.playing)
  useEffect(() => {
    const el = canvas.current!
    const g = el.getContext('2d')!
    const S = 212
    const dpr = Math.min(2, window.devicePixelRatio)
    el.width = el.height = S * dpr
    let time = 3
    let bass = 0
    let beat = 0
    const c = S / 2
    const img = new Image()
    const url = coverUrl(cover, 192)
    if (url) img.src = url
    const paint = (_: number, dt: number) => {
      time += dt / 1000
      bass += ((playing ? levels.value.bass : 0) - bass) * Math.min(1, dt / 90)
      const dj = quality().dj && playing
      beat = dj ? Math.max(levels.value.beat, beat * Math.exp(-dt / 190)) : 0
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, S, S)
      g.strokeStyle = 'rgb(190 180 255 / .30)'
      g.lineWidth = 1.2
      g.beginPath()
      g.arc(c, c, 104, 0, 7)
      g.stroke()
      g.lineWidth = 3
      g.lineCap = 'round'
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2 - Math.PI / 2
        const v = playing ? levels.value.bands[Math.min(47, Math.abs(i - 32) + 3)]! : 0
        const r = 88 + v * (dj ? 15 : 9)
        g.strokeStyle = `rgb(178 160 255 / ${0.28 + v * 0.6})`
        g.beginPath()
        g.moveTo(c + 86 * Math.cos(a), c + 86 * Math.sin(a))
        g.lineTo(c + r * Math.cos(a), c + r * Math.sin(a))
        g.stroke()
      }
      const s1 = Math.sin((time * Math.PI * 2) / 7)
      const s2 = Math.sin((time * Math.PI * 2) / 11)
      const ring = (base: number) => {
        g.beginPath()
        for (let i = 0; i <= 120; i++) {
          const a = (i / 120) * Math.PI * 2
          const r = base + 5 * s1 * Math.sin(2 * a + time * 0.12) + 4 * s2 * Math.sin(3 * a - time * 0.2) + beat * 7 + (dj ? bass * 7 * Math.sin(5 * a + time * 2.4) : 0) + 5 * Math.exp(-14 * (1 - Math.cos(a + 0.85 + s2 * 0.3))) * (1.6 + bass) + bass * (dj ? 9 : 5)
          const [x, y] = [c + r * Math.cos(a), c + r * Math.sin(a)]
          if (i) g.lineTo(x, y)
          else g.moveTo(x, y)
        }
        g.closePath()
      }
      g.save()
      ring(52)
      g.clip()
      if (img.complete && img.naturalWidth) g.drawImage(img, c - 66 - beat * 5, c - 66 - beat * 5, 132 + beat * 10, 132 + beat * 10)
      else {
        g.fillStyle = '#353d75'
        g.fillRect(0, 0, S, S)
      }
      g.restore()
      const grad = g.createLinearGradient(c - 60, c + 40, c + 60, c - 40)
      grad.addColorStop(0, '#9ce9ff')
      grad.addColorStop(0.5, '#b3a8ff')
      grad.addColorStop(1, '#ffa6d6')
      ring(60)
      g.strokeStyle = grad
      g.lineWidth = 17
      g.lineJoin = 'round'
      g.stroke()
    }
    img.onload = () => paint(0, 0)
    paint(0, 0)
    if (quality().reduced) return
    return ticker.add(paint, { fps: playing ? 60 : 30, decorative: true })
  }, [cover, playing])
  return <canvas ref={canvas} className="hero-orb" width={212} height={212} aria-hidden />
}

function HeroScene() {
  const ref = useRef<HTMLCanvasElement>(null)
  const playing = useSession((s) => s.playing)
  const scene = useRef<SceneRenderer | null>(null)
  useEffect(() => {
    let o: IntersectionObserver | undefined
    // Die Szene zu übersetzen dauert einige Bilder. Das geschieht erst, wenn der Seitenwechsel vorbei ist.
    const id = setTimeout(() => {
      const s = new SceneRenderer(ref.current!, { scale: 0.6, fps: 30, reactive: true })
      s.show('bands', BANDS)
      scene.current = s
      // Außerhalb des sichtbaren Bereichs rechnet die Szene nicht weiter.
      o = new IntersectionObserver(([e]) => (e!.isIntersecting ? s.start() : s.pause()))
      o.observe(ref.current!)
      ref.current!.style.opacity = '1'
    }, 420)
    return () => {
      clearTimeout(id)
      o?.disconnect()
      scene.current?.dispose()
      scene.current = null
    }
  }, [])
  useEffect(() => {
    if (scene.current) scene.current.still = false
  }, [playing])
  return <canvas ref={ref} className="hero-scene" aria-hidden />
}

function Hero() {
  const track = useCurrentTrack()
  const playing = useSession((s) => s.playing)
  const name = useSettings((s) => s.name)
  const { setOverlay } = useUi.getState()
  useLevels(playing)
  const hello = t(greeting(new Date().getHours()))
  return (
    <section className="hero" aria-label={t('Begrüßung')}>
      <HeroScene />
      <div className="min-w-0">
        <h1 className="clip">{name ? `${hello}, ${name}` : hello}</h1>
        <div className="mt-3 min-h-[46px]">
          {track ? (
            <>
              <button type="button" className="clip block max-w-full text-left text-[1.3125rem] leading-7 font-bold tracking-tight hover:underline" onClick={() => openTrack(track)}>{track.title}</button>
              <button type="button" className="clip block max-w-full text-left text-soft hover:text-ink hover:underline" onClick={() => openArtist(track)}>{track.artist}</button>
            </>
          ) : (
            <p className="text-soft">{t('Wähle etwas aus deiner Bibliothek oder lass dich überraschen.')}</p>
          )}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button type="button" className="btn btn-primary press min-w-[92px]" onClick={player.toggle}>{playing ? t('Pause') : t('Abspielen')}</button>
          <button type="button" className="btn press" onClick={player.surprise}><Dices size={17} strokeWidth={1.8} aria-hidden /> {t('Überrasch mich')}</button>
          {track && <Heart track={track} size={20} />}
          <button type="button" className="btn press" onClick={() => setOverlay('recap')}><Sunset size={17} strokeWidth={1.8} aria-hidden /> {t('Rückblick')}</button>
        </div>
      </div>
      <Orb cover={track?.cover ?? null} />
    </section>
  )
}

const FILTERS = ['all', 'music', 'podcasts', 'books'] as const
type Filter = (typeof FILTERS)[number]

function QuickTiles({ filter }: { filter: Filter }) {
  const own = useLibraryEntries()
  const foreign = useSpotifyEntries()
  const connected = useSpotify((s) => s.connected)
  const source = useSettings((s) => s.librarySource)
  const byId = useLibrary((s) => s.byId)
  const playlists = useLibrary((s) => s.playlists)
  const entries = useMemo(() => {
    const empty = new Set(playlists.filter((p) => !playlistTracks(p, byId).length).map((p) => String(p.id)))
    const local = own.filter((e) => e.kind !== 'playlist' || !empty.has(e.id))
    return connected ? (source === 'spotify' ? [...foreign, ...local] : [...local, ...foreign]) : local
  }, [own, foreign, connected, source, playlists, byId])
  const recents = useSettings((s) => s.recents)
  const pins = useLibrary((s) => s.pins)
  const { go } = useUi.getState()
  const list = useMemo(() => {
    const allowed = { all: null, music: ['liked', 'playlist', 'album', 'artist'], podcasts: ['podcast'], books: ['book'] }[filter]
    const pool = entries.filter((e) => !allowed || allowed.includes(e.kind))
    const at = (e: { kind: string; id: string }) => {
      if (e.kind === 'liked') return -2
      if (pins.some((p) => p.kind === e.kind && p.id === e.id)) return -1
      const i = recents.findIndex((r) => r.kind === e.kind && r.id === e.id)
      return i < 0 ? 99 : i
    }
    return [...pool].sort((a, b) => at(a) - at(b)).slice(0, 8)
  }, [entries, filter, recents, pins])
  if (list.length < 2) return null
  return (
    <div className="quick-grid mt-4">
      {list.map((e) => (
        <Tile key={`${e.view}:${e.kind}:${e.id}`} kind={e.kind} id={e.id} title={e.title} sub={connected && e.view === 'liked' ? `${t('Lokal')}, ${e.sub}` : e.sub} cover={e.cover} art={e.art} onOpen={() => go(e.view, e.kind === 'liked' && e.view === 'liked' ? undefined : e.id)} onPlay={e.play} onMenu={e.menu ? (ev) => openMenu(ev, e.menu!()) : undefined} />
      ))}
    </div>
  )
}

function Tile({ kind, id, title, sub, cover, art, onOpen, onPlay, onMenu }: { kind: string; id: string; title: string; sub: string; cover: string | null; art: React.ReactNode; onOpen: () => void; onPlay: () => void; onMenu?: (e: React.MouseEvent) => void }) {
  const { here } = useRunning(kind, id)
  const tint = useTint(cover)
  return (
    <div className="quick-tile" style={{ ['--tint' as string]: kind === 'liked' ? '#a884ff' : tint }} onContextMenu={onMenu}>
      <span className="h-12 w-12 [&_.cover]:rounded-[9px]">{art}</span>
      <button type="button" className="stretch min-w-0 pr-11 text-left" onClick={onOpen}>
        <span className="clip block font-semibold" style={{ color: here ? 'var(--action)' : undefined }}>{title}</span>
        <span className="sub clip block">{sub}</span>
      </button>
      <button type="button" className="play-main press tile-play absolute right-2.5" aria-label={t('{x} spielen', { x: title })} onClick={here ? player.toggle : onPlay}><PlayGlyph size={18} /></button>
    </div>
  )
}

interface Line { key: string; title: string; sub: string; cover: string | null; round?: boolean; open: () => void; play: () => void; menu?: (e: React.MouseEvent) => void }

/** Kompakte Zeilen statt großer Kacheln, damit beide Listen nebeneinander ohne Scrollen passen. */
function Lines({ list, numbered }: { list: Line[]; numbered?: boolean }) {
  return (
    <div className="lines">
      {list.map((x, i) => (
        <div key={x.key} className="line-row" onContextMenu={x.menu}>
          {numbered && <span className="text-center font-semibold text-faint tnum">{i + 1}</span>}
          <Cover id={x.cover} name={x.title} round={x.round} className="h-11 w-11" />
          <button type="button" className="stretch min-w-0 text-left" onClick={x.open}><span className="clip block font-semibold">{x.title}</span><span className="sub clip block">{x.sub}</span></button>
          <button type="button" className="icon-btn press relative z-[1]" aria-label={t('{x} spielen', { x: x.title })} onClick={x.play}><PlayGlyph size={18} /></button>
        </div>
      ))}
    </div>
  )
}

const ROWS = 6

/** Zuletzt und am meisten gehört, aus beiden Quellen. */
function Listening() {
  const [from] = useState(() => since(90))
  const [kind, setKind] = useRouteState<'tracks' | 'albums' | 'artists'>('best', 'tracks')
  const { list } = usePlays(from)
  const tops = useTops(list)
  const sp = useSpotify()
  const lib = useLibrary()
  const { go } = useUi.getState()
  const recent = useMemo(() => [...new Map((list ?? []).filter((x) => x.track.kind === 'music').map((x) => [x.track.id, x.track])).values()].slice(0, ROWS), [list])
  const context = { kind: 'history', id: 'home', title: t('Zuletzt gehört') }
  const song = (all: Track[]) => (x: Track, i: number): Line => ({ key: String(x.id), title: x.title, sub: x.artist, cover: x.cover, open: () => openTrack(x), play: () => player.play(context, all, i), menu: (e) => openMenu(e, trackMenu([x])) })
  const best: Line[] = {
    tracks: () => tops.tracks.slice(0, ROWS).map(song(tops.tracks)),
    albums: () => tops.albums.slice(0, ROWS).map((x): Line => ({ key: x.key, title: x.title, sub: x.sub, cover: x.cover, open: () => openAlbum(x.seed), play: () => { const own = x.seed.source === 'spotify' ? undefined : lib.albums.get(x.key); if (own) playAlbum(own); else void spotify.play({ context: x.key }) } })),
    artists: () => tops.artists.slice(0, ROWS).map((x): Line => ({ key: x.key, title: x.title, sub: t('Interpret'), cover: x.cover, round: true, open: () => (x.artistId ? go('spotify', `artist:${x.artistId}`) : go('artist', x.key)), play: () => (x.artistId ? void spotify.play({ context: x.key }) : player.play({ kind: 'artist', id: x.key, title: x.title }, lib.artists.get(x.key)?.tracks ?? [x.seed])) })),
  }[kind]()
  return (
    <>
      {recent.length > 0 && (
        <div className="duo">
          <Section title={t('Zuletzt gehört')} action={<More label={t('Verlauf')} onClick={() => go('history')} />}><Lines list={recent.map(song(recent))} /></Section>
          <Section title={t('Meistgehört')} action={<Segment label={t('Meistgehört')} value={kind} onChange={setKind} options={[{ value: 'tracks', label: t('Titel') }, { value: 'albums', label: t('Alben') }, { value: 'artists', label: t('Interpreten') }]} />}>
            <Swap id={kind} order={['tracks', 'albums', 'artists'].indexOf(kind)}><Lines list={best} numbered /></Swap>
            {tops.limited && <More label={t('Genauer mit Freigabe von Spotify')} onClick={() => void renew()} />}
          </Section>
        </div>
      )}
      {sp.connected && sp.playlists.length > 0 && <Section title={t('Playlists von Spotify')} action={<More label={t('Alle anzeigen')} onClick={() => go('spotify')} />}><div className="shelf">{sp.playlists.slice(0, 14).map((p) => <Card key={p.id} title={p.name} sub={p.owner?.display_name ?? t('Playlist')} art={<Cover id={picture(p.images)} name={p.name} size={384} />} onOpen={() => go('spotify', `playlist:${p.id}`)} onPlay={() => void spotify.play({ context: p.uri })} />)}</div></Section>}
      {sp.connected && sp.albums.length > 0 && <Section title={t('Gespeicherte Alben von Spotify')}><div className="shelf">{sp.albums.slice(0, 14).map((a) => <Card key={a.id} title={a.name} sub={a.artists.map((x) => x.name).join(', ')} art={<Cover id={picture(a.images)} name={a.name} size={384} />} onOpen={() => go('spotify', `album:${a.id}`)} onPlay={() => void spotify.play({ context: a.uri })} />)}</div></Section>}
    </>
  )
}

export default function Home() {
  const [filter, setFilter] = useRouteState<Filter>('filter', 'all')
  const { playlists: all, albums, artists, byId, feeds, episodes, books, tracks, liked } = useLibrary()
  const connected = useSpotify((s) => s.connected)
  const { go } = useUi.getState()
  const playlists = useMemo(() => all.filter((p) => playlistTracks(p, byId).length > 0), [all, byId])
  const newest = useMemo(() => [...albums.values()].sort((a, b) => b.addedAt - a.addedAt).slice(0, 14), [albums])
  const openEpisodes = useMemo(() => episodes.filter((e) => !e.finished).sort((a, b) => Number(b.positionMs > 0) - Number(a.positionMs > 0) || (b.publishedAt ?? 0) - (a.publishedAt ?? 0)).slice(0, 12), [episodes])
  const music = filter === 'all' || filter === 'music'
  return (
    <>
      <Hero />
      <div className="mt-5"><Chips label={t('Inhalte filtern')} value={filter} onChange={(v) => setFilter(v ?? 'all')} options={[{ value: 'all', label: t('Alle') }, { value: 'music', label: t('Musik') }, { value: 'podcasts', label: t('Podcasts') }, { value: 'books', label: t('Hörbücher') }]} /></div>
      <Swap id={filter} order={FILTERS.indexOf(filter)}>
      {!tracks.length && !connected && filter !== 'podcasts' && filter !== 'books' ? (
        <div className="mt-6"><Empty title={t('Hier beginnt deine Sammlung')} text={t('Binde einen Musikordner ein oder melde dich mit Spotify an.')}><button type="button" className="btn btn-primary press" onClick={() => void pickFolder()}><FolderPlus size={17} aria-hidden /> {t('Musikordner einbinden')}</button><button type="button" className="btn press" onClick={() => go('spotify')}><Radio size={17} aria-hidden /> {t('Mit Spotify anmelden')}</button></Empty></div>
      ) : (
        <QuickTiles filter={filter} />
      )}
      {music && <Listening />}
      {music && playlists.length > 0 && (
        <Section title={t('Deine Mixe')} action={<More label={t('Alle anzeigen')} onClick={() => go('library')} />}>
          <div className="shelf">
            {playlists.slice(0, 12).map((p) => {
              const rows = playlistTracks(p, byId)
              const names = [...new Set(rows.map((r) => primaryArtist(r.track.artist)))].slice(0, 3).join(', ')
              return <Card key={p.id} title={p.name} sub={names || t('Leer')} art={<Collage ids={rows.map((r) => r.track.cover)} name={p.name} size={384} />} onOpen={() => go('playlist', String(p.id))} onPlay={rows.length ? () => playPlaylist(p) : undefined} onMenu={(e) => openMenu(e, playlistEntries(p))} />
            })}
            {liked.length > 0 && <Card title={t('Lieblingssongs')} sub={count(liked.length, 'Titel', 'Titel')} art={<LikedCover />} onOpen={() => go('liked')} />}
          </div>
        </Section>
      )}
      {music && newest.length > 0 && (
        <Section title={t('Neu in der Bibliothek')}>
          <div className="shelf">{newest.map((a) => <Card key={a.id} title={a.title} sub={a.artist} art={<Cover id={a.cover} name={a.title} size={384} />} onOpen={() => go('album', a.id)} onPlay={() => playAlbum(a)} onMenu={(e) => openMenu(e, albumMenu(a))} />)}</div>
        </Section>
      )}
      {music && artists.size > 1 && (
        <Section title={t('Interpreten')}>
          <div className="shelf">{[...artists.values()].sort((a, b) => b.tracks.length - a.tracks.length).slice(0, 14).map((a) => <Card key={a.id} title={a.name} sub={count(a.tracks.length, 'Titel', 'Titel')} art={<Cover id={a.cover} name={a.name} size={384} round />} onOpen={() => go('artist', a.id)} onPlay={() => player.play({ kind: 'artist', id: a.id, title: a.name }, a.tracks)} />)}</div>
        </Section>
      )}
      {filter !== 'music' && filter !== 'books' && (openEpisodes.length > 0 || filter === 'podcasts') && (
        <Section title={t('Folgen für dich')} action={feeds.length > 0 && <More label={t('Alle Podcasts')} onClick={() => go('podcasts')} />}>
          {openEpisodes.length ? (
            <div className="shelf">{openEpisodes.map((e) => <Card key={e.id} title={e.title} sub={e.album} art={<Cover id={e.cover} name={e.album} size={384} />} onOpen={() => go('episode', String(e.id))} onPlay={() => player.play({ kind: 'podcast', id: String(e.feedId ?? e.album), title: e.album }, [e], 0)} />)}</div>
          ) : (
            <Empty title={t('Noch keine Podcasts')} text={t('Abonniere einen Feed über seine Adresse oder binde einen Ordner mit Folgen ein.')}><button type="button" className="btn btn-primary press" onClick={() => useDialog.getState().open({ kind: 'feed' })}><Podcast size={17} aria-hidden /> {t('Podcast abonnieren')}</button></Empty>
          )}
        </Section>
      )}
      {filter !== 'music' && filter !== 'podcasts' && (books.size > 0 || filter === 'books') && (
        <Section title={t('Hörbücher')}>
          {books.size ? (
            <div className="shelf">{[...books.values()].map((b) => <Card key={b.id} title={b.title} sub={b.artist} art={<Cover id={b.cover} name={b.title} size={384} />} onOpen={() => go('book', b.id)} onPlay={() => playAlbum(b)} />)}</div>
          ) : (
            <Empty title={t('Noch keine Hörbücher')} text={t('Ein Ordner pro Buch genügt. M4B-Dateien bringen ihre Kapitel mit.')}><button type="button" className="btn btn-primary press" onClick={() => void pickFolder('chapter')}><FolderPlus size={17} aria-hidden /> {t('Hörbuchordner einbinden')}</button></Empty>
          )}
        </Section>
      )}
      </Swap>
    </>
  )
}
