import { create } from 'zustand'
import { api, message } from '@/lib/api'
import { cleanRules, evaluate, type Heard } from '@/lib/smart'
import type { Feed, Folder, Library, Pin, Playlist, Track } from '@/lib/types'
import { toast } from './toast'

export interface Album {
  id: string
  title: string
  artist: string
  year: number | null
  cover: string | null
  type: 'album' | 'single' | 'book'
  tracks: Track[]
  addedAt: number
  source: Track['source']
}
export interface Artist { id: string; name: string; tracks: Track[]; albums: Album[]; cover: string | null }

export const albumId = (t: Pick<Track, 'albumArtist' | 'artist' | 'album'>) => `${t.albumArtist || t.artist}\u241f${t.album}`

const byPosition = (a: Track, b: Track) =>
  (a.discNo ?? 1) - (b.discNo ?? 1) || (a.trackNo ?? 9999) - (b.trackNo ?? 9999) || a.title.localeCompare(b.title, 'de', { numeric: true })

export interface Index {
  byId: Map<number, Track>
  music: Track[]
  episodes: Track[]
  albums: Map<string, Album>
  books: Map<string, Album>
  artists: Map<string, Artist>
  liked: Track[]
}

/** Trennt Gastinterpreten ab, damit „A feat. B“ auf der Seite von A landet. */
export const primaryArtist = (name: string) => name.split(/\s+(?:feat\.?|ft\.?|featuring)\s+|;/i)[0]!.trim() || name

export function buildIndex(tracks: Track[]): Index {
  const byId = new Map<number, Track>()
  const albums = new Map<string, Album>()
  const books = new Map<string, Album>()
  const artists = new Map<string, Artist>()
  const music: Track[] = []
  const episodes: Track[] = []
  const liked: Track[] = []
  for (const t of tracks) {
    byId.set(t.id, t)
    if (t.likedAt) liked.push(t)
    if (t.kind === 'episode') {
      episodes.push(t)
      continue
    }
    const target = t.kind === 'chapter' ? books : albums
    const id = albumId(t)
    let a = target.get(id)
    if (!a) {
      a = { id, title: t.album, artist: t.albumArtist || t.artist, year: t.year, cover: t.cover, type: t.kind === 'chapter' ? 'book' : 'album', tracks: [], addedAt: t.addedAt, source: t.source }
      target.set(id, a)
    }
    a.tracks.push(t)
    a.cover ??= t.cover
    a.year ??= t.year
    a.addedAt = Math.max(a.addedAt, t.addedAt)
    if (t.kind === 'music') {
      music.push(t)
      const name = primaryArtist(t.artist)
      let r = artists.get(name)
      if (!r) artists.set(name, (r = { id: name, name, tracks: [], albums: [], cover: null }))
      r.tracks.push(t)
      r.cover ??= t.cover
    }
  }
  for (const a of [...albums.values(), ...books.values()]) a.tracks.sort(byPosition)
  for (const a of albums.values()) {
    if (a.tracks.length === 1) a.type = 'single'
    const names = new Set([primaryArtist(a.artist), ...a.tracks.map((t) => primaryArtist(t.artist))])
    for (const n of names) artists.get(n)?.albums.push(a)
  }
  for (const r of artists.values()) r.albums.sort((x, y) => (y.year ?? 0) - (x.year ?? 0) || x.title.localeCompare(y.title))
  liked.sort((a, b) => (b.likedAt ?? 0) - (a.likedAt ?? 0))
  return { byId, music, episodes, albums, books, artists, liked }
}

/** Der Inhalt intelligenter Playlists folgt aus ihren Regeln. Alle Ansichten lesen ihn danach wie bei jeder anderen. */
export const fillSmart = (playlists: Playlist[], music: Track[], heard: Heard) =>
  playlists.map((p) => (p.rules ? { ...p, items: evaluate(cleanRules(p.rules), music, heard).map((x) => ({ id: x.id, trackId: x.id, addedAt: x.addedAt })) } : p))

interface Store extends Index {
  tracks: Track[]
  heard: Heard
  playlists: Playlist[]
  feeds: Feed[]
  folders: Folder[]
  pins: Pin[]
  loaded: boolean
  error: string | null
  apply: (l: Library) => void
  reload: () => Promise<void>
  patch: (t: Track) => void
  toggleLike: (id: number) => Promise<void>
  togglePin: (pin: Pin) => void
}

export const useLibrary = create<Store>()((set, get) => ({
  ...buildIndex([]),
  tracks: [],
  heard: new Map(),
  playlists: [],
  feeds: [],
  folders: [],
  pins: [],
  loaded: false,
  error: null,
  apply: (l) => {
    const index = buildIndex(l.tracks)
    const heard: Heard = new Map(l.heard.map(([id, n, last]) => [id, { n, last }]))
    set({ ...l, ...index, heard, playlists: fillSmart(l.playlists, index.music, heard), loaded: true, error: null })
  },
  reload: async () => {
    try {
      get().apply(await api.library())
    } catch (e) {
      set({ error: message(e) })
    }
  },
  patch: (t) => {
    const old = get().byId.get(t.id)
    if (!old) return
    const tracks = get().tracks.map((x) => (x.id === t.id ? t : x))
    const index = buildIndex(tracks)
    set({ tracks, ...index, playlists: fillSmart(get().playlists, index.music, get().heard) })
  },
  toggleLike: async (id) => {
    const t = get().byId.get(id)
    if (!t) return
    get().patch({ ...t, likedAt: t.likedAt ? null : Date.now() })
    try {
      get().patch(await api.setLiked(id, !t.likedAt))
    } catch (e) {
      get().patch(t)
      toast({ text: message(e), tone: 'error' })
    }
  },
  togglePin: (pin) => {
    const has = get().pins.some((p) => p.kind === pin.kind && p.id === pin.id)
    const pins = has ? get().pins.filter((p) => p.kind !== pin.kind || p.id !== pin.id) : [...get().pins, pin]
    set({ pins })
    api.setPins(pins).catch((e) => toast({ text: message(e), tone: 'error' }))
  },
}))

export const playlistTracks = (p: Playlist, byId: Map<number, Track>) =>
  p.items.flatMap((i) => {
    const track = byId.get(i.trackId)
    return track ? [{ item: i, track }] : []
  })

const folded = new Map<string, string>()

/** Schreibweise für die Suche. Titel und Namen wiederholen sich, deshalb lohnt der Zwischenspeicher. */
export function fold(s: string): string {
  let f = folded.get(s)
  if (f === undefined) {
    f = s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/ß/g, 'ss')
    if (folded.size > 60_000) folded.clear()
    folded.set(s, f)
  }
  return f
}

/** 0 heißt kein Treffer. Wortanfang zählt mehr als eine Fundstelle mitten im Wort. */
export function score(query: string, ...fields: (string | null | undefined)[]): number {
  const terms = fold(query).split(/\s+/).filter(Boolean)
  if (!terms.length) return 0
  let total = 0
  for (const term of terms) {
    let best = 0
    fields.forEach((f, i) => {
      if (!f) return
      const text = fold(f)
      const at = text.indexOf(term)
      if (at < 0) return
      const s = (text === term ? 100 : at === 0 ? 80 : /[\s\-(.]/.test(text[at - 1]!) ? 60 : 25) / (i + 1)
      best = Math.max(best, s)
    })
    if (!best) return 0
    total += best
  }
  return total / terms.length
}

export function rank<T>(items: Iterable<T>, query: string, fields: (x: T) => (string | null | undefined)[], limit: number): T[] {
  const hits: { x: T; s: number }[] = []
  for (const x of items) {
    const s = score(query, ...fields(x))
    if (s) hits.push({ x, s })
  }
  return hits.sort((a, b) => b.s - a.s).slice(0, limit).map((h) => h.x)
}

/** Ähnliche Titel allein aus den eigenen Tags: Genre, Tempo, Tonart, Interpret. */
export function similar(seed: Track, pool: Track[], limit = 25): Track[] {
  const camelot = (k: string | null) => (k ? { n: parseInt(k), m: k.slice(-1) } : null)
  const a = camelot(seed.key)
  return pool
    .filter((t) => t.id !== seed.id && !t.missing)
    .map((t) => {
      let s = 0
      if (seed.genre && t.genre === seed.genre) s += 4
      if (primaryArtist(t.artist) === primaryArtist(seed.artist)) s += 2
      if (seed.bpm && t.bpm) s += Math.max(0, 2 - Math.abs(Math.log2(t.bpm / seed.bpm)) * 8)
      const b = camelot(t.key)
      if (a && b) {
        const d = Math.min((a.n - b.n + 12) % 12, (b.n - a.n + 12) % 12)
        if (d === 0) s += 1.5
        else if (d === 1 && a.m === b.m) s += 1
      }
      if (seed.year && t.year) s += Math.max(0, 1 - Math.abs(seed.year - t.year) / 10)
      return { t, s }
    })
    .filter((x) => x.s > 1)
    .sort((x, y) => y.s - x.s || x.t.id - y.t.id)
    .slice(0, limit)
    .map((x) => x.t)
}
