// Nachgestellter Spotify-Dienst: Anmeldung, Web API und ein Ersatz für das Web Playback SDK.
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'

const PICTURE = readFileSync(new URL('../../src-tauri/assets/covers/signalrot.webp', import.meta.url))

const artist = { id: 'r1', uri: 'spotify:artist:r1', name: 'Nordlicht', images: [] }
const album = { id: 'a1', uri: 'spotify:album:a1', name: 'Tiefdruck', images: [], artists: [artist], release_date: '2024-02-01', total_tracks: 12, album_type: 'album' }
const track = (n, name = `Lied ${n}`) => ({ id: `t${n}`, uri: `spotify:track:t${n}`, name, artists: [artist], album, duration_ms: 200000 })
const lists = [{ id: 'p1', uri: 'spotify:playlist:p1', name: 'Nachtfahrt', images: null, owner: { id: 'mira', display_name: 'Mira' }, items: { total: 120 }, description: 'Ruhig &amp; <a href="x">weit</a>' }, { id: 'p2', uri: 'spotify:playlist:p2', name: 'Fremd', images: null, owner: { id: 'x', display_name: 'Jemand' } }]
const page = (items, total = items.length, next = null) => ({ items, total, next })

export async function mock({ twin = 'Ohne' } = {}) {
  const ago = (min) => new Date(Date.now() - min * 60000).toISOString()
  const played = [track(5), track(6), track(5), track(7)].map((x, i) => ({ track: x, played_at: ago(10 + i * 7) }))
  let logins = 0
  const log = []
  const calls = []
  let target = null
  let liked = false
  const server = createServer((req, res) => {
    let raw = ''
    req.on('data', (d) => (raw += d)).on('end', async () => {
      const u = new URL(req.url, 'http://x')
      const q = Object.fromEntries(u.searchParams)
      const path = u.pathname
      log.push(`${req.method} ${req.url}`)
      const send = (code, body) => res.writeHead(code, { 'Content-Type': 'application/json' }).end(body === undefined ? '' : JSON.stringify(body))
      if (path === '/authorize') logins++
      if (path === '/authorize') return res.writeHead(302, { Location: `${q.redirect_uri}?code=C&state=${q.state}` }).end()
      if (path === '/api/token') return send(200, { access_token: 'AT', refresh_token: 'RT', expires_in: 3600 })
      if (path === '/cover.webp') return res.writeHead(200, { 'Content-Type': 'image/webp' }).end(PICTURE)
      if (path === '/api/get') return q.track_name === 'Lied 4' ? send(404, {}) : send(200, { duration: 200, instrumental: false, plainLyrics: 'Eins', syncedLyrics: '[00:00.00]Erste Zeile\n[00:50.00]Zweite Zeile\n[01:40.00]Dritte Zeile' })
      if (path === '/api/search') return send(200, [])
      if (req.headers.authorization !== 'Bearer AT') return send(401, {})
      if (req.method !== 'GET') {
        const body = raw ? JSON.parse(raw) : null
        calls.push({ method: req.method, path, query: q, body })
        if (path === '/me/playlists') return send(201, { id: 'p9', uri: 'spotify:playlist:p9', name: body.name, images: null, owner: { id: 'mira', display_name: 'Mira' }, items: { total: 0 } })
        if (path === '/me/library') liked = req.method === 'PUT'
        if (path === '/me/player/play') await target?.evaluate(([b]) => window.__sdk.start(b), [body])
        return send(204)
      }
      const offset = Number(q.offset ?? 0)
      const rows = Array.from({ length: Math.min(50, 120 - offset) }, (_, i) => ({ item: track(offset + i + 1) }))
      const next = offset + 50 < 120 ? `https://api.spotify.com/v1/playlists/p1/items?limit=50&offset=${offset + 50}` : null
      const get = {
        '/me': { id: 'mira', display_name: 'Mira' },
        '/me/tracks': page([{ track: track(1) }, { track: track(2) }]),
        '/me/playlists': page([lists[0], null, lists[1]]),
        '/me/albums': page([{ album }]),
        '/me/following': { artists: page([artist]) },
        '/me/player/recently-played': page(played),
        ...(logins > 1 ? { '/me/top/tracks': page([track(40, 'Dauerbrenner'), track(5)]), '/me/top/artists': page([artist]) } : {}),
        '/me/player/devices': { devices: [{ id: 'MOCK', name: 'Remixtify', type: 'Computer', is_active: true, is_restricted: false }] },
        '/me/library/contains': [liked],
        '/me/player/queue': { queue: [track(9), track(10), track(11)].map((x) => ({ ...x, album: { ...album, images: [{ url: `http://${req.headers.host}/cover.webp`, width: 640 }] } })) },
        '/playlists/p1': lists[0],
        '/playlists/p1/items': page(rows, 120, next),
        '/playlists/p2': lists[1],
        '/albums/a1': album,
        '/albums/a1/tracks': page([track(1), track(2)].map((x) => ({ ...x, album: undefined }))),
        '/artists/r1': artist,
        '/artists/r1/albums': page([album]),
        '/search': { tracks: page([track(90, 'Treffer eins'), { ...track(91, 'Fuge'), artists: [{ ...artist, name: twin }] }]), albums: page([album]), artists: page([artist]), playlists: page([null, lists[0]]) },
      }[path]
      return get ? send(200, get) : path.startsWith('/me/top') ? send(403, { error: { message: 'Insufficient client scope' } }) : send(path === '/playlists/p2/items' ? 403 : 404, { error: { message: 'Forbidden' } })
    })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return {
    url: `http://127.0.0.1:${server.address().port}`, log, calls, close: () => server.close(),
    async fakeSdk(p) {
      target = p
      await p.route('https://sdk.scdn.co/spotify-player.js', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK.replaceAll('COVER', `${this.url}/cover.webp`) }))
    },
  }
}

const SDK = `(() => {
  const on = {}
  let playing = false, uri = null, context = null, base = 0, stamp = 0, volume = 1
  const position = () => base + (playing ? performance.now() - stamp : 0)
  const at = (ms) => { base = ms; stamp = performance.now() }
  const track = (u) => ({ uri: u, name: 'Lied ' + u.split(':t').pop(), duration_ms: 200000, artists: [{ name: 'Nordlicht', uri: 'spotify:artist:r1' }], album: { name: 'Tiefdruck', uri: 'spotify:album:a1', images: [{ url: 'COVER', width: 640 }] } })
  const emit = () => on.player_state_changed?.({ paused: !playing, position: position(), duration: 200000, shuffle: false, repeat_mode: 0, context: { uri: context }, track_window: { current_track: track(uri), next_tracks: [track('spotify:track:t9')], previous_tracks: [track('spotify:track:t8')] } })
  const set = (p) => { at(position()); playing = p; emit() }
  window.__sdk = { position, playing: () => playing, volume: () => volume, fail: () => { on.playback_error?.({ message: 'Failed to decode' }); uri = 'spotify:track:t' + (Number(uri.split(':t').pop()) + 1); at(0); playing = true; emit() }, uri: () => uri, start: (b) => { uri = b?.offset?.uri ?? b?.uris?.[0] ?? 'spotify:track:t1'; context = b?.context_uri ?? null; at(0); playing = true; emit() } }
  window.Spotify = { Player: class {
    constructor(o) { this.o = o; volume = o.volume }
    addListener(n, f) { on[n] = f }
    async connect() { this.o.getOAuthToken((t) => t === 'AT' ? on.ready({ device_id: 'MOCK' }) : on.authentication_error({ message: 'Token' })); return true }
    disconnect() { playing = false }
    async pause() { set(false) }
    async resume() { set(true) }
    async seek(ms) { at(ms); emit() }
    async nextTrack() {}
    async previousTrack() {}
    async setVolume(v) { volume = v }
    async activateElement() {}
  } }
  window.onSpotifyWebPlaybackSDKReady()
})()`
