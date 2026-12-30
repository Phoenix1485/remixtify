import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { track } from '@/test-data'
import { combo } from '@/state/shortcuts'
import { clash, djOrder } from './djmix'
import { fitText } from './share'
import { homeOrder, HOME_SECTIONS, moved } from '@/views/home-sections'
import { SETTINGS } from '@/views/settings-index'
import { cleanRules, evaluate, keyDistance, newRule, type Rules } from './smart'

const NOW = 1_800_000_000_000
const DAY = 86_400_000
const rules = (patch: Partial<Rules>): Rules => ({ match: 'all', rules: [], sort: 'title', limit: 0, ...patch })

describe('Intelligente Playlists', () => {
  const list = [
    track(1, { title: 'A', genre: 'Deep House', bpm: 122, key: '8A', likedAt: 5, addedAt: NOW - 5 * DAY }),
    track(2, { title: 'B', genre: 'Techno', bpm: 132, key: '9A', addedAt: NOW - 90 * DAY }),
    track(3, { title: 'C', genre: null, bpm: null, year: 1999, addedAt: NOW - 90 * DAY }),
    track(4, { title: 'D', genre: 'House', bpm: 124, missing: true }),
  ]
  const heard = new Map([[1, { n: 9, last: NOW - DAY }], [2, { n: 2, last: NOW - 80 * DAY }]])
  const ids = (r: Partial<Rules>) => evaluate(rules(r), list, heard, NOW).map((x) => x.id)
  it('verknüpft Regeln mit und oder', () => {
    const house = { field: 'genre' as const, op: 'has', value: 'house', to: '' }
    const fast = { field: 'bpm' as const, op: 'between', value: '130', to: '' }
    expect(ids({ rules: [house] })).toEqual([1])
    expect(ids({ rules: [house, fast] })).toEqual([])
    expect(ids({ rules: [house, fast], match: 'any' })).toEqual([1, 2])
    expect(ids({ rules: [{ ...house, op: 'not' }] })).toEqual([2, 3])
  })
  it('kennt Verlauf, Alter und Tonart', () => {
    expect(ids({ rules: [{ field: 'heard', op: 'before', value: '60', to: '' }] })).toEqual([2, 3])
    expect(ids({ rules: [{ field: 'added', op: 'within', value: '30', to: '' }] })).toEqual([1])
    expect(ids({ rules: [{ field: 'plays', op: 'between', value: '', to: '2' }] })).toEqual([2, 3])
    expect(ids({ rules: [{ field: 'key', op: 'fits', value: '8a', to: '' }] })).toEqual([1, 2])
    expect(ids({ rules: [{ field: 'liked', op: 'no', value: '', to: '' }] })).toEqual([2, 3])
  })
  it('leere Regeln schränken nicht ein, Menge und Reihenfolge gelten', () => {
    expect(ids({ rules: [newRule('genre'), newRule('bpm')], match: 'any' })).toEqual([1, 2, 3])
    expect(ids({ sort: 'plays', limit: 2 })).toEqual([1, 2])
    expect(ids({ sort: 'heard' })).toEqual([3, 2, 1])
    expect(ids({ sort: 'random' })).toEqual(ids({ sort: 'random' }))
  })
  it('verwirft Unbekanntes', () => {
    const r = cleanRules({ match: 'x', rules: [{ field: 'evil' }, { field: 'bpm', op: 'x', value: 7 }], sort: 'z', limit: 1e9 })
    expect(r).toEqual({ match: 'all', rules: [{ field: 'bpm', op: 'between', value: '', to: '' }], sort: 'added', limit: 1000 })
    expect(cleanRules(null).rules).toEqual([])
  })
})

describe('DJ-Mix', () => {
  it('rechnet auf dem Quintenzirkel', () => expect([keyDistance('12A', '1A'), keyDistance('8A', '8B'), keyDistance('8A', '2A'), keyDistance(null, '1A')]).toEqual([1, 1, 6, null]))
  it('steigt im Tempo und stellt Unbekanntes ans Ende', () => {
    const x = (id: number, bpm: number | null, key: string, p = {}) => track(id, { bpm, bpmConfidence: bpm ? 0.9 : 0, key, artist: `A${id}`, ...p })
    const { order, loose } = djOrder([x(1, 132, '8A'), x(2, null, '8A'), x(3, 120, '8A'), x(4, 126, '9A'), x(3, 120, '8A'), x(5, 125, '2B'), x(6, 1, 'x', { source: 'spotify' })])
    const at = (id: number) => order.findIndex((t) => t.id === id)
    expect(at(3) < at(4) && at(4) < at(1)).toBe(true)
    expect([order[0]!.id, order.at(-1)!.id, loose, order.length]).toEqual([3, 2, 1, 5])
  })
  it('bevorzugt passende Tonarten und erkennt doppeltes Tempo', () => {
    const x = (bpm: number, key: string) => track(1, { bpm, bpmConfidence: 0.9, key })
    expect(clash(x(124, '8A'), x(124, '9A'))).toBeLessThan(clash(x(124, '8A'), x(124, '2A')))
    expect(clash(x(174, '8A'), x(87, '8A'))).toBeLessThan(clash(x(174, '8A'), x(130, '8A')))
  })
})

describe('Globale Tasten', () => {
  const press = (keyCode: number, code: string, mods: object) => combo({ ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, keyCode, code, ...mods })
  it('liest Buchstaben nach der Belegung und verlangt eine Zusatztaste', () => {
    // Auf einer deutschen Tastatur liegt Z auf der Taste mit dem Code KeyY.
    expect(press(90, 'KeyY', { ctrlKey: true, altKey: true })).toBe('Control+Alt+KeyZ')
    expect(press(39, 'ArrowRight', { ctrlKey: true })).toBe('Control+ArrowRight')
    expect(press(65, 'KeyA', {})).toBeNull()
    expect(press(17, 'ControlLeft', { ctrlKey: true })).toBeNull()
  })
})

describe('Übersicht', () => {
  it('findet jede Einstellung über die Suche', () => {
    const shown = ['Settings', 'Appearance', 'Connect'].flatMap((f) => [...readFileSync(`src/views/${f}.tsx`, 'utf8').matchAll(/<(?:Setting|Range) title=(?:\{t\('([^']+)'\)\}|"([^"]+)")|<ColorField label=\{t\('([^']+)'\)\}/g)].map((m) => m[1] ?? m[2] ?? m[3]!))
    expect(shown.length).toBeGreaterThan(40)
    const known = new Set(SETTINGS.map((s) => s.title))
    // „Remixtify“ zeigt nur die Version.
    expect(shown.filter((x) => x !== 'Remixtify' && !known.has(x))).toEqual([])
  })
  it('ergänzt neue Abschnitte und verschiebt nur innerhalb der Grenzen', () => {
    const all = HOME_SECTIONS.map((s) => s.id)
    expect(homeOrder({ homeOrder: [] })).toEqual(all)
    const mine = homeOrder({ homeOrder: ['books', 'weg', 'quick', 'books'] })
    expect(mine.slice(0, 3)).toEqual(['books', 'quick', 'listening'])
    expect(mine).toHaveLength(all.length)
    expect(moved(mine, 'books', -1)).toEqual(mine)
    expect(moved(mine, 'books', 1).slice(0, 2)).toEqual(['quick', 'books'])
  })
  it('kürzt Text im geteilten Bild auf die Breite', () => {
    const wide = (s: string) => s.length * 10
    expect([fitText(wide, 'Kurz', 100), fitText(wide, 'Ein langer Titel', 100)]).toEqual(['Kurz', 'Ein lange…'])
  })
})
