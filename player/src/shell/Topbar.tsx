import { getCurrentWindow } from '@tauri-apps/api/window'
import { ChevronLeft, ChevronRight, Download, House, PanelLeft, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { initials } from '@/components/Cover'
import { IconButton } from '@/components/ui'
import { t } from '@/lib/i18n'
import { useDialog } from '@/state/actions'
import { useApp } from '@/state/app'
import { useSettings } from '@/state/settings'
import { picture, useSpotify } from '@/state/spotify'
import { useRoute, useUi } from '@/state/ui'

const mac = navigator.userAgent.includes('Mac')

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

/** Eigene Fensterknöpfe als Kapsel im Stil der übrigen Leisten. */
export function CaptionButtons() {
  const max = useUi((s) => s.maximized)
  if (mac) return null
  const w = () => getCurrentWindow()
  return (
    <div className="caption" data-max={max}>
      <button type="button" aria-label={t('Minimieren')} title={t('Minimieren')} onClick={() => void w().minimize()}><svg viewBox="0 0 16 16" {...stroke} aria-hidden><path className="m-line" d="M4 8.5h8" /></svg></button>
      <button type="button" aria-label={max ? t('Wiederherstellen') : t('Maximieren')} title={max ? t('Wiederherstellen') : t('Maximieren')} onClick={() => void w().toggleMaximize()}>
        <svg viewBox="0 0 16 16" {...stroke} aria-hidden>{max ? <><path d="M7 3.6h3.6a1.8 1.8 0 0 1 1.8 1.8V9" /><rect className="m-box" x="3.6" y="6" width="6.4" height="6.4" rx="1.8" /></> : <rect className="m-box" x="4" y="4" width="8" height="8" rx="2.4" />}</svg>
      </button>
      <button type="button" data-close aria-label={t('Schließen')} title={t('Schließen')} onClick={() => void w().close()}><svg viewBox="0 0 16 16" {...stroke} aria-hidden><path className="m-x" d="M4.6 4.6l6.8 6.8M11.4 4.6l-6.8 6.8" /></svg></button>
    </div>
  )
}

/** Profilbild: von Spotify, sonst Initialen. */
export function Avatar({ size }: { size: number }) {
  const name = useSettings((s) => s.name)
  const me = useSpotify((s) => s.me)
  const url = picture(me?.images)
  const [broken, setBroken] = useState<string | null>(null)
  if (url && broken !== url) return <img src={url} alt="" width={size} height={size} draggable={false} className="rounded-full object-cover" style={{ width: size, height: size }} onError={() => setBroken(url)} />
  return <span className="grid place-items-center rounded-full bg-[linear-gradient(145deg,var(--action),var(--second))] font-bold text-[#17142b]" style={{ width: size, height: size, fontSize: size * 0.36 }}>{initials(me?.display_name || name || 'L')}</span>
}

export function Topbar({ narrow, compact, dock }: { narrow: boolean; compact: boolean; dock: boolean }) {
  const { index, history, go, back, forward } = useUi()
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
          <Avatar size={36} />
        </button>
        {!dock && <CaptionButtons />}
      </div>
    </header>
  )
}
