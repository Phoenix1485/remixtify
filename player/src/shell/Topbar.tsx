import { getCurrentWindow } from '@tauri-apps/api/window'
import { ChevronLeft, ChevronRight, Copy, Download, House, Minus, PanelLeft, Search, Square, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Cover, initials } from '@/components/Cover'
import { IconButton } from '@/components/ui'
import { t } from '@/lib/i18n'
import { useDialog } from '@/state/actions'
import { useApp } from '@/state/app'
import { useSettings } from '@/state/settings'
import { useRoute, useUi } from '@/state/ui'

const mac = navigator.userAgent.includes('Mac')

export function CaptionButtons() {
  const max = useUi((s) => s.maximized)
  if (mac) return null
  const w = () => getCurrentWindow()
  return (
    <div className="caption">
      <button type="button" aria-label={t('Minimieren')} onClick={() => void w().minimize()}><Minus size={16} strokeWidth={1.5} aria-hidden /></button>
      <button type="button" aria-label={max ? t('Wiederherstellen') : t('Maximieren')} onClick={() => void w().toggleMaximize()}>
        {max ? <Copy size={13} strokeWidth={1.5} className="-scale-x-100" aria-hidden /> : <Square size={12} strokeWidth={1.6} aria-hidden />}
      </button>
      <button type="button" data-close aria-label={t('Schließen')} onClick={() => void w().close()}><X size={17} strokeWidth={1.5} aria-hidden /></button>
    </div>
  )
}

export function Topbar({ narrow, compact }: { narrow: boolean; compact: boolean }) {
  const { index, history, go, back, forward } = useUi()
  const name = useSettings((s) => s.name)
  const collapsed = useSettings((s) => s.sidebarCollapsed)
  const set = useSettings((s) => s.set)
  const update = useApp((s) => s.update)
  const route = useRoute()
  const input = useRef<HTMLInputElement>(null)
  const onSearch = route.view === 'search'
  const query = onSearch ? ((route.state.q as string | undefined) ?? '') : ''

  useEffect(() => {
    const focus = () => input.current?.focus()
    window.addEventListener('focus-search', focus)
    return () => window.removeEventListener('focus-search', focus)
  }, [])

  const type = (q: string) => {
    if (!onSearch) go('search', undefined, { q })
    else useUi.getState().remember({ q })
  }

  return (
    <header className="topbar" data-tauri-drag-region>
      <div className="flex items-center gap-2.5" data-tauri-drag-region>
        {!narrow && (
          <span className="pillbar"><IconButton label={collapsed ? t('Seitenleiste ausklappen') : t('Seitenleiste einklappen')} side="bottom" disabled={compact} onClick={() => set({ sidebarCollapsed: !collapsed })}><PanelLeft size={18} strokeWidth={1.7} /></IconButton></span>
        )}
        <span className="pillbar">
          <IconButton label={t('Zurück')} keys="Alt+←" side="bottom" disabled={index === 0} onClick={back}><ChevronLeft size={20} strokeWidth={1.7} /></IconButton>
          {!narrow && <IconButton label={t('Vorwärts')} keys="Alt+→" side="bottom" disabled={index >= history.length - 1} onClick={forward}><ChevronRight size={20} strokeWidth={1.7} /></IconButton>}
        </span>
      </div>
      <div className="flex min-w-0 items-center gap-2.5" data-tauri-drag-region>
        {!narrow && (
          <span className="pillbar"><IconButton label={t('Startseite')} side="bottom" data-on={route.view === 'home'} className="!h-10 !w-10" onClick={() => go('home')}><House size={19} strokeWidth={1.7} fill={route.view === 'home' ? 'currentColor' : 'none'} /></IconButton></span>
        )}
        <label className="searchbar">
          <Search size={16} strokeWidth={1.8} aria-hidden />
          <span className="sr">{t('Suchen')}</span>
          <input
            ref={input}
            type="search"
            value={query}
            placeholder={t('Titel, Interpreten, Alben oder Podcasts suchen')}
            onFocus={() => !onSearch && go('search')}
            onChange={(e) => type(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && query) {
                e.stopPropagation()
                type('')
              }
            }}
          />
          {!narrow && <button type="button" className="kbd press" aria-label={t('Schnellsuche öffnen')} onClick={(e) => { e.preventDefault(); useUi.getState().setOverlay('search') }}>{mac ? '⌘K' : 'Strg K'}</button>}
        </label>
      </div>
      <div className="flex items-center justify-end gap-2 self-stretch" data-tauri-drag-region>
        {update.phase === 'ready' && <button type="button" className="btn btn-small btn-primary press" title={t('Version {x} ist bereit', { x: update.version })} onClick={() => useDialog.getState().open({ kind: 'update', version: update.version })}><Download size={15} strokeWidth={2} aria-hidden /> {!narrow && t('Update')}<span className={narrow ? 'sr' : 'hidden'}>{t('Update')}</span></button>}
        <button type="button" className="press rounded-full" aria-label={t('Profil öffnen')} title={t('Profil')} onClick={() => go('profile')}>
          {name ? <span className="grid h-9 w-9 place-items-center rounded-full bg-[color:var(--action)] text-[0.8125rem] font-bold text-[#17142b]">{initials(name)}</span> : <Cover id={null} name="L" round className="h-9 w-9" />}
        </button>
        <CaptionButtons />
      </div>
    </header>
  )
}
