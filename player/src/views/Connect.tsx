import { Copy, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Switch } from '@/components/ui'
import { api, message } from '@/lib/api'
import { count } from '@/lib/format'
import { t } from '@/lib/i18n'
import type { RemoteStatus } from '@/lib/types'
import { useApp } from '@/state/app'
import { useSettings } from '@/state/settings'
import { combo, GLOBAL_KEYS, spell } from '@/state/shortcuts'
import { toast } from '@/state/toast'
import { ConfirmButton } from './Profile'
import { Setting } from './Settings'

const fail = (e: unknown) => void toast({ text: t(message(e)), tone: 'error' })

/** Einschalten, QR-Code zeigen, Zugang erneuern. */
export function Phone() {
  const [state, setState] = useState<RemoteStatus | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => void api.remoteStatus().then(setState, fail), [])
  const change = async (on: boolean, renew = false) => {
    setBusy(true)
    try {
      setState(await api.setRemote(on, renew))
    } catch (e) {
      fail(e)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="sheet">
      <Setting title={t('Handy als Fernbedienung')} text={t('Öffnet im eigenen WLAN eine kleine Seite mit Steuerung, Warteschlange und Suche. Beim ersten Mal fragt Windows, ob Remixtify ins Netz darf.')}><Switch label={t('Handy als Fernbedienung')} checked={!!state?.on} disabled={!state || busy} onChange={(on) => void change(on)} /></Setting>
      {state?.on && state.url && (
        <div className="flex flex-wrap items-center gap-6 border-t border-white/10 py-5">
          {state.qr && <img src={`data:image/svg+xml;utf8,${encodeURIComponent(state.qr)}`} alt={t('QR-Code zur Fernbedienung')} width={168} height={168} className="rounded-xl bg-white p-2" />}
          <div className="min-w-[220px] flex-1">
            <p className="font-semibold">{t('Mit der Handykamera scannen')}</p>
            <p className="sub mt-1 max-w-[46ch]">{t('Handy und PC müssen im selben WLAN sein. Wer diesen Code hat, kann die Musik steuern und darin suchen, sonst nichts.')}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn btn-small press" onClick={() => void navigator.clipboard.writeText(state.url!).then(() => toast({ text: t('Adresse kopiert') }), fail)}><Copy size={15} aria-hidden /> {t('Adresse kopieren')}</button>
              <button type="button" className="btn btn-small press" disabled={busy} onClick={() => void change(true, true).then(() => toast({ text: t('Neuer Code. Der alte gilt nicht mehr.') }))}><RefreshCw size={15} aria-hidden /> {t('Neuen Code erzeugen')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export function ListenBrainz() {
  const s = useApp((x) => x.scrobble)
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const connect = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const scrobble = await api.scrobbleConnect(token)
      useApp.setState({ scrobble })
      setToken('')
      toast({ text: t('Mit ListenBrainz verbunden') })
    } catch (err) {
      fail(err)
    } finally {
      setBusy(false)
    }
  }
  const text = s.user
    ? [t('Verbunden als {x}.', { x: s.user }), s.error && t(s.error), s.pending > 0 && t('{n} warten auf den Versand.', { n: count(s.pending, 'Titel', 'Titel') })].filter(Boolean).join(' ')
    : t('Meldet gehörte lokale Titel an dein Konto, sobald sie zur Hälfte oder vier Minuten liefen. Aus, bis du deinen Zugang einträgst. Spotify verbindest du direkt bei ListenBrainz.')
  return (
    <div className="sheet">
      <Setting title="ListenBrainz" text={text}>
        {s.user ? <ConfirmButton label={t('Trennen')} confirm={t('Wirklich trennen')} onConfirm={() => void api.scrobbleDisconnect().then((scrobble) => useApp.setState({ scrobble }), fail)} /> : <button type="button" className="btn btn-small press" onClick={() => void api.openLink('https://listenbrainz.org/settings/').catch(fail)}>{t('Zugang holen')}</button>}
      </Setting>
      {!s.user && (
        <form className="flex items-center gap-2 border-t border-white/10 py-3.5" onSubmit={(e) => void connect(e)}>
          <input className="field flex-1" type="password" autoComplete="off" aria-label={t('User Token von ListenBrainz')} placeholder={t('User Token aus den Einstellungen von ListenBrainz')} value={token} onChange={(e) => setToken(e.target.value)} />
          <button type="submit" className="btn press" disabled={busy || !token.trim()}>{busy ? t('Einen Moment') : t('Verbinden')}</button>
        </form>
      )}
    </div>
  )
}

/** Nimmt die nächste Tastenkombination auf. Entf löscht sie, Escape lässt alles beim Alten. */
function Recorder({ label, value, problem, onChange }: { label: string; value: string; problem?: string; onChange: (v: string) => void }) {
  const [on, setOn] = useState(false)
  return (
    <span className="flex flex-col items-end gap-1">
      <button
        type="button" className="btn btn-small press min-w-[170px] justify-center tnum" aria-label={t('{x}, Taste ändern', { x: label })} aria-pressed={on} onClick={() => setOn(true)} onBlur={() => setOn(false)}
        onKeyDown={(e) => {
          if (!on) return
          e.preventDefault()
          e.stopPropagation()
          e.nativeEvent.stopImmediatePropagation()
          if (e.key === 'Escape') return setOn(false)
          const next = e.key === 'Delete' && !e.ctrlKey && !e.altKey && !e.shiftKey ? '' : combo(e.nativeEvent)
          if (next === null) return
          onChange(next)
          setOn(false)
        }}
      >{on ? t('Tasten drücken') : value ? spell(value) : t('Nicht belegt')}</button>
      {problem && <span className="max-w-[260px] text-right text-[0.75rem] text-[color:var(--danger)]" role="alert">{t(problem)}</span>}
    </span>
  )
}

export function GlobalKeys() {
  const { globalKeys, shortcuts, set } = useSettings()
  const problems = useApp((s) => s.keyProblems)
  return (
    <div className="sheet">
      <Setting title={t('Globale Tasten')} text={t('Wirken auch, während ein anderes Programm oder ein Spiel im Vordergrund ist.')}><Switch label={t('Globale Tasten')} checked={globalKeys} onChange={(v) => set({ globalKeys: v })} /></Setting>
      {globalKeys && GLOBAL_KEYS.map((k) => <div key={k.id} className="setting"><span className="font-semibold">{t(k.name)}</span><Recorder label={t(k.name)} value={shortcuts[k.id] ?? ''} problem={problems[k.id]} onChange={(v) => set({ shortcuts: { ...shortcuts, [k.id]: v } })} /></div>)}
    </div>
  )
}
