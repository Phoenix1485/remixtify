import { ChevronDown, ListMusic, MicVocal, Minimize2, MonitorPlay, MoreHorizontal, Sparkle, SwatchBook } from 'lucide-react'
import { Popover } from 'radix-ui'
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useMoreItems, SwapText } from '@/shell/PlayBar'
import { CaptionButtons } from '@/shell/Topbar'
import { PlayButton, SeekBar, TransportButtons, Volume, Heart } from '@/components/Transport'
import { IconButton, Menu } from '@/components/ui'
import { clock } from '@/lib/clock'
import { layoutBox } from '@/lib/flight'
import { SceneRenderer } from '@/lib/gl'
import { t } from '@/lib/i18n'
import { useLevels } from '@/lib/levels'
import { quality } from '@/lib/theme'
import { ticker } from '@/lib/ticker'
import type { Track } from '@/lib/types'
import { lookById, LOOKS, lookName, type Look } from '@/looks'
import { primaryArtist } from '@/state/library'
import { useCurrentTrack, useSession } from '@/state/session'
import { useSettings } from '@/state/settings'
import { useUi } from '@/state/ui'
import { CoverImage, CoverSlot } from './CoverSlot'
import { LyricsView } from './LyricsView'

const Cinema = lazy(() => import('@/cinema/Cinema'))

function Scene({ look, playing, cover, visible }: { look: Look; playing: boolean; cover: () => HTMLElement | null; visible: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<SceneRenderer | null>(null)
  const [failed, setFailed] = useState(false)
  useLevels(visible && playing)

  useEffect(() => {
    const s = new SceneRenderer(canvas.current!, { reactive: true })
    s.onFail = () => setFailed(true)
    if (!s.supported) setFailed(true)
    scene.current = s
    return () => {
      s.dispose()
      scene.current = null
    }
  }, [])
  useEffect(() => scene.current?.show(look.id, look.glsl), [look])
  useEffect(() => {
    const s = scene.current
    if (!s) return
    s.still = !playing
    // In Pause bleibt das letzte Bild stehen, danach läuft keine Schleife mehr.
    if (visible) s.start()
    const id = !playing || !visible ? setTimeout(() => s.pause(), visible ? 900 : 460) : undefined
    return () => clearTimeout(id)
  }, [playing, visible, look])
  useLayoutEffect(() => {
    const place = () => {
      const el = cover()
      if (!el) return
      const b = layoutBox(el)
      const vinyl = el.dataset.slot === 'player' && look.shape === 'vinyl'
      scene.current?.setCover({ x: b.x + b.w / 2, y: b.y + b.h / 2, size: vinyl ? b.w / 0.49 : b.w })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  })
  return <canvas ref={canvas} className="stage-scene" data-failed={failed} aria-hidden />
}

/** Drehende Platte. Winkel und Tonarm schreiben direkt ins DOM, bei Pause läuft die Platte aus. */
function Vinyl({ track, playing, visible }: { track: Track; playing: boolean; visible: boolean }) {
  const disc = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLDivElement>(null)
  const arm = useRef<HTMLDivElement>(null)
  const angle = useRef(0)
  const speed = useRef(0)
  const getAngle = useCallback(() => angle.current, [])

  useEffect(() => {
    if (!visible) return
    let off: (() => void) | null = null
    const step = (_: number, dt: number) => {
      const target = playing && !quality().reduced ? 360 / 1800 : 0
      const k = (360 / 1800) * (dt / 420)
      speed.current = target > speed.current ? Math.min(target, speed.current + k) : Math.max(target, speed.current - k)
      angle.current = (angle.current + speed.current * dt) % 360
      const turn = `rotate(${angle.current}deg)`
      if (disc.current) disc.current.style.transform = turn
      if (label.current) label.current.style.transform = turn
      if (arm.current) arm.current.style.transform = `rotate(${(playing ? 9 : 5) + clock.progress() * 17}deg)`
      if (!playing && speed.current === 0) {
        off?.()
        off = null
      }
    }
    off = ticker.add(step)
    return () => off?.()
  }, [playing, visible])

  return (
    <div className="vinyl">
      <div ref={disc} className="vinyl-disc"><i /><i /><i /></div>
      <div className="vinyl-gloss" />
      <CoverSlot name="player" className="vinyl-label" angle={getAngle}>
        <div ref={label} className="h-full w-full"><CoverImage track={track} size={768} className="!rounded-full" /></div>
        <span className="vinyl-hole" />
      </CoverSlot>
      <div ref={arm} className="vinyl-arm" aria-hidden><span className="pivot" /><span className="rod" /><span className="head" /></div>
    </div>
  )
}

function Meta({ track, size }: { track: Track; size: 'l' | 'm' }) {
  const go = useUi.getState().go
  return (
    <div className="flex items-start justify-between gap-3">
      <SwapText id={track.id} className="flex-1">
        <h2 className={size === 'l' ? 'stage-title' : 'stage-title !text-[1.5rem]'}>{track.title}</h2>
        <button type="button" className="clip mt-1 block max-w-full text-left text-[0.9375rem] text-soft hover:text-ink hover:underline" onClick={() => track.kind === 'music' && go('artist', primaryArtist(track.artist))}>{track.artist}</button>
      </SwapText>
      <Heart track={track} size={20} />
    </div>
  )
}

function Tools({ track, lyrics }: { track: Track; lyrics: boolean }) {
  const { setStage, setPanel } = useUi.getState()
  const more = useMoreItems(track)
  return (
    <div className="flex items-center justify-between gap-3">
      <Volume className="w-[168px]" />
      <div className="flex items-center gap-1">
        <IconButton label={lyrics ? t('Text schließen') : t('Songtext')} keys="L" aria-pressed={lyrics} onClick={() => setStage(lyrics ? 'player' : 'lyrics')}><MicVocal size={19} strokeWidth={1.7} /></IconButton>
        <IconButton label={t('Warteschlange')} keys="Q" onClick={() => setPanel(useUi.getState().panel === 'queue' ? null : 'queue')}><ListMusic size={19} strokeWidth={1.7} /></IconButton>
        <Menu side="top" trigger={<button type="button" className="icon-btn press" aria-label={t('Mehr')}><MoreHorizontal size={20} aria-hidden /></button>} items={more} />
      </div>
    </div>
  )
}

export function LookPicker() {
  const look = useSettings((s) => s.look)
  const set = useSettings((s) => s.set)
  return (
    <Popover.Root>
      <Popover.Trigger asChild><button type="button" className="icon-btn press" aria-label={t('Player-Design wählen')} title={t('Player-Design wählen')}><SwatchBook size={18} strokeWidth={1.7} aria-hidden /></button></Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="menu !w-[272px] !max-h-[min(520px,70vh)]" align="end" sideOffset={8} collisionPadding={12}>
          {(['referenz', 'erweiterung'] as const).map((o) => (
            <div key={o} role="radiogroup" aria-label={o === 'referenz' ? t('Grundstile') : t('Erweiterungen')}>
              <p className="menu-label">{o === 'referenz' ? t('Grundstile') : t('Erweiterungen')}</p>
              {LOOKS.filter((l) => l.origin === o).map((l) => (
                <button key={l.id} type="button" role="radio" aria-checked={l.id === look} className="menu-item" style={{ background: l.id === look ? 'rgb(255 255 255 / .12)' : undefined }} onClick={() => set({ look: l.id })}>
                  <span className="clip flex-1 font-semibold">{lookName(l)}</span>
                </button>
              ))}
            </div>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

export function Stage() {
  const stage = useUi((s) => s.stage)
  const setStage = useUi.getState().setStage
  const track = useCurrentTrack()
  const context = useSession((s) => s.context)
  const playing = useSession((s) => s.playing)
  const look = lookById(useSettings((s) => s.look))
  const [mounted, setMounted] = useState(false)
  const [cinema, setCinema] = useState(false)
  const close = useRef<HTMLButtonElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const open = stage !== 'none'

  useEffect(() => {
    if (open) setMounted(true)
    // Nach einer Minute ohne Nutzung gibt der große Player seinen Grafikspeicher frei.
    const release = open ? undefined : setTimeout(() => setMounted(false), 60_000)
    let id: ReturnType<typeof setTimeout> | undefined
    if (stage === 'cinema') setCinema(true)
    else id = setTimeout(() => setCinema(false), 420)
    return () => {
      clearTimeout(id)
      clearTimeout(release)
    }
  }, [open, stage])
  useEffect(() => {
    if (stage !== 'player' && stage !== 'lyrics') return
    const id = setTimeout(() => close.current?.focus({ preventScroll: true }), 420)
    return () => clearTimeout(id)
  }, [stage])

  const cover = useCallback(() => root.current?.querySelector<HTMLElement>(`[data-slot="${stage === 'lyrics' ? 'lyrics' : 'player'}"]`) ?? null, [stage])

  // Der erste Aufruf muss das Ziel im selben Durchlauf auslegen, sonst fehlt dem Cover das Ziel.
  if (!mounted && !open) return null
  if (!track) return null
  const L = stage === 'lyrics'
  return (
    <div ref={root} className="stage" data-stage={stage} data-shape={look.shape} inert={!open} aria-hidden={!open}>
      <div className="stage-ground" />
      <Scene look={look} playing={playing} visible={stage === 'player' || L} cover={cover} />
      <header className="stage-top" data-tauri-drag-region>
        <div className="flex min-w-0 items-center gap-2" data-tauri-drag-region>
          <button ref={close} type="button" className="icon-btn press" aria-label={L ? t('Text schließen') : t('Player schließen')} title={`${L ? t('Text schließen') : t('Player schließen')} (Esc)`} onClick={() => setStage(L ? 'player' : 'none')}><ChevronDown size={21} strokeWidth={1.7} aria-hidden /></button>
          <span className="clip text-[0.75rem] text-soft">{context ? t('Aus „{x}“', { x: context.title }) : t('Einzeltitel')}</span>
        </div>
        <div className="flex items-start gap-1.5">
          <div className="mt-1.5 flex gap-1.5">
            <IconButton label={t('Kinomodus')} keys="F" side="bottom" onClick={() => setStage('cinema')}><MonitorPlay size={18} strokeWidth={1.7} /></IconButton>
            {L && <IconButton label={t('Textanimation einstellen')} side="bottom" onClick={() => useUi.getState().go('settings', 'texte')}><Sparkle size={18} strokeWidth={1.7} /></IconButton>}
            <LookPicker />
          </div>
          <CaptionButtons />
        </div>
      </header>

      <div className="player-layout" inert={stage !== 'player'}>
        {look.shape === 'vinyl' ? (
          <Vinyl track={track} playing={playing} visible={stage === 'player'} />
        ) : (
          <CoverSlot name="player" className="player-cover" style={{ borderRadius: look.shape === 'circle' ? '50%' : undefined }}><CoverImage track={track} size={768} /></CoverSlot>
        )}
        <div className="player-controls">
          <div className="rise-1"><Meta track={track} size="l" /></div>
          <div className="rise-2"><SeekBar /></div>
          <div className="rise-3 flex flex-col gap-5"><TransportButtons size="l" /><Tools track={track} lyrics={false} /></div>
        </div>
      </div>

      <div className="lyrics-layout" inert={!L}>
        <div className="lyrics-side">
          <CoverSlot name="lyrics" className="lyrics-cover"><CoverImage track={track} size={768} /></CoverSlot>
          <div className="lyrics-controls">
            <Meta track={track} size="m" />
            <SeekBar />
            <TransportButtons size="l" />
            <Tools track={track} lyrics />
          </div>
        </div>
        <div className="lyrics-pane"><LyricsView track={track} shown={L} /></div>
        <div className="lyrics-mini"><SeekBar /><div className="flex items-center justify-center gap-4"><PlayButton size="l" /><IconButton label={t('Text schließen')} onClick={() => setStage('player')}><Minimize2 size={18} /></IconButton></div></div>
      </div>

      {(cinema || stage === 'cinema') && <Suspense fallback={null}><Cinema leaving={stage !== 'cinema'} track={track} /></Suspense>}
    </div>
  )
}
