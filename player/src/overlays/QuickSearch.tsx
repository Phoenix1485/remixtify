import { AudioWaveform, BookOpen, Clock, CornerDownLeft, Dices, Folder, Heart, LibraryBig, MicVocal, MonitorPlay, Palette as PaletteIcon, PanelBottom, PanelRight, PictureInPicture2, Podcast, Search, Settings2, Sunset, X, type LucideIcon } from 'lucide-react'
import { Dialog as D } from 'radix-ui'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Cover } from '@/components/Cover'
import { PlayGlyph } from '@/components/glyphs'
import { api } from '@/lib/api'
import { clockTime, count } from '@/lib/format'
import { t } from '@/lib/i18n'
import type { Track } from '@/lib/types'
import { useSpotifyEntries } from '@/shell/Sidebar'
import { openAlbum, playAlbum, playPlaylist } from '@/state/actions'
import { blend, useLocalBadge, useSpotifySearch } from '@/state/find'
import { playlistTracks, rank, score, useLibrary, type Album } from '@/state/library'
import { since, usePlays } from '@/state/plays'
import { player, useCurrentTrack } from '@/state/session'
import { useSettings } from '@/state/settings'
import { picture, spotify } from '@/state/spotify'
import { useUi, type View } from '@/state/ui'
import { openSetting, SETTINGS } from '@/views/settings-index'

interface Hit { key: string; title: string; sub: string; badge?: string; cover?: string | null; round?: boolean; icon?: LucideIcon; keys?: string; detail?: string; run: () => void; play?: () => void; queue?: Track[] }
interface Group { title: string; hits: Hit[] }

const VIEWS: [View, string, LucideIcon][] = [['liked', 'Lieblingssongs', Heart], ['history', 'Verlauf', Clock], ['local', 'Lokale Dateien', Folder], ['settings', 'Einstellungen', Settings2], ['podcasts', 'Podcasts', Podcast], ['books', 'Hörbücher', BookOpen], ['library', 'Bibliothek', LibraryBig]]

const ICONS: Record<string, LucideIcon> = { darstellung: PaletteIcon }

function useActions(): Hit[] {
  const { dj, playerDock, miniOnTop, miniSquare } = useSettings()
  const track = useCurrentTrack()
  const set = useSettings.getState().set
  const { setStage, setOverlay } = useUi.getState()
  const item = (key: string, title: string, sub: string, icon: LucideIcon, run: () => void, keys?: string): Hit => ({ key: `x${key}`, title, sub, icon, run, keys })
  return [
    item('dj', dj ? t('DJ-Modus ausschalten') : t('DJ-Modus einschalten'), t('Hintergrund im Takt'), AudioWaveform, () => set({ dj: !dj })),
    item('dock', playerDock === 'right' ? t('Player nach unten') : t('Player nach rechts'), t('Position des Players'), playerDock === 'right' ? PanelBottom : PanelRight, () => set({ playerDock: playerDock === 'right' ? 'bottom' : 'right' })),
    ...(track ? [
      item('cinema', t('Kinomodus'), track.title, MonitorPlay, () => setStage('cinema'), 'F'),
      item('lyrics', t('Songtext'), track.title, MicVocal, () => setStage('lyrics'), 'L'),
    ] : []),
    item('surprise', t('Überrasch mich'), t('Zufällige Musik starten'), Dices, player.surprise),
    item('mini', t('Mini-Player'), t('Kleines Fenster öffnen'), PictureInPicture2, () => void api.miniPlayer(true, miniOnTop, miniSquare)),
    item('recap', t('Rückblick'), t('Dein Hören in Zahlen'), Sunset, () => setOverlay('recap')),
  ]
}

function useGroups(q: string): Group[] {
  const lib = useLibrary()
  const sp = useSpotifySearch(q)
  const badge = useLocalBadge()
  const entries = useSpotifyEntries()
  const recents = useSettings((s) => s.recents)
  const [from] = useState(() => since(14))
  const { list } = usePlays(from)
  const actions = useActions()
  const groups = useMemo<Group[]>(() => {
    const { go } = useUi.getState()
    const context = { kind: 'search', id: q, title: t('Suche') }
    const track = (x: Track, local: boolean): Hit => ({ key: `t${x.id}`, title: x.title, sub: x.artist, badge: local ? badge : undefined, cover: x.cover, detail: [x.album, clockTime(x.durationMs)].filter(Boolean).join(', '), run: () => player.play(context, [x], 0), queue: [x] })
    const album = (a: Album): Hit => ({ key: `a${a.id}`, title: a.title, sub: a.artist, badge, cover: a.cover, detail: count(a.tracks.length, 'Titel', 'Titel'), run: () => go(a.type === 'book' ? 'book' : 'album', a.id), play: () => playAlbum(a), queue: a.tracks })
    const page = ([view, name, icon]: (typeof VIEWS)[number]): Hit => ({ key: `v${view}`, title: t(name), sub: t('Ansicht'), icon, run: () => go(view) })
    if (!q.trim()) {
      const heard = [...new Map((list ?? []).map((x) => [x.track.id, x.track])).values()].slice(0, 5)
      const opened = recents.flatMap((r): Hit[] => {
        const own = lib.albums.get(r.id) ?? lib.books.get(r.id)
        if (own) return [album(own)]
        const e = entries.find((x) => x.kind === r.kind && x.id === r.id)
        return e ? [{ key: `s${e.id}`, title: e.title, sub: e.sub, cover: e.picture, round: e.kind === 'artist', run: () => go('spotify', e.id), play: e.play }] : []
      }).slice(0, 4)
      return [
        { title: t('Zuletzt gehört'), hits: heard.map((x) => track(x, false)) },
        { title: t('Zuletzt geöffnet'), hits: opened },
        { title: t('Aktionen'), hits: actions },
      ]
    }
    const songs = blend(rank(lib.music, q, (x) => [x.title, x.artist, x.album], 6), sp.tracks, q, (x) => [x.title, x.artist]).slice(0, 6).map(({ x, local }) => track(x, local))
    const artists: Hit[] = [
      ...rank(lib.artists.values(), q, (x) => [x.name], 2).map((x): Hit => ({ key: `r${x.id}`, title: x.name, sub: count(x.tracks.length, 'Titel', 'Titel'), badge, cover: x.cover, round: true, run: () => go('artist', x.id), play: () => player.play({ kind: 'artist', id: x.id, title: x.name }, x.tracks), queue: x.tracks })),
      ...sp.artists.slice(0, 3).map((x): Hit => ({ key: x.uri, title: x.name, sub: t('Interpret'), cover: picture(x.images), round: true, run: () => go('spotify', `artist:${x.id}`), play: () => void spotify.play({ context: x.uri }) })),
    ].slice(0, 3)
    const albums = [
      ...rank(lib.albums.values(), q, (x) => [x.title, x.artist], 2).map(album),
      ...sp.albums.slice(0, 3).map((x): Hit => ({ key: x.uri, title: x.name, sub: x.artists.map((a) => a.name).join(', '), cover: picture(x.images), detail: [x.release_date?.slice(0, 4), x.total_tracks && count(x.total_tracks, 'Titel', 'Titel')].filter(Boolean).join(', '), run: () => go('spotify', `album:${x.id}`), play: () => void spotify.play({ context: x.uri }) })),
    ].slice(0, 4)
    const playlists = [
      ...rank(lib.playlists, q, (x) => [x.name], 2).map((x): Hit => {
        const rows = playlistTracks(x, lib.byId).map((r) => r.track)
        return { key: `p${x.id}`, title: x.name, sub: count(rows.length, 'Titel', 'Titel'), badge, cover: rows[0]?.cover ?? null, run: () => go('playlist', String(x.id)), play: () => playPlaylist(x), queue: rows }
      }),
      ...sp.playlists.slice(0, 3).map((x): Hit => ({ key: x.uri, title: x.name, sub: x.owner?.display_name ?? t('Playlist'), cover: picture(x.images), run: () => go('spotify', `playlist:${x.id}`), play: () => void spotify.play({ context: x.uri }) })),
    ].slice(0, 3)
    const spoken = [
      ...rank(lib.feeds, q, (x) => [x.title, x.author], 2).map((f): Hit => ({ key: `f${f.id}`, title: f.title, sub: t('Podcast'), cover: f.cover, run: () => go('feed', String(f.id)) })),
      ...rank(lib.episodes, q, (x) => [x.title, x.album], 2).map((x) => track(x, true)),
      ...rank(lib.books.values(), q, (x) => [x.title, x.artist], 2).map(album),
    ]
    // Passt ein Interpret genau, steht seine Gruppe vor den Titeln.
    const named = artists[0] && score(q, artists[0].title) >= 100
    const first: Group[] = [{ title: t('Titel'), hits: songs }, { title: t('Interpreten'), hits: artists }]
    return [
      ...(named ? first.reverse() : first),
      { title: t('Alben'), hits: albums },
      { title: t('Playlists'), hits: playlists },
      { title: t('Gesprochenes'), hits: spoken },
      { title: t('Aktionen'), hits: [...rank(actions, q, (x) => [x.title], 3), ...rank(VIEWS, q, (v) => [t(v[1])], 2).map(page)] },
      { title: t('Einstellungen'), hits: rank(SETTINGS, q, (x) => [t(x.title)], 3).map((x): Hit => ({ key: `e${x.section}${x.title}`, title: t(x.title), sub: t(x.name), icon: ICONS[x.section] ?? Settings2, run: () => openSetting(x) })) },
      { title: t('Mehr'), hits: [{ key: 'all', title: t('Alle Ergebnisse für „{x}“', { x: q.trim() }), sub: t('Suche öffnen'), icon: Search, run: () => go('search', undefined, { q: q.trim() }) }] },
    ]
  }, [lib, q, recents, sp.tracks, sp.artists, sp.albums, sp.playlists, badge, entries, list, actions])
  return groups.filter((g) => g.hits.length)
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

function Mark({ hit, className }: { hit: Hit; className: string }) {
  const Icon = hit.icon
  return Icon ? <span className={`quick-icon ${className}`}><Icon size={className.includes('h-10') ? 18 : 40} strokeWidth={1.7} aria-hidden /></span> : <Cover id={hit.cover} name={hit.title} round={hit.round} size={className.includes('h-10') ? 96 : 384} className={className} />
}

function Palette({ close }: { close: () => void }) {
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)
  const groups = useGroups(q)
  const rows = groups.flatMap((g) => g.hits)
  const list = useRef<HTMLDivElement>(null)
  const index = Math.min(at, rows.length - 1)
  const chosen = rows[index]
  // Der Zeiger wählt erst nach einer echten Bewegung, sonst springt die Auswahl beim Nachladen unter ihn.
  const moved = useRef(false)
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [index])
  const run = (f: () => void) => {
    close()
    f()
  }
  const enqueue = (h: Hit) => h.queue && run(() => player.enqueue(h.queue!))
  let n = -1
  return (
    <>
      <div className="quick-field">
        <Search size={20} aria-hidden />
        <input
          autoFocus
          role="combobox"
          aria-expanded
          aria-controls="quick-list"
          aria-activedescendant={chosen ? `quick-${index}` : undefined}
          aria-label={t('Schnellsuche')}
          placeholder={t('Was möchtest du hören?')}
          value={q}
          onChange={(e) => { setQ(e.target.value); setAt(0); moved.current = false }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              if (rows.length) setAt((index + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length)
            } else if (e.key === 'Enter' && chosen) {
              e.preventDefault()
              if (e.ctrlKey || e.metaKey) enqueue(chosen)
              else if (e.shiftKey && chosen.play) run(chosen.play)
              else run(chosen.run)
            }
          }}
        />
        {q ? <button type="button" className="icon-btn !h-8 !w-8" aria-label={t('Eingabe löschen')} onClick={() => { setQ(''); setAt(0) }}><X size={16} aria-hidden /></button> : <span className="kbd">Esc</span>}
      </div>
      <div className="quick-body">
        <div ref={list} id="quick-list" role="listbox" aria-label={t('Treffer')} className="quick-list" onPointerMove={() => (moved.current = true)}>
          {q.trim() && rows.every((h) => h.key === 'all') && <p className="px-3 pt-4 pb-2 text-soft">{t('Kein Treffer für „{x}“', { x: q.trim() })}</p>}
          {groups.map((g) => (
            <div key={g.title} role="group" aria-label={g.title}>
              <p className="menu-label">{g.title}</p>
              {g.hits.map((h) => {
                const i = ++n
                return (
                  <button key={h.key} id={`quick-${i}`} type="button" role="option" aria-selected={i === index} tabIndex={-1} className="quick-row" onPointerMove={() => i !== index && setAt(i)} onPointerEnter={() => moved.current && setAt(i)} onClick={() => run(h.run)}>
                    <Mark hit={h} className="h-10 w-10" />
                    <span className="min-w-0"><span className="clip block font-semibold">{h.title}</span><span className="sub flex min-w-0 items-center gap-1.5">{h.badge && <span className="tag">{h.badge}</span>}<span className="clip">{h.sub}</span></span></span>
                    {h.keys ? <span className="kbd">{h.keys}</span> : <CornerDownLeft size={15} aria-hidden className="quick-go" />}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
        {chosen && (
          <aside className="quick-side" aria-hidden>
            <div key={chosen.key} className="quick-preview">
              <Mark hit={chosen} className="h-[168px] w-[168px]" />
              <p className="mt-4 line-clamp-2 text-[1.125rem] leading-snug font-bold tracking-tight">{chosen.title}</p>
              <p className="mt-1 flex items-center justify-center gap-1.5 text-soft">{chosen.badge && <span className="tag">{chosen.badge}</span>}<span className="line-clamp-2">{chosen.sub}</span></p>
              {chosen.detail && <p className="sub mt-1 line-clamp-2">{chosen.detail}</p>}
            </div>
            <div className="grid gap-2">
              <button type="button" tabIndex={-1} className="btn btn-primary press justify-center" onClick={() => run(chosen.run)}>{chosen.queue?.length === 1 && !chosen.play ? <><PlayGlyph size={17} /> {t('Wiedergeben')}</> : chosen.icon ? t('Ausführen') : t('Öffnen')}</button>
              {chosen.play && <button type="button" tabIndex={-1} className="btn press justify-center" onClick={() => run(chosen.play!)}><PlayGlyph size={17} /> {t('Wiedergeben')}</button>}
              {chosen.queue?.length === 1 && <button type="button" tabIndex={-1} className="btn press justify-center" onClick={() => run(() => openAlbum(chosen.queue![0]!))}>{t('Zum Album')}</button>}
            </div>
          </aside>
        )}
      </div>
      <div className="quick-foot">
        <span><span className="kbd">↑↓</span> {t('Auswählen')}</span>
        <span><span className="kbd">Enter</span> {t('Öffnen')}</span>
        {chosen?.play && <span><span className="kbd">{t('Umschalt')}+Enter</span> {t('Wiedergeben')}</span>}
        {chosen?.queue && <span><span className="kbd">Strg+Enter</span> {t('Zur Warteschlange')}</span>}
      </div>
    </>
  )
}
