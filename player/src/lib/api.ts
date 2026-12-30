import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import type * as T from './types'

type EntryId = number
export type QueueEdit =
  | { op: 'remove'; id: EntryId }
  | { op: 'move'; id: EntryId; manual: boolean; index: number }
  | { op: 'clear' }
  | { op: 'undo' }
type TransportAction = 'toggle' | 'play' | 'pause' | 'next' | 'previous' | 'seek' | 'jump' | 'speed'

export const api = {
  boot: () => invoke<T.Boot>('boot'),
  ready: () => invoke<void>('ready'),
  library: () => invoke<T.Library>('library'),
  playback: () => invoke<T.Playback>('playback'),
  playContext: (context: T.PlayContext, tracks: number[], start?: number, shuffle?: boolean) =>
    invoke<void>('play_context', { context, tracks, start, shuffle }),
  transport: (action: TransportAction, value?: number) => invoke<void>('transport', { action, value }),
  setVolume: (volume: number, muted: boolean) => invoke<void>('set_volume', { volume, muted }),
  setModes: (m: { shuffle?: boolean; repeat?: T.Repeat }) => invoke<void>('set_modes', m),
  enqueue: (tracks: number[], next: boolean) => invoke<void>('enqueue', { tracks, next }),
  editQueue: (edit: QueueEdit) => invoke<void>('edit_queue', { edit }),
  setTimer: (timer: T.Timer | null, trackEnd = false) => invoke<void>('set_timer', { timer, trackEnd }),
  setLiked: (id: number, liked: boolean) => invoke<T.Track>('set_liked', { id, liked }),
  setPins: (pins: T.Pin[]) => invoke<void>('set_pins', { pins }),
  createPlaylist: (name: string, tracks: number[] = [], folder: string | null = null, rules: unknown = null) =>
    invoke<number>('create_playlist', { name, tracks, folder, rules }),
  setPlaylistRules: (id: number, rules: unknown) => invoke<void>('set_playlist_rules', { id, rules }),
  updatePlaylist: (p: Pick<T.Playlist, 'id' | 'name' | 'description' | 'folder'>) =>
    invoke<void>('update_playlist', { id: p.id, name: p.name, description: p.description, folder: p.folder }),
  setPlaylistItems: (id: number, items: T.PlaylistItem[]) => invoke<void>('set_playlist_items', { id, items }),
  deletePlaylist: (id: number) => invoke<void>('delete_playlist', { id }),
  restorePlaylist: (playlist: T.Playlist) => invoke<void>('restore_playlist', { playlist }),
  addFolder: (path: string, kind = 'auto') => invoke<T.ScanReport>('add_folder', { path, kind }),
  rescan: () => invoke<{ path: string; report?: T.ScanReport; error?: string }[]>('rescan'),
  cancelScan: () => invoke<void>('cancel_scan'),
  removeFolder: (path: string) => invoke<void>('remove_folder', { path }),
  importPaths: (paths: string[]) => invoke<{ added: number; ids: number[]; failed: string[] }>('import_paths', { paths }),
  relink: (id: number, path: string) => invoke<void>('relink', { id, path }),
  removeTracks: (ids: number[]) => invoke<void>('remove_tracks', { ids }),
  setKind: (ids: number[], kind: T.Kind) => invoke<void>('set_kind', { ids, kind }),
  setProgress: (id: number, positionMs: number, finished: boolean) => invoke<void>('set_progress', { id, positionMs, finished }),
  demo: (on: boolean) => invoke<void>('demo', { on }),
  subscribeFeed: (url: string) => invoke<number>('subscribe_feed', { url }),
  refreshFeeds: () => invoke<string[]>('refresh_feeds'),
  removeFeed: (id: number) => invoke<void>('remove_feed', { id }),
  lyrics: (id: number) => invoke<T.Lyrics | null>('get_lyrics', { id }),
  setLyrics: (id: number, src: { text?: string | null; path?: string }) =>
    invoke<T.Lyrics | null>('set_lyrics', { id, text: src.text ?? null, path: src.path ?? null }),
  lyricsSource: (id: number) => invoke<string>('lyrics_source', { id }),
  bookmarks: () => invoke<T.Bookmark[]>('bookmarks'),
  addBookmark: (trackId: number, positionMs: number, note: string) => invoke<T.Bookmark[]>('add_bookmark', { trackId, positionMs, note }),
  removeBookmark: (id: number) => invoke<T.Bookmark[]>('remove_bookmark', { id }),
  plays: (from: number, to: number) => invoke<T.Play[]>('plays', { from, to }),
  clearPlays: () => invoke<void>('clear_plays'),
  setStatistics: (on: boolean) => invoke<void>('set_statistics', { on }),
  setAudio: (settings: T.AudioSettings) => invoke<void>('set_audio', { settings }),
  devices: () => invoke<T.Device[]>('devices'),
  setDevice: (id: string | null) => invoke<string>('set_device', { id }),
  wantLevels: (on: boolean) => invoke<void>('want_levels', { on }),
  peaks: async (id: number) => new Uint8Array(await invoke<ArrayBuffer>('peaks', { id })),
  transition: (a: number, b: number, seconds: number) =>
    invoke<{ saved: T.Transition | null; suggested: T.Transition | null }>('get_transition', { a, b, seconds }),
  saveTransition: (a: number, b: number, spec: T.Transition | null) => invoke<void>('save_transition', { a, b, spec }),
  previewTransition: (a: number, b: number, spec: T.Transition | null) => invoke<void>('preview_transition', { a, b, spec }),
  previewPosition: () => invoke<number | null>('preview_position'),
  palette: (cover: string) => invoke<T.Palette | null>('palette', { cover }),
  saveSettings: (settings: unknown) => invoke<void>('save_settings', { settings }),
  writeFile: (path: string, contents: string) => invoke<void>('write_file', { path, contents }),
  readFile: (path: string) => invoke<string>('read_file', { path }),
  storage: () => invoke<{ dataDir: string; covers: number; episodes: number; database: number; music: number }>('storage'),
  clearCache: (what: 'covers' | 'episodes') => invoke<number>('clear_cache', { what }),
  usage: () => invoke<T.Usage>('usage'),
  miniPlayer: (open: boolean, onTop: boolean, square: boolean) => invoke<void>('mini_player', { open, onTop, square }),
  setEfficiency: (on: boolean) => invoke<void>('set_efficiency', { on }),
  configureDiscord: (appId: string | null) => invoke<void>('configure_discord', { appId }),
  spotifyConnect: (clientId: string) => invoke<void>('spotify_connect', { clientId }),
  spotifyDisconnect: () => invoke<void>('spotify_disconnect'),
  spotifyGet: <R>(path: string) => invoke<R>('spotify_get', { path }),
  spotifyToken: () => invoke<string>('spotify_token'),
  spotifyControl: <R = void>(action: string, arg: Record<string, unknown> = {}) => invoke<R>('spotify_control', { action, arg }),
  foreignStatus: (now: T.ForeignNow | null) => invoke<void>('foreign_status', { now }),
  addSpotifyPlays: (plays: T.SpotifyPlay[]) => invoke<number>('add_spotify_plays', { plays }),
  spotifyPlays: (from: number, to: number) => invoke<T.SpotifyPlay[]>('spotify_plays', { from, to }),
  spotifyCover: (url: string) => invoke<string | null>('spotify_cover', { url }),
  findLyrics: (q: { uri: string; artists: string[]; title: string; album: string; seconds: number; online: boolean }) => invoke<T.Lyrics | null>('find_lyrics', { q }),
  setOwnLyrics: (id: number, uri: string, text: string | null) => invoke<void>('set_own_lyrics', { id, uri, text }),
  openLink: (url: string) => invoke<void>('open_link', { url }),
  checkUpdate: () => invoke<void>('check_update'),
  installUpdate: () => invoke<void>('install_update'),
  revealFile: (id: number) => invoke<void>('reveal_file', { id }),
  coverFromFile: (path: string) => invoke<string>('cover_from_file', { path }),
  /** `cover` nennt ein abgelegtes Bild, ein leerer Text entfernt es, `null` lässt es stehen. */
  writeTags: (ids: number[], patch: T.TagPatch, cover: string | null) => invoke<string[]>('write_tags', { ids, patch, cover }),
  writeImage: (path: string, data: string) => invoke<void>('write_image', { path, data }),
  exportBackup: (path: string) => invoke<void>('export_backup', { path }),
  importBackup: (path: string) => invoke<{ report: { playlists: number; liked: number; plays: number; missing: number }; problems: string[] }>('import_backup', { path }),
  apoStatus: () => invoke<{ found: boolean }>('apo_status'),
  apoText: () => invoke<string>('apo_text'),
  setApo: (on: boolean) => invoke<void>('set_apo', { on }),
  systemInfo: () => invoke<{ app: string; os: string; webview: string }>('system_info'),
  quit: () => invoke<void>('quit'),
  hideWindow: () => invoke<void>('hide_window'),
  act: (name: string, value?: number) => invoke<void>('act', { name, value }),
  setShortcuts: (map: Record<string, string>) => invoke<Record<string, string>>('set_shortcuts', { map }),
  scrobbleConnect: (token: string) => invoke<T.Scrobble>('scrobble_connect', { token }),
  scrobbleDisconnect: () => invoke<T.Scrobble>('scrobble_disconnect'),
  remoteStatus: () => invoke<T.RemoteStatus>('remote_status'),
  setRemote: (on: boolean, renew = false) => invoke<T.RemoteStatus>('set_remote', { on, renew }),
}

export interface WindowState { minimized?: boolean; maximized?: boolean; fullscreen?: boolean; focused?: boolean; hidden?: boolean }
export interface Events {
  playback: T.Playback
  queue: T.Queue
  library: Record<string, never>
  track: T.Track
  audio: T.AudioSettings
  settings: { from: string; settings: unknown }
  levels: { bands: number[]; bass: number; mid: number; high: number; beat: number }
  scan: { path: string; done?: number; total?: number; finished?: boolean }
  download: { trackId: number; done: number; total: number | null; finished?: boolean }
  problem: { title: string; message: string; trackId: number | null }
  preview: { active: boolean }
  timer: { finished: boolean }
  history: Record<string, never>
  lyrics: { id: number }
  discord: { connected: boolean; error: string | null }
  update: T.UpdatePhase
  scrobble: T.Scrobble
  order: { name: string; value: number | null }
  closing: null
  window: WindowState
}

export function on<K extends keyof Events>(name: K, fn: (payload: Events[K]) => void): () => void {
  let off: (() => void) | null = null
  let gone = false
  void listen<Events[K]>(name, (e) => fn(e.payload)).then((f) => {
    if (gone) f()
    else off = f
  })
  return () => {
    gone = true
    off?.()
  }
}

const COVER_HOST = navigator.userAgent.includes('Windows') ? 'http://cover.localhost/' : 'cover://localhost/'

const sizes = new Map<string, { url: string; width: number }[]>()

/** Merkt sich die Größen eines Bildes. Eine Listenzeile lädt damit 64 statt 300 Pixel, also ein Zwanzigstel des Speichers. */
export function rememberSizes(images?: { url: string; width?: number | null }[] | null) {
  if (!images || images.length < 2 || sizes.has(images[0]!.url)) return
  const list = images.map((x) => ({ url: x.url, width: x.width ?? 0 })).sort((a, b) => a.width - b.width)
  for (const x of images) sizes.set(x.url, list)
  if (sizes.size > 6000) for (const k of [...sizes.keys()].slice(0, 3000)) sizes.delete(k)
}

export function coverUrl(id: string | null | undefined, size?: number): string | null {
  // Spotify-Bilder kommen direkt von dessen Servern, in der kleinsten Größe, die reicht.
  if (id?.startsWith('https://')) return sizes.get(id)?.find((x) => x.width >= (size ?? 640) * 0.66)?.url ?? id
  return id ? `${COVER_HOST}${id}${size ? `?s=${size}` : ''}` : null
}

export const message = (e: unknown) => (typeof e === 'string' ? e : e instanceof Error ? e.message : 'Unbekannter Fehler')
