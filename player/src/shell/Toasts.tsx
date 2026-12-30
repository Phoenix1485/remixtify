import { X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { t } from '@/lib/i18n'
import { useToasts, type Toast } from '@/state/toast'

function Item({ toast }: { toast: Toast }) {
  const drop = useToasts((s) => s.drop)
  const left = useRef(toast.ttl)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const started = useRef(0)
  const run = () => {
    started.current = Date.now()
    timer.current = setTimeout(() => drop(toast.id), left.current)
  }
  const hold = () => {
    clearTimeout(timer.current)
    left.current = Math.max(1500, left.current - (Date.now() - started.current))
  }
  useEffect(() => {
    run()
    return () => clearTimeout(timer.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- startet genau einmal je Meldung
  }, [])
  return (
    <motion.div
      layout="position"
      className="toast"
      data-tone={toast.tone}
      role={toast.tone === 'error' ? 'alert' : 'status'}
      initial={{ opacity: 0, transform: 'translateY(10px)' }}
      animate={{ opacity: 1, transform: 'translateY(0px)', transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] } }}
      exit={{ opacity: 0, transform: 'translateY(6px)', transition: { duration: 0.14 } }}
      onPointerEnter={hold}
      onPointerLeave={run}
      onFocus={hold}
      onBlur={run}
    >
      <span className="min-w-0 py-1.5">{toast.text}</span>
      {toast.action && <button type="button" className="press shrink-0 rounded-full px-3 py-2 font-semibold text-action" onClick={() => { toast.action!.run(); drop(toast.id) }}>{toast.action.label}</button>}
      <button type="button" className="icon-btn !h-8 !w-8" aria-label={t('Meldung schließen')} onClick={() => drop(toast.id)}><X size={15} aria-hidden /></button>
    </motion.div>
  )
}

export function Toasts() {
  const items = useToasts((s) => s.items)
  return <div className="toasts"><AnimatePresence initial={false}>{items.map((x) => <Item key={x.id} toast={x} />)}</AnimatePresence></div>
}
