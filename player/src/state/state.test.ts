import { beforeEach, describe, expect, it } from 'vitest'
import { track } from '@/test-data'
import type { Entry } from '@/lib/types'
import { buildItems, targetOf } from '@/shell/Queue'
import { sortEntries } from '@/shell/Sidebar'
import { buildIndex, primaryArtist, rank, score, similar } from './library'
import { DEFAULTS, exportTheme, importTheme, sanitize } from './settings'
import { closeTop, useUi } from './ui'

describe('Einstellungen', () => {
  it('verwirft falsche Typen und begrenzt Werte', () => {
    const s = sanitize({ blur: 900, glow: 'viel', mode: 'neon', accent: 'rot', font: 'serif', lyricsFx: { reveal: 'jump', move: 'x' }, fremd: 1 })
    expect(s.blur).toBe(48)
    expect(s.glow).toBe(DEFAULTS.glow)
    expect(s.mode).toBe('glass')
    expect(s.accent).toBeNull()
    expect(s.font).toBe('serif')
    expect(s.lyricsFx).toEqual({ reveal: 'jump', move: 'lift', ink: 'white' })
    expect('fremd' in s).toBe(false)
    expect(sanitize(null)).toEqual(DEFAULTS)
  })
  it('exportiert ein Theme ohne persönliche Daten und liest es zurück', () => {
    const mine = { ...DEFAULTS, name: 'Geheim', accent: '#ff8800', look: 'fire', searches: ['x'], discordId: '123' }
    const text = exportTheme(mine, 'T')
    expect(text).not.toContain('Geheim')
    expect(text).not.toContain('discord')
    const back = importTheme(text, { ...DEFAULTS, name: 'Anderer' })
    expect([back.accent, back.look, back.name]).toEqual(['#ff8800', 'fire', 'Anderer'])
  })
  it('lehnt fremde Dateien ab und ignoriert eingeschmuggelte Felder', () => {
    expect(() => importTheme('{', DEFAULTS)).toThrow()
    expect(() => importTheme('{"a":1}', DEFAULTS)).toThrow()
    const s = importTheme(JSON.stringify({ format: 'remixtify-theme', theme: { name: 'X', discord: true, blur: 3 } }), DEFAULTS)
    expect([s.name, s.discord, s.blur]).toEqual(['', false, 3])
  })
})

describe('Bibliothek', () => {
  const list = [
    track(1, { title: 'Nachtfähre', artist: 'Mira West', album: 'Nachtfahrten', albumArtist: 'Mira West', trackNo: 2 }),
    track(2, { title: 'Kiosk', artist: 'Mira West feat. Ode', album: 'Nachtfahrten', albumArtist: 'Mira West', trackNo: 1 }),
    track(3, { title: 'Straße', artist: 'Kontor', album: 'Solo', albumArtist: 'Kontor', likedAt: 5 }),
    track(4, { title: 'Folge', kind: 'episode' }),
    track(5, { title: 'K1', kind: 'chapter', album: 'Buch', albumArtist: 'Autor' }),
  ]
  it('bildet Alben, Singles, Bücher und Interpreten', () => {
    const x = buildIndex(list)
    const album = [...x.albums.values()].find((a) => a.title === 'Nachtfahrten')!
    expect(album.tracks.map((t) => t.id)).toEqual([2, 1])
    expect([...x.albums.values()].find((a) => a.title === 'Solo')!.type).toBe('single')
    expect(x.artists.get('Mira West')!.tracks).toHaveLength(2)
    expect(x.artists.has('Mira West feat. Ode')).toBe(false)
    expect([x.books.size, x.episodes.length, x.liked[0]!.id]).toEqual([1, 1, 3])
  })
  it('sucht ohne Umlaute, Akzente und ß', () => {
    expect(score('nachtfahre', 'Nachtfähre')).toBeGreaterThan(0)
    expect(score('strasse', 'Straße')).toBe(100)
    expect(score('mira kiosk', 'Kiosk', 'Mira West')).toBeGreaterThan(0)
    expect(score('xyz', 'Kiosk')).toBe(0)
    expect(rank(list, 'k', (t) => [t.title], 5)[0]!.title).toBe('Kiosk')
  })
  it('erkennt Hauptinterpreten', () => expect(['A feat. B', 'A ft. B', 'A; B', 'Feature'].map(primaryArtist)).toEqual(['A', 'A', 'A', 'Feature']))
  it('schlägt nach Tags Ähnliches vor', () => {
    const seed = track(1, { genre: 'House', bpm: 124, key: '8A' })
    const pool = [seed, track(2, { genre: 'House', bpm: 126, key: '8A', artist: 'B' }), track(3, { genre: 'Folk', artist: 'C' }), track(4, { genre: 'House', missing: true })]
    expect(similar(seed, pool).map((t) => t.id)).toEqual([2])
  })
  it('hält angeheftete Einträge oben in fester Reihenfolge', () => {
    const e = (id: string, at: number) => ({ kind: 'album', id, title: id, sub: '', at })
    const r = sortEntries([e('a', 1), e('b', 2), e('c', 3)], 'recent', [{ kind: 'album', id: 'a' }])
    expect(r.map((x) => x.id)).toEqual(['a', 'c', 'b'])
  })
})

describe('Warteschlange', () => {
  const entry = (id: number, manual: boolean): Entry => ({ id, trackId: 1, manual })
  const items = buildItems([entry(1, true), entry(2, true)], [entry(3, false), entry(4, false)], 'N', 'D')
  it('verschiebt innerhalb und zwischen den Abschnitten', () => {
    expect(targetOf(items, 1, 2)).toEqual({ manual: true, index: 1 })
    expect(targetOf(items, 4, 1)).toEqual({ manual: true, index: 0 })
    expect(targetOf(items, 1, 5)).toEqual({ manual: false, index: 2 })
    expect(targetOf(items, 0, 3)).toBeNull()
  })
})

describe('Navigation', () => {
  beforeEach(() => useUi.setState({ history: [{ view: 'home', key: 0, state: {} }], index: 0, stage: 'none', panel: null, overlay: null }))
  it('merkt Filter je Verlaufseintrag und verwirft den Vorwärtszweig', () => {
    const { go, back, remember } = useUi.getState()
    go('library')
    remember({ filter: 'album' })
    go('album', 'x')
    back()
    expect(useUi.getState().history[1]!.state).toEqual({ filter: 'album' })
    expect(useUi.getState().direction).toBe(-1)
    go('liked')
    expect(useUi.getState().history.map((r) => r.view)).toEqual(['home', 'library', 'liked'])
    go('liked')
    expect(useUi.getState().history).toHaveLength(3)
  })
  it('schließt mit Escape eine Ebene nach der anderen', () => {
    useUi.getState().setStage('player')
    useUi.getState().setStage('cinema')
    useUi.setState({ overlay: 'search' })
    const seen: string[] = []
    while (closeTop()) seen.push(`${useUi.getState().overlay}/${useUi.getState().stage}`)
    expect(seen).toEqual(['null/cinema', 'null/player', 'null/none'])
  })
})
