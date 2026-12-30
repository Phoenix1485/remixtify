import { useEffect, useMemo, useState } from 'react'
import { message } from '@/lib/api'
import { t } from '@/lib/i18n'
import type { Track } from '@/lib/types'
import { fold, primaryArtist, score, type Album, type Artist } from './library'
import { guest, read, remember, remembered, useSpotify, type Page, type SpAlbum, type SpArtist, type SpPlaylist, type SpTrack } from './spotify'

export interface SpotifyHits { tracks: Track[]; albums: SpAlbum[]; artists: SpArtist[]; playlists: SpPlaylist[] }
const NONE: SpotifyHits = { tracks: [], albums: [], artists: [], playlists: [] }
const real = <T,>(p?: Page<T>) => (p?.items ?? []).filter((x): x is T => !!x)

/** Sucht auf Spotify, sobald die Eingabe kurz ruht. Ohne Anmeldung bleibt das Ergebnis leer. */
export function useSpotifySearch(q: string): SpotifyHits & { busy: boolean; error: string | null } {
  const connected = useSpotify((s) => s.connected)
  const path = connected && q.trim().length > 1 ? `/search?${new URLSearchParams({ q: q.trim(), type: 'track,album,artist,playlist', limit: '10' })}` : null
  const [state, setState] = useState<{ path: string | null; hits: SpotifyHits; error: string | null }>({ path: null, hits: NONE, error: null })
  useEffect(() => {
    if (!path) return
    let gone = false
    const show = (hits: SpotifyHits) => !gone && setState({ path, hits, error: null })
    const known = remembered<SpotifyHits>(path)
    if (known) return void show(known)
    const id = setTimeout(() => {
      read<{ tracks?: Page<SpTrack>; albums?: Page<SpAlbum>; artists?: Page<SpArtist>; playlists?: Page<SpPlaylist> }>(path).then(
        (r) => {
          const hits = { tracks: real(r.tracks).map(guest), albums: real(r.albums), artists: real(r.artists), playlists: real(r.playlists) }
          remember(path, hits)
          show(hits)
        },
        (e) => !gone && setState({ path, hits: NONE, error: message(e) }),
      )
    }, 300)
    return () => {
      gone = true
      clearTimeout(id)
    }
  }, [path])
  // Bis die neue Antwort da ist, bleiben die alten Treffer stehen, damit die Liste beim Tippen nicht flackert.
  return { ...(path ? state.hits : NONE), busy: path !== null && state.path !== path, error: state.path === path ? state.error : null }
}

const same = (title: string, artist: string) => `${fold(title)}|${fold(primaryArtist(artist.split(',')[0]!))}`

interface Rated<T> { x: T; local: boolean; rank: number }

/**
 * Mischt beide Quellen in eine Reihenfolge. Lokale Treffer wiegen nach Textnähe, die von Spotify nach
 * deren eigener Rangfolge. Was lokal vorliegt, erscheint nicht ein zweites Mal von Spotify.
 */
export function blend<T>(own: T[], foreign: T[], q: string, name: (x: T) => [string, string]): Rated<T>[] {
  const known = new Set(own.map((x) => same(...name(x))))
  return [
    ...own.map((x) => ({ x, local: true, rank: score(q, ...name(x)) + 1 })),
    ...foreign.filter((x) => !known.has(same(...name(x)))).map((x, i) => ({ x, local: false, rank: 90 - i * 6 })),
  ].sort((a, b) => b.rank - a.rank)
}

export type AnyAlbum = { local: Album; remote?: never } | { remote: SpAlbum; local?: never }
export type AnyArtist = { local: Artist; remote?: never } | { remote: SpArtist; local?: never }

/** Der Hinweis erscheint nur, wenn es überhaupt eine zweite Quelle gibt. */
export function useLocalBadge(): string | undefined {
  const connected = useSpotify((s) => s.connected)
  return useMemo(() => (connected ? t('Lokal') : undefined), [connected])
}
