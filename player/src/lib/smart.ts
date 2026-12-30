import type { Track } from './types'

export type Kind = 'text' | 'range' | 'flag' | 'days' | 'key'
export const FIELDS = [
  { id: 'genre', name: 'Genre', kind: 'text' }, { id: 'artist', name: 'Interpret', kind: 'text' }, { id: 'album', name: 'Album', kind: 'text' }, { id: 'title', name: 'Titel', kind: 'text' },
  { id: 'bpm', name: 'Tempo', kind: 'range', unit: 'BPM' }, { id: 'key', name: 'Tonart', kind: 'key' }, { id: 'year', name: 'Jahr', kind: 'range' }, { id: 'minutes', name: 'Dauer', kind: 'range', unit: 'Min.' },
  { id: 'liked', name: 'Lieblingssong', kind: 'flag' }, { id: 'added', name: 'Hinzugefügt', kind: 'days' }, { id: 'heard', name: 'Zuletzt gehört', kind: 'days' }, { id: 'plays', name: 'Wiedergaben', kind: 'range' },
] as const satisfies readonly { id: string; name: string; kind: Kind; unit?: string }[]
export type FieldId = (typeof FIELDS)[number]['id']

export const OPS: Record<Kind, readonly { id: string; name: string }[]> = {
  text: [{ id: 'has', name: 'enthält' }, { id: 'not', name: 'enthält nicht' }],
  range: [{ id: 'between', name: 'zwischen' }],
  flag: [{ id: 'yes', name: 'ja' }, { id: 'no', name: 'nein' }],
  days: [{ id: 'within', name: 'in den letzten Tagen' }, { id: 'before', name: 'länger her als Tage' }],
  key: [{ id: 'fits', name: 'passt zu' }],
}
export const SORTS = [
  { id: 'added', name: 'Zuletzt hinzugefügt' }, { id: 'title', name: 'Name' }, { id: 'artist', name: 'Interpret' }, { id: 'bpm', name: 'Tempo' },
  { id: 'plays', name: 'Meistgehört' }, { id: 'heard', name: 'Am längsten nicht gehört' }, { id: 'random', name: 'Zufällig, täglich neu' },
] as const
export type SortId = (typeof SORTS)[number]['id']

export interface Rule { field: FieldId; op: string; value: string; to: string }
export interface Rules { match: 'all' | 'any'; rules: Rule[]; sort: SortId; limit: number }
/** Wiedergaben je Titel: Anzahl und Zeitpunkt der letzten. */
export type Heard = Map<number, { n: number; last: number }>

export const fieldOf = (id: FieldId) => FIELDS.find((f) => f.id === id)!
export const newRule = (field: FieldId): Rule => ({ field, op: OPS[fieldOf(field).kind][0]!.id, value: '', to: '' })

const DAY = 86_400_000
const num = (s: string) => {
  const n = Number(s.replace(',', '.'))
  return s.trim() && Number.isFinite(n) ? n : null
}

/** Schritte auf dem Quintenzirkel in Camelot-Schreibweise, 0 und 1 klingen zusammen. */
export function keyDistance(a: string | null, b: string | null): number | null {
  const read = (k: string | null) => /^(\d{1,2})([AB])$/i.exec(k?.trim() ?? '')
  const [x, y] = [read(a), read(b)]
  if (!x || !y) return null
  const [i, j] = [Number(x[1]), Number(y[1])]
  return Math.min((i - j + 12) % 12, (j - i + 12) % 12) + (x[2]!.toUpperCase() === y[2]!.toUpperCase() ? 0 : 1)
}

/** Eine Regel ohne Eingabe schränkt nichts ein. */
export const blank = (r: Rule) => {
  const { kind } = fieldOf(r.field)
  return kind === 'flag' ? false : kind === 'range' ? num(r.value) === null && num(r.to) === null : kind === 'text' || kind === 'key' ? !r.value.trim() : num(r.value) === null
}

function fits(r: Rule, x: Track, heard: Heard, now: number): boolean {
  switch (r.field) {
    case 'genre': case 'artist': case 'album': case 'title': {
      const has = (x[r.field] ?? '').toLowerCase().includes(r.value.trim().toLowerCase())
      return r.op === 'not' ? !has : has
    }
    case 'liked': return (r.op === 'yes') === !!x.likedAt
    case 'key': return (keyDistance(x.key, r.value) ?? 99) <= 1
    case 'added': case 'heard': {
      const at = r.field === 'added' ? x.addedAt : (heard.get(x.id)?.last ?? 0)
      const recent = now - at <= num(r.value)! * DAY
      return r.op === 'within' ? recent : !recent
    }
    default: {
      const v = { bpm: x.bpm, year: x.year, minutes: x.durationMs / 60_000, plays: heard.get(x.id)?.n ?? 0 }[r.field]
      const [a, b] = [num(r.value), num(r.to)]
      return v !== null && (a === null || v >= a) && (b === null || v <= b)
    }
  }
}

/** Gleicher Tag, gleiche Reihenfolge. Sonst spränge die Liste bei jeder Aktualisierung. */
const shuffled = (id: number, day: number) => {
  let h = (id * 2654435761 + day * 40503) >>> 0
  h ^= h >>> 15
  h = Math.imul(h, 2246822519) >>> 0
  return (h ^ (h >>> 13)) >>> 0
}

export function evaluate(r: Rules, music: Track[], heard: Heard, now = Date.now()): Track[] {
  const rules = r.rules.filter((x) => !blank(x))
  const test = (x: Track) => (r.match === 'any' && rules.length ? rules.some((y) => fits(y, x, heard, now)) : rules.every((y) => fits(y, x, heard, now)))
  const n = (x: Track) => heard.get(x.id)?.n ?? 0
  const last = (x: Track) => heard.get(x.id)?.last ?? 0
  const day = Math.floor(now / DAY)
  const by: Record<SortId, (a: Track, b: Track) => number> = {
    added: (a, b) => b.addedAt - a.addedAt, title: (a, b) => a.title.localeCompare(b.title, 'de'), artist: (a, b) => a.artist.localeCompare(b.artist, 'de') || a.title.localeCompare(b.title, 'de'),
    bpm: (a, b) => (a.bpm ?? 999) - (b.bpm ?? 999), plays: (a, b) => n(b) - n(a), heard: (a, b) => last(a) - last(b), random: (a, b) => shuffled(a.id, day) - shuffled(b.id, day),
  }
  const list = music.filter((x) => !x.missing && test(x)).sort((a, b) => by[r.sort](a, b) || a.id - b.id)
  return r.limit > 0 ? list.slice(0, r.limit) : list
}

/** Regeln kommen aus der Datenbank oder einer Sicherung, deshalb zählt nur, was die App kennt. */
export function cleanRules(raw: unknown): Rules {
  const x = (raw ?? {}) as Partial<Rules>
  const text = (v: unknown) => (typeof v === 'string' ? v.slice(0, 80) : '')
  const rules = (Array.isArray(x.rules) ? x.rules : []).flatMap((r): Rule[] => {
    const f = FIELDS.find((y) => y.id === r?.field)
    if (!f) return []
    return [{ field: f.id, op: OPS[f.kind].some((o) => o.id === r.op) ? r.op : OPS[f.kind][0]!.id, value: text(r.value), to: text(r.to) }]
  })
  return {
    match: x.match === 'any' ? 'any' : 'all', rules: rules.slice(0, 20), sort: SORTS.some((s) => s.id === x.sort) ? x.sort! : 'added',
    limit: typeof x.limit === 'number' && Number.isFinite(x.limit) ? Math.min(1000, Math.max(0, Math.round(x.limit))) : 100,
  }
}

const rule = (field: FieldId, op: string, value = '', to = ''): Rule => ({ field, op, value, to })
export const TEMPLATES: { name: string; rules: Rules }[] = [
  { name: 'Lange nicht gehört', rules: { match: 'all', rules: [rule('liked', 'yes'), rule('heard', 'before', '60')], sort: 'heard', limit: 50 } },
  { name: 'Neu dabei', rules: { match: 'all', rules: [rule('added', 'within', '30')], sort: 'added', limit: 100 } },
  { name: 'Warm-up', rules: { match: 'all', rules: [rule('bpm', 'between', '118', '126')], sort: 'bpm', limit: 50 } },
  { name: 'Dauerläufer', rules: { match: 'all', rules: [rule('plays', 'between', '5')], sort: 'plays', limit: 50 } },
]
