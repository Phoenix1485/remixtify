import { House, LibraryBig, ListMusic, Search } from 'lucide-react'
import { MotionConfig } from 'motion/react'
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Provider } from '@/components/ui'
import { api } from '@/lib/api'
import { t } from '@/lib/i18n'
import { applyTheme, isPerformance } from '@/lib/theme'
import type { Palette } from '@/lib/types'
import { Dialogs } from '@/overlays/Dialogs'
import { QuickSearch } from '@/overlays/QuickSearch'
import { Welcome } from '@/overlays/Welcome'
import { ContextMenu } from '@/shell/ContextMenu'
import { handleKey } from '@/shell/keys'
import { Pages } from '@/shell/Pages'
import { PlayBar } from '@/shell/PlayBar'
import { QueuePanel } from '@/shell/Queue'
import { DjBackdrop } from '@/shell/Extras'
import { SidePlayer } from '@/shell/SidePlayer'
import { Sidebar } from '@/shell/Sidebar'
import { Toasts } from '@/shell/Toasts'
import { Topbar } from '@/shell/Topbar'
import { Flyer, preloadCover } from '@/stage/CoverSlot'
import { warmLyrics } from '@/stage/lyrics'
import { Stage } from '@/stage/Stage'
import { useApp } from '@/state/app'
import { useCurrentTrack } from '@/state/session'
import { useSettings } from '@/state/settings'
import { useRoute, useUi } from '@/state/ui'

const Mix = lazy(() => import('@/overlays/Mix').then((m) => ({ default: m.Mix })))
const Recap = lazy(() => import('@/overlays/Recap').then((m) => ({ default: m.Recap })))

export function useWindowSize() {
  const [size, set] = useState({ w: window.innerWidth, h: window.innerHeight })
  useEffect(() => {
    const f = () => set({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  return size
}

/** Palette des laufenden Covers. Eine späte Antwort des vorherigen Titels wird verworfen. */
export function useCoverPalette(): Palette | null {
  const track = useCurrentTrack()
  const [value, setValue] = useState<Palette | null>(null)
  const cover = track?.cover ?? null
  useEffect(() => {
    if (!cover) return setValue(null)
    let gone = false
    api.palette(cover).then((p) => !gone && setValue(p), () => !gone && setValue(null))
    return () => {
      gone = true
    }
  }, [cover])
  return value
}

export function useTheme() {
  const settings = useSettings()
  const palette = useCoverPalette()
  const [env, setEnv] = useState({ systemReduced: matchMedia('(prefers-reduced-motion: reduce)').matches, focused: true })
  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)')
    const f = () => setEnv((e) => ({ ...e, systemReduced: m.matches }))
    const focus = (e: Event) => setEnv((x) => ({ ...x, focused: (e as CustomEvent<boolean>).detail }))
    m.addEventListener('change', f)
    window.addEventListener('app-focus', focus)
    return () => {
      m.removeEventListener('change', f)
      window.removeEventListener('app-focus', focus)
    }
  }, [])
  // Vor dem ersten Bild, damit das Theme nicht sichtbar umspringt.
  useLayoutEffect(() => applyTheme(settings, palette, env), [settings, palette, env])
  const quiet = settings.performance === 'on'
  useEffect(() => void api.setEfficiency(quiet).catch(() => {}), [quiet])
  return { reduced: settings.reducedMotion === 'on' || (settings.reducedMotion === 'system' && env.systemReduced), perf: isPerformance(settings, env.focused) }
}

function DropHint() {
  const [n, setN] = useState(0)
  useEffect(() => {
    const f = (e: Event) => setN((e as CustomEvent<number>).detail)
    window.addEventListener('files', f)
    return () => window.removeEventListener('files', f)
  }, [])
  if (!n) return null
  return <div className="fixed inset-3 z-[95] grid place-items-center rounded-[26px] border-2 border-dashed border-[color:var(--action)] bg-black/70 text-[1.25rem] font-bold" aria-hidden>{t('Loslassen, um Musik aufzunehmen')}</div>
}

function MobileNav() {
  const { go } = useUi.getState()
  const route = useRoute()
  const panel = useUi((s) => s.panel)
  const item = (view: 'home' | 'search' | 'library', label: string, Icon: typeof House) => <button type="button" aria-current={route.view === view ? 'page' : undefined} onClick={() => go(view)}><Icon size={21} strokeWidth={1.8} aria-hidden />{label}</button>
  return (
    <nav className="mobile-nav" aria-label={t('Hauptnavigation')}>
      {item('home', t('Start'), House)}{item('search', t('Suchen'), Search)}{item('library', t('Bibliothek'), LibraryBig)}
      <button type="button" aria-pressed={panel === 'queue'} onClick={() => useUi.getState().setPanel(panel === 'queue' ? null : 'queue')}><ListMusic size={21} strokeWidth={1.8} aria-hidden />{t('Danach')}</button>
    </nav>
  )
}

export default function App() {
  const { w } = useWindowSize()
  const { reduced } = useTheme()
  const error = useApp((s) => s.error)
  const lang = useSettings((s) => s.language)
  const onboarded = useSettings((s) => s.onboarded)
  const name = useSettings((s) => s.name)
  const { sidebarWidth, sidebarCollapsed, playerDock, dj } = useSettings()
  const stage = useUi((s) => s.stage)
  const panel = useUi((s) => s.panel)
  const overlay = useUi((s) => s.overlay)
  const track = useCurrentTrack()
  const root = useRef<HTMLDivElement>(null)
  const [used, setUsed] = useState({ mix: false, recap: false })
  if (overlay === 'mix' && !used.mix) setUsed({ ...used, mix: true })
  if (overlay === 'recap' && !used.recap) setUsed({ ...used, recap: true })

  useEffect(() => {
    window.addEventListener('keydown', handleKey)
    const block = (e: MouseEvent) => (e.target as HTMLElement).closest('input, textarea, [data-selectable]') || e.preventDefault()
    window.addEventListener('contextmenu', block)
    return () => {
      window.removeEventListener('keydown', handleKey)
      window.removeEventListener('contextmenu', block)
    }
  }, [])
  useEffect(() => preloadCover(track), [track])
  // Nur bei einem neuen Titel, nicht wenn dessen Cover nachkommt.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => warmLyrics(track), [track?.id])

  const narrow = w < 760
  const compact = w < 1100
  const collapsed = compact || sidebarCollapsed
  // Ab 1440 Pixeln bleibt die Navigation bei höchstens 304 Pixeln, sofern der Nutzer nichts Breiteres wählt.
  const rail = narrow ? 0 : collapsed ? 72 : sidebarWidth
  const float = w - rail - 28 - 372 < 680
  const covered = stage !== 'none'
  // Rechts braucht der Player Platz, in schmalen Fenstern bleibt er unten.
  const dock = playerDock === 'right' && !compact

  const shade = useCallback((top: number) => root.current?.style.setProperty('--shade', String(Math.min(1, top / 72))), [])

  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>
      <Provider>
        <div key={lang} ref={root} data-dock={dock ? 'right' : 'bottom'} data-dj={dj && !reduced} style={{ ['--rail' as string]: `${rail}px` }}>
          <div className="backdrop" />
          {dj && !reduced && <DjBackdrop covered={covered} />}
          <div className="app" data-covered={covered} inert={covered || !onboarded}>
            {!narrow && <Sidebar collapsed={collapsed} />}
            <div className="main"><Topbar narrow={narrow} compact={compact} dock={dock} /><Pages onScroll={shade} /></div>
            {dock && <SidePlayer covered={covered || !onboarded} />}
            {!dock && panel === 'queue' && !float && !covered && <QueuePanel float={false} />}
          </div>
          {panel === 'queue' && ((!dock && float) || covered) && <div className="relative" style={{ zIndex: covered ? 60 : 15 }}><QueuePanel float /></div>}
          {!dock && <PlayBar narrow={narrow} covered={covered || !onboarded} />}
          {narrow && !covered && onboarded && <MobileNav />}
          <Stage />
          <Flyer />
          <QuickSearch />
          <Suspense fallback={null}>{used.mix && <Mix />}{used.recap && <Recap />}</Suspense>
          <Dialogs />
          {!onboarded && !error && <Welcome suggested={name} />}
          {error && (
            <div className="welcome"><div className="max-w-md"><h1 className="h1">{t('Remixtify konnte nicht starten')}</h1><p className="mt-3 text-soft">{error}</p><button type="button" className="btn btn-primary press mt-6" onClick={() => location.reload()}>{t('Erneut versuchen')}</button></div></div>
          )}
          <Toasts />
          <ContextMenu />
          <DropHint />
        </div>
      </Provider>
    </MotionConfig>
  )
}
