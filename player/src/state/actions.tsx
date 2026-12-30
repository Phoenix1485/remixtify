import { Album as AlbumIcon, Blend, Copy, ExternalLink, FileText, FolderOpen, Heart, Info, ListEnd, ListFilter, ListPlus, ListStart, Pencil, Pin as PinIcon, PinOff, Play, Plus, Radio, Trash2, User } from 'lucide-react'
import type { MenuItems } from '@/components/ui'
import { api, message } from '@/lib/api'
import { djOrder } from '@/lib/djmix'
import { count, number } from '@/lib/format'
import { t } from '@/lib/i18n'
import type { Pin, Playlist, Track } from '@/lib/types'
import { create } from 'zustand'
import { albumId, playlistTracks, primaryArtist, useLibrary, type Album } from './library'
import { addToPlaylist as addToSpotify, factsOf, likeTracks, useSpotify, webLink } from './spotify'
import { player } from './session'
import { useSettings } from './settings'
import { toast } from './toast'
import { useUi } from './ui'

const I = { size: 16, strokeWidth: 1.8, 'aria-hidden': true } as const
const fail = (e: unknown) => void toast({ text: message(e), tone: 'error' })

export type DialogState =
  | { kind: 'playlist'; playlist: Playlist | null; tracks: number[] }
  | { kind: 'remote'; tracks: Track[] }
  | { kind: 'smart'; playlist: Playlist | null }
  | { kind: 'tags'; tracks: Track[] }
  | { kind: 'close' }
  | { kind: 'stuck' }
  | { kind: 'feed' }
  | { kind: 'lyrics'; track: Track }
  | { kind: 'timer' }
  | { kind: 'update'; version: string }
  | { kind: 'bookmark'; track: Track; at: number }
  | null
export const useDialog = create<{ state: DialogState; open: (s: DialogState) => void }>()((set) => ({ state: null, open: (state) => set({ state }) }))

export async function addToPlaylist(p: Playlist, tracks: Track[]) {
  const before = p.items
  const added = tracks.map((x) => ({ id: 0, trackId: x.id, addedAt: Date.now() }))
  try {
    await api.setPlaylistItems(p.id, [...before, ...added])
    toast({
      text: t('{n} zu „{p}“ hinzugefügt', { n: count(tracks.length, 'Titel', 'Titel'), p: p.name }),
      action: { label: t('Rückgängig'), run: () => void api.setPlaylistItems(p.id, before).catch(fail) },
    })
  } catch (e) {
    fail(e)
  }
}

export async function removeFromPlaylist(p: Playlist, itemIds: number[]) {
  try {
    await api.setPlaylistItems(p.id, p.items.filter((i) => !itemIds.includes(i.id)))
    toast({ text: t('Aus „{p}“ entfernt', { p: p.name }), action: { label: t('Rückgängig'), run: () => void api.setPlaylistItems(p.id, p.items).catch(fail) } })
  } catch (e) {
    fail(e)
  }
}

export async function deletePlaylist(p: Playlist) {
  try {
    await api.deletePlaylist(p.id)
    const ui = useUi.getState()
    const r = ui.history[ui.index]
    if (r?.view === 'playlist' && r.id === String(p.id)) ui.go('library')
    toast({ text: t('„{p}“ gelöscht', { p: p.name }), action: { label: t('Rückgängig'), run: () => void api.restorePlaylist(p.rules ? { ...p, items: [] } : p).catch(fail) } })
  } catch (e) {
    fail(e)
  }
}

/** In eine intelligente Playlist lässt sich nichts legen, ihr Inhalt folgt aus Regeln. */
const fixed = () => useLibrary.getState().playlists.filter((p) => !p.rules)

const playlistMenu = (tracks: Track[]): MenuItems => [
  { label: t('Neue Playlist'), icon: <Plus {...I} />, run: () => useDialog.getState().open({ kind: 'playlist', playlist: null, tracks: tracks.map((x) => x.id) }) },
  ...(fixed().length ? (['line'] as const) : []),
  ...fixed().map((p) => ({ label: p.name, run: () => void addToPlaylist(p, tracks) })),
]

/** Spotify-Titel führen zu Spotify-Zielen. Dateien und eigene Playlists gehören zur lokalen Bibliothek. */
function spotifyMenu(tracks: Track[]): MenuItems {
  const one = tracks.length === 1 ? tracks[0]! : null
  const { playlists, me } = useSpotify.getState()
  const own = playlists.filter((p) => p.owner?.id === me?.id)
  return [
    { label: t('Zur Warteschlange'), icon: <ListEnd {...I} />, run: () => player.enqueue(tracks) },
    { label: t('Zu Lieblingssongs'), icon: <Heart {...I} />, run: () => void likeTracks(tracks) },
    {
      label: t('Zu Playlist hinzufügen'), icon: <ListPlus {...I} />,
      sub: [{ label: t('Neue Playlist bei Spotify'), icon: <Plus {...I} />, run: () => useDialog.getState().open({ kind: 'remote', tracks }) }, ...(own.length ? (['line'] as const) : []), ...own.slice(0, 60).map((p) => ({ label: p.name, run: () => void addToSpotify(p, tracks) }))],
    },
    ...(one ? ([
      'line',
      { label: t('Zum Interpreten'), icon: <User {...I} />, run: () => openArtist(one) },
      { label: t('Zum Album'), icon: <AlbumIcon {...I} />, run: () => openAlbum(one) },
      { label: t('Text hinzufügen'), icon: <FileText {...I} />, run: () => useDialog.getState().open({ kind: 'lyrics', track: one }) },
      { label: t('In Spotify öffnen'), icon: <ExternalLink {...I} />, run: () => void api.openLink(webLink(one.uri)).catch(fail) },
    ] as MenuItems) : []),
  ]
}

export function openArtist(track: Track) {
  const { go } = useUi.getState()
  if (track.source !== 'spotify') return track.kind === 'music' && go('artist', primaryArtist(track.artist))
  const { artist } = factsOf(track)
  if (artist) go('spotify', `artist:${artist.id}`)
}

export function openAlbum(track: Track) {
  const { go } = useUi.getState()
  if (track.source !== 'spotify') return go('album', albumId(track))
  const { album } = factsOf(track)
  if (album) go('spotify', `album:${album.id}`)
}

export function openTrack(track: Track) {
  if (track.source === 'spotify') openAlbum(track)
  else useUi.getState().go(track.kind === 'episode' ? 'episode' : 'track', String(track.id))
}

export function trackMenu(tracks: Track[], extra: MenuItems = []): MenuItems {
  const one = tracks.length === 1 ? tracks[0]! : null
  const { go } = useUi.getState()
  const music = one?.kind === 'music'
  if (tracks.some((x) => x.source === 'spotify')) return [...extra, ...spotifyMenu(tracks.filter((x) => x.source === 'spotify'))]
  return [
    { label: t('Als Nächstes spielen'), icon: <ListStart {...I} />, run: () => player.enqueue(tracks, true) },
    { label: t('Zur Warteschlange'), icon: <ListEnd {...I} />, run: () => player.enqueue(tracks) },
    { label: t('Zu Playlist hinzufügen'), icon: <ListPlus {...I} />, sub: playlistMenu(tracks) },
    ...extra,
    ...(one
      ? ([
          'line',
          ...(music
            ? [
                { label: t('Zum Interpreten'), icon: <User {...I} />, run: () => go('artist', primaryArtist(one.artist)) },
                { label: t('Zum Album'), icon: <AlbumIcon {...I} />, run: () => go('album', albumId(one)) },
                { label: t('Ähnliches hören'), icon: <Radio {...I} />, run: () => go('radio', String(one.id)) },
              ]
            : []),
          { label: t('Details und Credits'), icon: <Info {...I} />, run: () => go('track', String(one.id)) },
          ...(one.source === 'local' ? [{ label: t('Im Ordner zeigen'), icon: <FolderOpen {...I} />, run: () => void api.revealFile(one.id).catch(fail) }] : []),
        ] as MenuItems)
      : []),
    ...(tracks.every((x) => x.source === 'local')
      ? ([
          'line',
          { label: t('Tags bearbeiten'), icon: <Pencil {...I} />, run: () => useDialog.getState().open({ kind: 'tags', tracks }) },
          {
            label: t('Medienart'),
            sub: (['music', 'episode', 'chapter'] as const).map((k) => ({
              label: { music: t('Musik'), episode: t('Podcast'), chapter: t('Hörbuch') }[k],
              checked: tracks.every((x) => x.kind === k),
              run: () => void api.setKind(tracks.map((x) => x.id), k).catch(fail),
            })),
          },
          { label: t('Aus Bibliothek entfernen'), icon: <Trash2 {...I} />, danger: true, run: () => void removeTracks(tracks) },
        ] as MenuItems)
      : []),
  ]
}

async function removeTracks(tracks: Track[]) {
  try {
    await api.removeTracks(tracks.map((x) => x.id))
    toast({
      text: t('{n} entfernt. Die Dateien bleiben auf dem Datenträger.', { n: count(tracks.length, 'Titel', 'Titel') }),
      // Favoriten und Playlist-Einträge sind weg, deshalb verspricht die Taste kein Rückgängig.
      action: { label: t('Wieder aufnehmen'), run: () => void api.importPaths(tracks.map((x) => x.uri)).catch(fail) },
    })
  } catch (e) {
    fail(e)
  }
}

export const isPinned = (pins: Pin[], pin: Pin) => pins.some((p) => p.kind === pin.kind && p.id === pin.id)

export const pinEntry = (pin: Pin) => {
  const on = isPinned(useLibrary.getState().pins, pin)
  return { label: on ? t('Lösen') : t('Anheften'), icon: on ? <PinOff {...I} /> : <PinIcon {...I} />, run: () => useLibrary.getState().togglePin(pin) }
}

export function albumMenu(a: Album): MenuItems {
  const book = a.type === 'book'
  return [
    { label: t('Wiedergeben'), icon: <Play {...I} />, run: () => playAlbum(a) },
    pinEntry({ kind: book ? 'book' : 'album', id: a.id }),
    'line',
    ...trackMenu(a.tracks),
  ]
}

export function playlistEntries(p: Playlist): MenuItems {
  const rows = playlistTracks(p, useLibrary.getState().byId).map((r) => r.track)
  return [
    { label: t('Wiedergeben'), icon: <Play {...I} />, disabled: !rows.length, run: () => playPlaylist(p) },
    { label: t('Zur Warteschlange'), icon: <ListEnd {...I} />, disabled: !rows.length, run: () => player.enqueue(rows) },
    djEntry(p.name, String(p.id), rows),
    pinEntry({ kind: 'playlist', id: String(p.id) }),
    'line',
    { label: t('Bearbeiten'), icon: <Pencil {...I} />, run: () => useDialog.getState().open({ kind: 'playlist', playlist: p, tracks: [] }) },
    ...(p.rules ? [
      { label: t('Regeln ändern'), icon: <ListFilter {...I} />, run: () => useDialog.getState().open({ kind: 'smart', playlist: p }) },
      { label: t('Als feste Playlist kopieren'), icon: <Copy {...I} />, disabled: !rows.length, run: () => useDialog.getState().open({ kind: 'playlist', playlist: null, tracks: rows.map((x) => x.id) }) },
    ] : []),
    { label: t('Löschen'), icon: <Trash2 {...I} />, danger: true, run: () => void deletePlaylist(p) },
  ]
}


/** Ordnet nach Tempo und Tonart und spielt mit Übergängen, die das Backend je Paar wählt. */
export function playDjMix(title: string, id: string, tracks: Track[]) {
  const { order, loose } = djOrder(tracks)
  const speeds = order.slice(0, order.length - loose).map((x) => x.bpm!)
  if (order.length < 3 || !speeds.length) return void toast({ text: t('Für einen DJ-Mix braucht es drei lokale Titel mit erkanntem Tempo.') })
  player.play({ kind: 'mix', id, title: t('{x}, DJ-Mix', { x: title }) }, order, 0, false)
  const range = t('DJ-Mix: {n}, {a} bis {b} BPM.', { n: count(order.length, 'Titel', 'Titel'), a: number(Math.min(...speeds)), b: number(Math.max(...speeds)) })
  toast({ text: loose ? `${range} ${t('{n} ohne erkanntes Tempo am Ende.', { n: loose })}` : range })
}
const djEntry = (title: string, id: string, tracks: Track[]) => ({ label: t('Als DJ-Mix spielen'), icon: <Blend {...I} />, disabled: tracks.filter((x) => x.source !== 'spotify').length < 3, run: () => playDjMix(title, id, tracks) })

export const playAlbum = (a: Album, start?: number, shuffle?: boolean) =>
  player.play({ kind: a.type === 'book' ? 'book' : 'album', id: a.id, title: a.title }, a.tracks, start, shuffle)

export const playPlaylist = (p: Playlist, start?: number, shuffle?: boolean) =>
  player.play({ kind: 'playlist', id: String(p.id), title: p.name }, playlistTracks(p, useLibrary.getState().byId).map((r) => r.track), start, shuffle)

export const playLiked = (start?: number, shuffle?: boolean) => player.play({ kind: 'liked', id: 'liked', title: t('Lieblingssongs') }, useLibrary.getState().liked, start, shuffle)

/** Zuletzt geöffnete Objekte, Grundlage der leeren Schnellsuche und des Schnellzugriffs. */
export function visited(kind: string, id: string) {
  const { recents, set } = useSettings.getState()
  if (recents[0]?.kind === kind && recents[0].id === id) return
  set({ recents: [{ kind, id }, ...recents.filter((r) => r.kind !== kind || r.id !== id)].slice(0, 16) })
}
