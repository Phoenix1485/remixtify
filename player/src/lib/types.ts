export type Kind = 'music' | 'episode' | 'chapter'

export interface Chapter { title: string; startMs: number; endMs: number | null }
export interface Credit { role: string; name: string }

export interface Track {
  id: number
  uri: string
  source: 'local' | 'demo' | 'feed' | 'spotify'
  kind: Kind
  title: string
  artist: string
  album: string
  albumArtist: string
  genre: string | null
  year: number | null
  trackNo: number | null
  discNo: number | null
  durationMs: number
  cover: string | null
  addedAt: number
  missing: boolean
  size: number
  fingerprint: string | null
  codec: string | null
  bitrate: number | null
  credits: Credit[]
  chapters: Chapter[]
  bpm: number | null
  bpmConfidence: number | null
  firstBeat: number | null
  key: string | null
  keyName: string | null
  lufs: number | null
  analysed: boolean
  likedAt: number | null
  positionMs: number
  finished: boolean
  description: string | null
  publishedAt: number | null
  feedId: number | null
}

export interface PlaylistItem { id: number; trackId: number; addedAt: number }
export interface Playlist {
  id: number
  name: string
  description: string
  folder: string | null
  createdAt: number
  items: PlaylistItem[]
  /** Regeln einer intelligenten Playlist. `items` folgt dann daraus und wird nie gespeichert. */
  rules?: unknown
}
export interface Feed { id: number; url: string; title: string; author: string; description: string; cover: string | null; updatedAt: number }
export interface Folder { path: string; kind: string; scannedAt: number | null }
export interface Pin { kind: string; id: string }
export interface Library { tracks: Track[]; playlists: Playlist[]; feeds: Feed[]; folders: Folder[]; pins: Pin[]; heard: [id: number, n: number, last: number][] }

/** `auto` kennzeichnet Vorschläge, die nach den gewählten Titeln weiterspielen. */
export interface Entry { id: number; trackId: number; manual: boolean; auto?: boolean }
export interface PlayContext { kind: string; id: string; title: string }
export type Repeat = 'off' | 'all' | 'one'
export type Timer = { kind: 'until'; endsAt: number } | { kind: 'trackEnd'; entry: number } | { kind: 'chapterEnd'; atMs: number }

export interface Playback {
  trackId: number | null
  entryId: number | null
  context: PlayContext | null
  playing: boolean
  loading: boolean
  positionMs: number
  durationMs: number
  speed: number
  volume: number
  muted: boolean
  shuffle: boolean
  repeat: Repeat
  timer: Timer | null
  deviceId: string | null
  deviceName: string
}

export interface Queue { current: Entry | null; manual: Entry[]; upcoming: Entry[]; past: Entry[]; context: PlayContext | null }

export interface Word { startMs: number; endMs: number; text: string }
export interface LyricLine { startMs: number; endMs: number; text: string; words: Word[]; translation: string | null; voice: number }
export interface Lyrics { synced: boolean; wordSynced: boolean; source: string; lines: LyricLine[] }

export type BandKind = 'peak' | 'lowShelf' | 'highShelf'
export interface Band { freq: number; gain: number; q: number; kind: BandKind }
export type Effect = 'none' | 'hall' | 'wide' | 'tape' | 'night' | 'festival'
export interface AudioSettings {
  eqEnabled: boolean
  bands: Band[]
  autoPreamp: boolean
  limiter: boolean
  effect: Effect
  effectAmount: number
  normalize: boolean
  crossfade: number
  beatmatch: boolean
  mono: boolean
  /** Die Kurve wirkt über Equalizer APO am ganzen PC, der eigene Equalizer ruht. */
  external: boolean
}

export type VolumeCurve = 'smooth' | 'linear' | 'overlap' | 'rise' | 'cut'
export type EqCurve = 'none' | 'bassSwap' | 'bassGlide'
export type FilterCurve = 'none' | 'lowpassOut' | 'highpassOut' | 'highpassIn' | 'echoOut'
export interface Transition {
  preset: string
  startOut: number
  startIn: number
  duration: number
  volume: VolumeCurve
  eq: EqCurve
  filter: FilterCurve
  beatmatch: boolean
}

export interface Palette { ground: string; light: string; second: string; action: string }
export interface Play { id: number; trackId: number; startedAt: number; ms: number; context: string | null }
export interface SpotifyPlay { uri: string; playedAt: number; ms: number; data: unknown }
export interface Bookmark { id: number; trackId: number; positionMs: number; note: string; createdAt: number }
export interface Device { id: string; name: string; isDefault: boolean }
export interface Usage { appBytes: number; webviewBytes: number; sharedBytes: number; processes: number; cpu: number }
export interface Capabilities {
  localPlayback: boolean
  audioEffects: boolean
  mixing: boolean
  lyrics: boolean
  syncedVisuals: boolean
  statistics: boolean
}
export interface Scrobble { user: string | null; pending: number; error: string | null }
export interface RemoteStatus { on: boolean; url: string | null; qr: string | null }
export interface TagPatch { title?: string; artist?: string; album?: string; albumArtist?: string; genre?: string; year?: string; trackNo?: string; discNo?: string }
export interface ForeignNow {
  title: string; artist: string; album: string; positionMs: number; durationMs: number; playing: boolean
  cover: string | null; liked: boolean; shuffle: boolean; repeat: Repeat; next: { id: number; title: string; artist: string; cover: string | null }[]
}
export interface ScanReport { found: number; added: number; updated: number; missing: number; failed: string[] }

export type UpdatePhase =
  | { phase: 'idle' | 'checking' | 'current' }
  | { phase: 'downloading'; version: string; percent: number | null }
  | { phase: 'ready'; version: string }
  | { phase: 'failed'; message: string }

export interface Boot {
  update: UpdatePhase
  library: Library
  playback: Playback
  queue: Queue
  audio: AudioSettings
  settings: unknown
  providers: { id: string; capabilities: Capabilities }[]
  spotify: boolean
  scrobble: Scrobble
  platform: string
  version: string
  userName: string
  startupMs: number
}
