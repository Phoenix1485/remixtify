import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, message, on } from '@/lib/api'
import type { Play, SpotifyPlay, Track } from '@/lib/types'
import { albumId, primaryArtist, useLibrary } from './library'
import { factsOf, guest, read, useSpotify, type Page, type SpArtist, type SpTrack } from './spotify'

export interface Heard { play: Play; track: Track }

/** Lokale Wiedergaben und die von Spotify in einer Zeitreihe, das Neueste zuerst. */
export function usePlays(from: number | null) {
  const byId = useLibrary((s) => s.byId)
  const heard = useSpotify((s) => s.heard)
  const [state, setState] = useState<{ own: Play[]; foreign: SpotifyPlay[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(() => {
    if (from === null) return
    const to = Date.now() + 60_000
    Promise.all([api.plays(from, to), api.spotifyPlays(from, to)]).then(([own, foreign]) => { setState({ own, foreign }); setError(null) }, (e) => setError(message(e)))
  }, [from])
  useEffect(() => {
    load()
    return on('history', load)
  }, [load, heard])
  const list = useMemo<Heard[] | null>(() => {
    if (!state) return null
    const own = state.own.flatMap((play) => {
      const track = byId.get(play.trackId)
      return track ? [{ play, track }] : []
    })
    const foreign = state.foreign.map((p, i) => {
      const track = guest(p.data as Parameters<typeof guest>[0])
      return { track, play: { id: -1 - i, trackId: track.id, startedAt: p.playedAt, ms: p.ms, context: null } }
    })
    return [...own, ...foreign].sort((a, b) => b.play.startedAt - a.play.startedAt)
  }, [state, byId])
  return { list, error, reload: load }
}

/** Beginn eines Zeitraums, auf die Stunde gerundet, damit er zwischen zwei Bildern gleich bleibt. */
export const since = (days: number) => Math.floor(Date.now() / 3_600_000) * 3_600_000 - days * 86_400_000

export interface Top { key: string; title: string; sub: string; cover: string | null; n: number; seed: Track; artistId?: string }
export interface Tops { tracks: Track[]; albums: Top[]; artists: Top[] }

const strongest = (m: Map<string, Top>) => [...m.values()].sort((a, b) => b.n - a.n)

export function tally(list: { track: Track; weight: number }[]): Tops {
  const tracks = new Map<number, { track: Track; n: number }>()
  const albums = new Map<string, Top>()
  const artists = new Map<string, Top>()
  const add = (m: Map<string, Top>, key: string, make: () => Omit<Top, 'n' | 'key'>, n: number) => {
    const x = m.get(key) ?? { ...make(), key, n: 0 }
    x.n += n
    x.cover ??= make().cover
    m.set(key, x)
  }
  for (const { track, weight } of list) {
    if (track.kind !== 'music') continue
    const x = tracks.get(track.id) ?? { track, n: 0 }
    x.n += weight
    tracks.set(track.id, x)
    const foreign = track.source === 'spotify'
    const { album, artist } = foreign ? factsOf(track) : { album: null, artist: null }
    if (track.album) add(albums, foreign ? (album?.uri ?? track.album) : albumId(track), () => ({ title: track.album, sub: foreign ? (artist?.name ?? track.artist) : track.albumArtist || track.artist, cover: track.cover, seed: track }), weight)
    const name = artist?.name ?? primaryArtist(track.artist)
    add(artists, foreign ? (artist?.uri ?? name) : name, () => ({ title: name, sub: '', cover: track.cover, seed: track, artistId: artist?.id }), weight)
  }
  return { tracks: [...tracks.values()].sort((a, b) => b.n - a.n).map((x) => x.track), albums: strongest(albums), artists: strongest(artists) }
}

/**
 * Meistgehörtes. Hat Spotify die Auswertung freigegeben, zählt deren Rangfolge der letzten vier Wochen,
 * sonst der Verlauf auf diesem Gerät.
 */
export function useTops(list: Heard[] | null): Tops & { limited: boolean } {
  const connected = useSpotify((s) => s.connected)
  const heard = useSpotify((s) => s.heard)
  const [ranked, setRanked] = useState<{ tracks: SpTrack[]; artists: SpArtist[] } | null>(null)
  const [limited, setLimited] = useState(false)
  useEffect(() => {
    if (!connected) return setRanked(null)
    let gone = false
    Promise.all([read<Page<SpTrack>>('/me/top/tracks?time_range=short_term&limit=50'), read<Page<SpArtist>>('/me/top/artists?time_range=short_term&limit=20')]).then(
      ([a, b]) => { if (!gone) { setRanked({ tracks: a.items.filter((x) => x !== null), artists: b.items.filter((x) => x !== null) }); setLimited(false) } },
      (e) => !gone && setLimited(message(e).includes('fehlt der Verbindung')),
    )
    return () => {
      gone = true
    }
  }, [connected, heard])
  const tops = useMemo(() => {
    const local = (list ?? []).filter((x) => !ranked || x.track.source !== 'spotify').map((x) => ({ track: x.track, weight: 1 }))
    if (!ranked) return tally(local)
    const n = ranked.tracks.length
    const all = tally([...ranked.tracks.map((x, i) => ({ track: guest(x), weight: 1 + (n - i) / 4 })), ...local])
    const pictures = new Map(ranked.artists.map((a) => [a.uri, a.images[0]?.url ?? null]))
    const first = ranked.artists.map((a) => all.artists.find((x) => x.key === a.uri) ?? null)
    const missing = ranked.artists.filter((_, i) => !first[i]).map((a): Top => ({ key: a.uri, title: a.name, sub: '', cover: null, n: 0, seed: guest({ uri: a.uri, name: a.name, duration_ms: 0, artists: [a] }), artistId: a.id }))
    const known = new Set(ranked.artists.map((a) => a.uri))
    const artists = [...first.filter((x) => x !== null), ...missing, ...all.artists.filter((x) => !known.has(x.key))].map((x) => ({ ...x, cover: pictures.get(x.key) ?? x.cover }))
    return { ...all, artists }
  }, [list, ranked])
  return { ...tops, limited }
}
