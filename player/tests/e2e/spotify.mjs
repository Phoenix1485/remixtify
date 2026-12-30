// Nachgestellter Spotify-Dienst: Anmeldung, Web API und ein Ersatz für das Web Playback SDK.
import { createServer } from 'node:http'

const artist = { id: 'r1', uri: 'spotify:artist:r1', name: 'Nordlicht', images: [] }
const album = { id: 'a1', uri: 'spotify:album:a1', name: 'Tiefdruck', images: [], artists: [artist], release_date: '2024-02-01', total_tracks: 12, album_type: 'album' }
const track = (n, name = `Lied ${n}`) => ({ id: `t${n}`, uri: `spotify:track:t${n}`, name, artists: [artist], album, duration_ms: 200000 })
const lists = [{ id: 'p1', uri: 'spotify:playlist:p1', name: 'Nachtfahrt', images: null, owner: { id: 'mira', display_name: 'Mira' }, items: { total: 120 }, description: 'Ruhig &amp; <a href="x">weit</a>' }, { id: 'p2', uri: 'spotify:playlist:p2', name: 'Fremd', images: null, owner: { id: 'x', display_name: 'Jemand' } }]
const page = (items, total = items.length, next = null) => ({ items, total, next })

export async function mock() {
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
      if (path === '/authorize') return res.writeHead(302, { Location: `${q.redirect_uri}?code=C&state=${q.state}` }).end()
      if (path === '/api/token') return send(200, { access_token: 'AT', refresh_token: 'RT', expires_in: 3600 })
      if (req.headers.authorization !== 'Bearer AT') return send(401, {})
      if (req.method !== 'GET') {
        const body = raw ? JSON.parse(raw) : null
        calls.push({ method: req.method, path, query: q, body })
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
        '/me/player/recently-played': page([{ track: track(5), played_at: 'x' }, { track: track(5), played_at: 'y' }]),
        '/me/player/devices': { devices: [{ id: 'MOCK', name: 'Remixtify', type: 'Computer', is_active: true, is_restricted: false }] },
        '/me/library/contains': [liked],
        '/playlists/p1': lists[0],
        '/playlists/p1/items': page(rows, 120, next),
        '/playlists/p2': lists[1],
        '/albums/a1': album,
        '/albums/a1/tracks': page([track(1), track(2)].map((x) => ({ ...x, album: undefined }))),
        '/artists/r1': artist,
        '/artists/r1/albums': page([album]),
        '/search': { tracks: page([track(90, 'Treffer eins')]), albums: page([album]), artists: page([artist]), playlists: page([null, lists[0]]) },
      }[path]
      return get ? send(200, get) : send(path === '/playlists/p2/items' ? 403 : 404, { error: { message: 'Forbidden' } })
    })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return {
    url: `http://127.0.0.1:${server.address().port}`, log, calls, close: () => server.close(),
    async fakeSdk(p) {
      target = p
      await p.route('https://sdk.scdn.co/spotify-player.js', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK }))
    },
  }
}

const SDK = `(() => {
  const on = {}
  let playing = false, uri = null, context = null, base = 0, stamp = 0, volume = 1
  const position = () => base + (playing ? performance.now() - stamp : 0)
  const at = (ms) => { base = ms; stamp = performance.now() }
  const track = (u) => ({ uri: u, name: 'Lied ' + u.split(':t').pop(), duration_ms: 200000, artists: [{ name: 'Nordlicht', uri: 'spotify:artist:r1' }], album: { name: 'Tiefdruck', uri: 'spotify:album:a1', images: [] } })
  const emit = () => on.player_state_changed?.({ paused: !playing, position: position(), duration: 200000, shuffle: false, repeat_mode: 0, context: { uri: context }, track_window: { current_track: track(uri), next_tracks: [track('spotify:track:t9')] } })
  const set = (p) => { at(position()); playing = p; emit() }
  window.__sdk = { position, playing: () => playing, volume: () => volume, start: (b) => { uri = b?.offset?.uri ?? b?.uris?.[0] ?? 'spotify:track:t1'; context = b?.context_uri ?? null; at(0); playing = true; emit() } }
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
