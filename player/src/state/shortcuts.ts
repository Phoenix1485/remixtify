import { api, message } from '@/lib/api'
import { t } from '@/lib/i18n'
import { useApp } from './app'
import { useSettings } from './settings'

export const GLOBAL_KEYS = [
  { id: 'toggle', name: 'Wiedergabe und Pause' }, { id: 'next', name: 'Nächster Titel' }, { id: 'previous', name: 'Vorheriger Titel' }, { id: 'like', name: 'Herz für den laufenden Titel' },
  { id: 'volumeUp', name: 'Lauter' }, { id: 'volumeDown', name: 'Leiser' }, { id: 'mini', name: 'Mini-Player öffnen und schließen' }, { id: 'show', name: 'Remixtify nach vorn holen' },
] as const

const NAMES: Record<string, string> = { Control: 'Strg', Shift: 'Umschalt', Space: 'Leertaste', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' }
export const spell = (combo: string) => combo.split('+').map((k) => t(NAMES[k] ?? k.replace(/^(Key|Digit)/, ''))).join(' + ')

/** Macht aus einem Tastendruck eine Kombination. Ohne Zusatztaste oder nur mit ihr allein gibt es keine. */
export function combo(e: Pick<KeyboardEvent, 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey' | 'keyCode' | 'code'>): string | null {
  if (/^(Control|Alt|Shift|Meta)/.test(e.code) || e.metaKey || !(e.ctrlKey || e.altKey || e.shiftKey)) return null
  // Mit Strg+Alt liefert `key` das AltGr-Zeichen und `code` kennt die Belegung nicht. Die Nummer der Taste stimmt immer.
  const k = e.keyCode
  const key = k >= 65 && k <= 90 ? `Key${String.fromCharCode(k)}` : k >= 48 && k <= 57 ? `Digit${k - 48}` : /^(Space|Arrow\w+|F\d{1,2}|Home|End|PageUp|PageDown|Insert|Delete)$/.test(e.code) ? e.code : null
  return key && [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift', key].filter(Boolean).join('+')
}

export async function applyShortcuts() {
  const { globalKeys, shortcuts } = useSettings.getState()
  try {
    useApp.setState({ keyProblems: await api.setShortcuts(globalKeys ? shortcuts : {}) })
  } catch (e) {
    console.error('Globale Tasten:', message(e))
  }
}
