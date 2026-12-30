import { Check, Undo2, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api, message } from '@/lib/api'
import { clock } from '@/lib/clock'
import { t } from '@/lib/i18n'
import type { LyricLine, Track } from '@/lib/types'
import { player } from '@/state/session'
import { toast } from '@/state/toast'

const stamp = (ms: number) => `[${String(Math.floor(ms / 60000)).padStart(2, '0')}:${((ms / 1000) % 60).toFixed(2).padStart(5, '0')}]`

/** Baut aus Zeilen und getippten Zeiten eine LRC-Datei. Eine leere Schlusszeile beendet die letzte Zeile. */
export const toLrc = (lines: string[], times: number[], endMs: number) => [...lines.slice(0, times.length).map((x, i) => stamp(times[i]!) + x), stamp(endMs)].join('\n')

/** Reaktionszeit beim Mittippen, um so viel liegen die Tastendrücke im Schnitt zu spät. */
const LAG = 180

/** Der Titel läuft von vorn, zu jedem Zeilenanfang kommt ein Tastendruck. Danach ist der Text synchron. */
export function TapSync({ track, lines: raw, close }: { track: Track; lines: LyricLine[]; close: () => void }) {
  const lines = raw.map((x) => x.text).filter(Boolean)
  const [times, setTimes] = useState<number[]>([])
  const list = useRef<HTMLDivElement>(null)
  const done = times.length === lines.length

  const tap = useCallback(() => setTimes((v) => (v.length < lines.length ? [...v, Math.max(v.at(-1) ?? 0, Math.round(clock.now() - LAG))] : v)), [lines.length])
  const undo = useCallback(() => {
    setTimes((v) => {
      if (v.length) player.seek(Math.max(0, (v.at(-2) ?? 0) - 1500))
      return v.slice(0, -1)
    })
  }, [])
  useEffect(() => {
    player.seek(0)
    if (!clock.playing) player.toggle()
  }, [])
  useEffect(() => {
    // Vor allen anderen Kürzeln: Die Leertaste setzt hier Zeitmarken und hält nicht an.
    const keys = (e: KeyboardEvent) => {
      const act = e.key === ' ' || e.key === 'Enter' ? tap : e.key === 'Backspace' ? undo : e.key === 'Escape' ? close : null
      if (!act || ((e.target as HTMLElement).closest?.('button') && e.key === 'Enter')) return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (!e.repeat) act()
    }
    window.addEventListener('keydown', keys, true)
    return () => window.removeEventListener('keydown', keys, true)
  }, [tap, undo, close])
  useEffect(() => {
    list.current?.querySelector('[data-now="true"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [times.length])

  const save = async () => {
    const lrc = toLrc(lines, times, clock.duration)
    try {
      if (track.id < 0) await api.setOwnLyrics(track.id, track.uri, lrc)
      else await api.setLyrics(track.id, { text: lrc })
      toast({ text: t('Text ist jetzt synchron') })
      close()
    } catch (e) {
      toast({ text: message(e), tone: 'error' })
    }
  }
  return (
    <div className="tap">
      <p className="text-soft">{done ? t('Alle Zeilen haben eine Zeit. Speichern übernimmt sie.') : t('Drücke die Leertaste, sobald die helle Zeile beginnt. Rücktaste nimmt die letzte zurück.')}</p>
      <div ref={list} className="tap-lines">
        {lines.map((x, i) => <p key={i} data-now={i === times.length} data-done={i < times.length}>{x}</p>)}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {done ? <button type="button" className="btn btn-primary press" onClick={() => void save()}><Check size={16} aria-hidden /> {t('Speichern')}</button> : <button type="button" className="btn btn-primary press" onClick={tap}>{t('Zeile beginnt')} <span className="tnum">{times.length + 1}/{lines.length}</span></button>}
        <button type="button" className="btn press" disabled={!times.length} onClick={undo}><Undo2 size={16} aria-hidden /> {t('Zurück')}</button>
        <button type="button" className="btn press" onClick={close}><X size={16} aria-hidden /> {t('Abbrechen')}</button>
      </div>
    </div>
  )
}
