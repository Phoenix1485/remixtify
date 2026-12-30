import { getCurrentWindow } from '@tauri-apps/api/window'
import { Clapperboard, Expand, ListMusic, Shrink, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { SeekBar, TransportButtons, Volume } from '@/components/Transport'
import { IconButton, Menu } from '@/components/ui'
import { coverUrl } from '@/lib/api'
import { flight } from '@/lib/flight'
import { SceneRenderer } from '@/lib/gl'
import { t } from '@/lib/i18n'
import { useLevels } from '@/lib/levels'
import { time } from '@/lib/motion'
import type { Track } from '@/lib/types'
import { BANDS } from '@/looks'
import { useSession } from '@/state/session'
import { useSettings } from '@/state/settings'
import { useUi } from '@/state/ui'
import { CINEMA, cinemaId, type CinemaId } from './modes'
import { useProgress, useScript } from './parts'
import { SCENES, Stacked } from './scenes'

const IDLE = 2600
/** Modi mit eigener Tiefe zeigen Lichtbänder, die übrigen das unscharfe Cover. */
const BANDED = new Set<CinemaId>(['stage', 'orbit', 'tunnel', 'focus', 'video'])

function Ground({ mode, track, playing }: { mode: CinemaId; track: Track; playing: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<SceneRenderer | null>(null)
  const banded = BANDED.has(mode)
  useEffect(() => {
    const s = new SceneRenderer(canvas.current!, { reactive: true, scale: 0.5, fps: 60 })
    s.show('bands', BANDS)
    scene.current = s
    return () => {
      s.dispose()
      scene.current = null
    }
  }, [])
  useEffect(() => {
    const s = scene.current
    if (!s) return
    s.still = !playing
    if (banded && playing) s.start()
    else {
      const id = setTimeout(() => s.pause(), 900)
      return () => clearTimeout(id)
    }
  }, [playing, banded])
  const url = coverUrl(track.cover, 96)
  return (
    <>
      <div key={track.cover ?? track.id} className="cine-blur" data-drift={playing} style={url ? { backgroundImage: `url("${url}")` } : { background: 'linear-gradient(140deg,var(--light),var(--second))' }} />
      <canvas ref={canvas} className="cine-bands" data-on={banded} aria-hidden />
      <div className="cine-shade" data-mode={mode} />
    </>
  )
}

export default function Cinema({ leaving, track }: { leaving: boolean; track: Track }) {
  const mode = cinemaId(useSettings((s) => s.cinema))
  const set = useSettings((s) => s.set)
  const playing = useSession((s) => s.playing)
  const fullscreen = useUi((s) => s.fullscreen)
  const { setPanel, setStage, beforeCinema } = useUi.getState()
  const panel = useUi((s) => s.panel)
  const script = useScript(track)
  const [old, setOld] = useState<CinemaId | null>(null)
  const last = useRef(mode)
  const [chrome, setChrome] = useState(true)
  const [menu, setMenu] = useState(false)
  const [narrow, setNarrow] = useState(() => window.innerWidth < 760)
  const root = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLDivElement>(null)
  const idle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useLevels(!leaving && playing)
  useProgress((p) => {
    if (line.current) line.current.style.transform = `scaleX(${p})`
  }, 30)

  useEffect(() => {
    // Auch beim ersten Einhängen: Der Modus kann gewechselt haben, während diese Ansicht noch lud.
    if (last.current === mode) return void flight.fly(`cinema:${mode}`, { duration: time.toCinema })
    setOld(last.current)
    last.current = mode
    void flight.fly(`cinema:${mode}`, { duration: time.toCinema })
    const id = setTimeout(() => setOld(null), 380)
    return () => clearTimeout(id)
  }, [mode])

  useEffect(() => {
    const f = () => setNarrow(window.innerWidth < 760)
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])

  const wake = useCallback(() => {
    setChrome(true)
    clearTimeout(idle.current)
    idle.current = setTimeout(() => {
      // Bei Tastaturfokus auf einem Bedienelement bleibt die Steuerung sichtbar.
      const focused = document.activeElement
      if (root.current?.querySelector('.cine-chrome')?.contains(focused) && focused?.matches(':focus-visible')) return wake()
      setChrome(false)
    }, IDLE)
  }, [])
  useEffect(() => {
    wake()
    return () => clearTimeout(idle.current)
  }, [wake])

  const visible = chrome || menu || panel === 'queue'
  const full = async () => {
    const w = getCurrentWindow()
    const on = !(await w.isFullscreen())
    await w.setFullscreen(on)
    useUi.setState({ fullscreen: on })
  }
  const Now = SCENES[mode]
  const Old = old ? SCENES[old] : null
  return (
    <div ref={root} className="cinema" data-leaving={leaving} data-idle={!visible} data-mode={mode} onPointerMove={wake} onKeyDown={wake} onDoubleClick={(e) => (e.target as HTMLElement).closest('.cine-chrome') || void full()}>
      <Ground mode={mode} track={track} playing={playing} />
      {narrow ? (
        <Stacked track={track} script={script} mode={mode} />
      ) : (
        <>
          {Old && old && <div key={`o${old}`} className="cine-scene" data-out="true" aria-hidden><Old track={track} script={script} /></div>}
          <div key={mode} className="cine-scene" data-in={old !== null}><Now track={track} script={script} /></div>
        </>
      )}
      <div ref={line} className="cine-progress" />
      <div className="cine-chrome" data-show={visible} inert={!visible}>
        <div className="cine-tools" data-tauri-drag-region>
          <Menu
            open={menu}
            onOpenChange={setMenu}
            trigger={<button type="button" className="btn btn-small press"><Clapperboard size={16} aria-hidden /> {t(CINEMA.find((m) => m.id === mode)!.name)}</button>}
            items={CINEMA.map((m, i) => ({ label: `${String(i + 1).padStart(2, '0')}  ${t(m.name)}`, checked: m.id === mode, run: () => set({ cinema: m.id }) }))}
          />
          <IconButton label={t('Warteschlange')} keys="Q" side="bottom" onClick={() => setPanel(panel === 'queue' ? null : 'queue')}><ListMusic size={18} /></IconButton>
          <IconButton label={fullscreen ? t('Vollbild verlassen') : t('Vollbild')} keys="F11" side="bottom" onClick={() => void full()}>{fullscreen ? <Shrink size={17} /> : <Expand size={17} />}</IconButton>
          <IconButton label={t('Kinomodus schließen')} keys="Esc" side="bottom" onClick={() => setStage(beforeCinema)}><X size={19} /></IconButton>
        </div>
        <div className="cine-bar"><TransportButtons /><SeekBar /><Volume className="w-[140px] max-[860px]:!hidden" /></div>
      </div>
    </div>
  )
}
