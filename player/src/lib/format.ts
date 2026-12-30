import { lang, t } from './i18n'

const locale = () => (lang() === 'de' ? 'de-DE' : 'en-GB')

export function clockTime(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`
}

export function longDuration(ms: number): string {
  const min = Math.round(ms / 60000)
  if (min < 60) return t('{n} Min.', { n: Math.max(1, min) })
  const h = Math.floor(min / 60)
  return min % 60 ? t('{h} Std. {m} Min.', { h, m: min % 60 }) : t('{h} Std.', { h })
}

export function bytes(n: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let i = 0
  while (n >= 1000 && i < units.length - 1) {
    n /= 1000
    i++
  }
  return `${n.toLocaleString(locale(), { maximumFractionDigits: n < 10 && i > 0 ? 1 : 0 })} ${units[i]}`
}

export const number = (n: number, digits = 0) => n.toLocaleString(locale(), { maximumFractionDigits: digits })

export const count = (n: number, one: string, many: string) => `${number(n)} ${t(n === 1 ? one : many)}`

export const date = (ms: number, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(ms).toLocaleDateString(locale(), opts)

export function dayLabel(ms: number, now = Date.now()): string {
  const day = (x: number) => {
    const d = new Date(x)
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)
  }
  const diff = day(now) - day(ms)
  if (diff === 0) return t('Heute')
  if (diff === 1) return t('Gestern')
  return date(ms, { weekday: 'long', day: 'numeric', month: 'long' })
}

export const wallClock = (d = new Date()) => d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })
