import { FolderPlus, Radio } from 'lucide-react'
import { useState } from 'react'
import { Mark } from '@/components/glyphs'
import { PlayGlyph } from '@/components/glyphs'
import { CaptionButtons } from '@/shell/Topbar'
import { addFolder } from '@/shell/import'
import { api, message } from '@/lib/api'
import { t } from '@/lib/i18n'
import { useApp } from '@/state/app'
import { useSettings } from '@/state/settings'
import { toast } from '@/state/toast'
import { useUi } from '@/state/ui'
import { open } from '@tauri-apps/plugin-dialog'

export function Welcome({ suggested }: { suggested: string }) {
  const set = useSettings((s) => s.set)
  const [name, setName] = useState(suggested)
  const [busy, setBusy] = useState(false)
  const mac = useApp((s) => s.platform) === 'macos'
  const finish = () => set({ onboarded: true, name: name.trim() })
  const demo = async () => {
    setBusy(true)
    try {
      await api.demo(true)
      finish()
    } catch (e) {
      toast({ text: message(e), tone: 'error' })
    } finally {
      setBusy(false)
    }
  }
  const folder = async () => {
    const path = await open({ directory: true, title: t('Musikordner auswählen') })
    if (typeof path !== 'string') return
    // Die Oberfläche ist sofort benutzbar, das Einlesen läuft daneben weiter.
    finish()
    useUi.getState().go('local')
    void addFolder(path)
  }
  return (
    <div className="welcome">
      <div className="absolute inset-x-0 top-0 h-10" data-tauri-drag-region />
      {!mac && <div className="absolute top-0 right-0"><CaptionButtons /></div>}
      <div className="w-full max-w-[440px]">
        <Mark size={56} />
        <h1 className="mt-6 text-[2.5rem] leading-[1.05] font-bold tracking-[-0.04em]">Remixtify</h1>
        <p className="mt-3 text-[1rem] text-soft">{t('Ein Player für deine eigene Musik und dein Spotify.')}</p>
        <label className="mt-8 mb-1.5 block text-[0.8125rem] font-semibold" htmlFor="name">{t('Wie sollen wir dich begrüßen?')}</label>
        <input id="name" className="field" value={name} maxLength={40} placeholder={t('Dein Name')} onChange={(e) => setName(e.target.value)} />
        <div className="mt-6 flex flex-wrap gap-2.5">
          <button type="button" className="btn btn-primary press" onClick={() => void folder()}><FolderPlus size={17} aria-hidden /> {t('Lokale Musik öffnen')}</button>
          <button type="button" className="btn press" disabled={busy} onClick={() => void demo()}><PlayGlyph size={18} /> {t('Demo ansehen')}</button>
        </div>
        <button type="button" className="btn press mt-2.5" onClick={() => { finish(); useUi.getState().go('spotify') }}><Radio size={17} aria-hidden /> {t('Mit Spotify anmelden')}</button>
        <br />
        <button type="button" className="mt-5 text-[0.8125rem] text-soft underline-offset-4 hover:text-ink hover:underline" onClick={finish}>{t('Ohne Musik starten')}</button>
      </div>
    </div>
  )
}
