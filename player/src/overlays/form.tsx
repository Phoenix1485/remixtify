import { useState, type FormEvent } from 'react'
import { message } from '@/lib/api'
import { t } from '@/lib/i18n'

export function useSubmit(run: () => Promise<void>, close: () => void) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await run()
      close()
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(false)
    }
  }
  return { error, busy, submit }
}

export const Buttons = ({ close, busy, label, disabled }: { close: () => void; busy: boolean; label: string; disabled?: boolean }) => (
  <div className="mt-5 flex justify-end gap-2.5"><button type="button" className="btn btn-quiet press" onClick={close}>{t('Abbrechen')}</button><button type="submit" className="btn btn-primary press" disabled={busy || disabled}>{busy ? t('Einen Moment') : label}</button></div>
)
export const Problem = ({ text }: { text: string | null }) => (text ? <p role="alert" className="mt-2 text-[color:var(--danger)]">{text}</p> : null)
