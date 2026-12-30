import type { Settings } from '@/state/settings'

/** Abschnitte der Startseite in ihrer Grundreihenfolge. */
export const HOME_SECTIONS = [
  { id: 'quick', name: 'Schnellzugriff' }, { id: 'listening', name: 'Zuletzt und meistgehört' }, { id: 'playlists', name: 'Deine Playlists' }, { id: 'newest', name: 'Neu in der Bibliothek' },
  { id: 'saved', name: 'Gespeicherte Alben von Spotify' }, { id: 'artists', name: 'Interpreten' }, { id: 'episodes', name: 'Folgen für dich' }, { id: 'books', name: 'Hörbücher' },
] as const
export type SectionId = (typeof HOME_SECTIONS)[number]['id']

/** Gespeicherte Reihenfolge, ergänzt um Abschnitte, die eine neuere Version mitbringt. */
export function homeOrder({ homeOrder: saved }: Pick<Settings, 'homeOrder'>): SectionId[] {
  const all = HOME_SECTIONS.map((s) => s.id)
  const known = [...new Set(saved)].filter((id): id is SectionId => (all as string[]).includes(id))
  return [...known, ...all.filter((id) => !known.includes(id))]
}

export function moved(order: SectionId[], id: SectionId, by: -1 | 1): SectionId[] {
  const at = order.indexOf(id)
  const to = at + by
  if (to < 0 || to >= order.length) return order
  const next = [...order]
  ;[next[at], next[to]] = [next[to]!, next[at]!]
  return next
}
