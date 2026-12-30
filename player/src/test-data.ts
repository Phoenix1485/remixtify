import type { Track } from './lib/types'

export const track = (id: number, patch: Partial<Track> = {}): Track => ({
  id, uri: `x${id}`, source: 'local', kind: 'music', title: `Titel ${id}`, artist: 'A', album: 'Album', albumArtist: 'A', genre: null, year: null, trackNo: id, discNo: 1, durationMs: 200000,
  cover: null, addedAt: id, missing: false, size: 0, fingerprint: null, codec: null, bitrate: null, credits: [], chapters: [], bpm: null, bpmConfidence: null, firstBeat: null, key: null,
  keyName: null, lufs: null, analysed: true, likedAt: null, positionMs: 0, finished: false, description: null, publishedAt: null, feedId: null, ...patch,
})
