import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { t } from '@/lib/i18n'
import { lastFaults, retry } from '@/state/spotify'
import { toast } from '@/state/toast'

/** Ob die WebView den Kopierschutz von Spotify öffnen kann. */
async function protection(): Promise<boolean> {
  try {
    const access = await navigator.requestMediaKeySystemAccess('com.widevine.alpha', [{ initDataTypes: ['cenc'], audioCapabilities: [{ contentType: 'audio/mp4; codecs="mp4a.40.2"', robustness: 'SW_SECURE_CRYPTO' }] }])
    await access.createMediaKeys()
    return true
  } catch {
    return false
  }
}

function sampleRate(): number {
  const c = new AudioContext()
  const { sampleRate } = c
  void c.close()
  return sampleRate
}

const STEPS = [
  { hint: 'Windows-Updates installieren und „Microsoft Edge WebView2“ aktualisieren, dann den PC neu starten.' },
  { hint: 'VPN, Werbeblocker und Virenschutz kurz ausschalten. Sie blockieren manchmal die Freigabe der Titel.' },
  { hint: 'In den Windows-Soundeinstellungen ein anderes Ausgabegerät oder 48000 Hz wählen.' },
  { hint: 'Einen Titel auf open.spotify.com in Edge testen. Springt er dort auch, liegt es nicht an Remixtify.' },
]

export function StuckForm({ close }: { close: () => void }) {
  const [safe, setSafe] = useState<boolean | null>(null)
  useEffect(() => void protection().then(setSafe), [])
  const copy = async () => {
    const s = await api.systemInfo()
    const lines = [`Remixtify ${s.app}`, `Windows: ${s.os}`, `WebView2: ${s.webview}`, `Widevine: ${safe ? 'ok' : 'fehlt'}`, `Ton: ${sampleRate()} Hz`, ...lastFaults.map((x) => `Fehler: ${x}`)]
    await navigator.clipboard.writeText(lines.join('\n'))
    toast({ text: t('Angaben kopiert') })
  }
  return (
    <>
      {safe !== null && <p className="mb-3 font-semibold" role="status">{safe ? t('Der Kopierschutz ist verfügbar. Meist stört dann das Netzwerk oder die Tonausgabe.') : t('Der Kopierschutz (Widevine) fehlt auf diesem PC. Beginne mit dem ersten Schritt.')}</p>}
      <ol className="grid list-decimal gap-2 pl-5 text-soft">{STEPS.map((x) => <li key={x.hint}>{t(x.hint)}</li>)}</ol>
      <div className="mt-5 flex flex-wrap justify-end gap-2.5">
        <button type="button" className="btn press" onClick={() => void copy().catch((e) => toast({ text: String(e), tone: 'error' }))}>{t('Angaben kopieren')}</button>
        <button type="button" className="btn btn-primary press" autoFocus onClick={() => { close(); retry() }}>{t('Erneut versuchen')}</button>
      </div>
    </>
  )
}
