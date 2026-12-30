import { en } from './en'

export type Lang = 'de' | 'en'
let current: Lang = 'de'

export const lang = () => current
export function setLang(l: Lang) {
  current = l
  if (typeof document !== 'undefined') document.documentElement.lang = l
}

/** Schlüssel ist der deutsche Text. Englisch kommt aus dem Wörterbuch. */
export function t(key: string, vars?: Record<string, string | number>): string {
  let s = current === 'en' ? (en[key] ?? key) : key
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v))
  return s
}
