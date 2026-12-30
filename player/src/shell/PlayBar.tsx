import { AudioLines, AudioWaveform, ListMusic, Maximize2, MicVocal, MonitorPlay, MonitorSpeaker, MoreHorizontal, Music2, PanelRight, PictureInPicture2, SlidersHorizontal, Timer as TimerIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { openSpotify } from '@/components/SpotifyParts'
import { CoverImage, CoverSlot } from '@/stage/CoverSlot'
import { Heart, SeekBar, TransportButtons, Volume } from '@/components/Transport'
import { IconButton, Menu, type MenuEntry, type MenuItems } from '@/components/ui'
import { api, message } from '@/lib/api'
import { clock } from '@/lib/clock'
import { clockTime, number } from '@/lib/format'
import { t } from '@/lib/i18n'
import { ticker } from '@/lib/ticker'
import type { Device, Track } from '@/lib/types'
import { trackMenu, useDialog } from '@/state/actions'
import { primaryArtist, useLibrary } from '@/state/library'
import { openMenu } from '@/state/menu'
import { player, useCurrentTrack, useSession } from '@/state/session'
import { useSettings } from '@/state/settings'
import { useSpotify } from '@/state/spotify'
import { toast } from '@/state/toast'
import { useUi } from '@/state/ui'
import { SpotifyBar } from './SpotifyBar'

const I = { size: 19, strokeWidth: 1.7, 'aria-hidden': true } as const
const J = { size: 16, strokeWidth: 1.8, 'aria-hidden': true } as const

/** Wechselt Text mit kleinem Hub, wenn ein neuer Titel beginnt. */
export function SwapText({ id, children, className }: { id: string | number; children: ReactNode; className?: string }) {
  return <span key={id} className={`block min-w-0 ${className ?? ''}`} style={{ animation: 'swap-in 180ms var(--ease-glide) backwards' }}>{children}</span>
}

function TrackMeta({ track, compact }: { track: Track; compact: boolean }) {
  const { go, setStage } = useUi.getState()
  return (
    <div className="flex min-w-0 items-center gap-3">
      <button type="button" className="press shrink-0 rounded-2xl" aria-label={t('Großen Player öffnen')} onClick={() => setStage('player')} onContextMenu={(e) => openMenu(e, trackMenu([track]))}>
        <CoverSlot name="bar" className="bar-cover"><CoverImage track={track} size={192} /></CoverSlot>
      </button>
      <div className="min-w-0">
        <SwapText id={track.id}>
          <button type="button" className="clip block max-w-full text-left font-semibold hover:underline" onClick={() => go(track.kind === 'episode' ? 'episode' : 'track', String(track.id))}>{track.title}</button>
          <button type="button" className="sub clip block max-w-full text-left hover:text-ink hover:underline" onClick={() => track.kind === 'music' && go('artist', primaryArtist(track.artist))}>{track.artist}</button>
        </SwapText>
      </div>
      {!compact && track.bpm && (track.bpmConfidence ?? 0) >= 0.35 && (
        <button type="button" className="wide bar-tempo flex shrink-0 flex-col items-end gap-0.5 text-[0.6875rem] text-soft" onClick={() => go('track', String(track.id))} title={t('Tempo und Tonart aus der Analyse')}>
          <span className="tnum">{number(track.bpm)} BPM</span>
          {track.key && <KeyTag value={track.key} />}
        </button>
      )}
      <Heart track={track} className={compact ? 'ml-auto' : ''} />
    </div>
  )
}

const KEY_HUE = (k: string) => `oklch(0.86 0.09 ${(parseInt(k) * 30 + (k.endsWith('A') ? 14 : 0)) % 360})`
export const KeyTag = ({ value }: { value: string }) => (
  <span className="rounded px-1.5 text-[0.6875rem] font-bold text-[#1a1722]" style={{ background: KEY_HUE(value) }}>{value}</span>
)

/** Ausgabegeräte als Untermenü. Die Liste lädt bei jedem Öffnen neu, damit eben angeschlossene Geräte erscheinen. */
function useDeviceItem(open: boolean, foreign: boolean): MenuEntry {
  const current = useSession((s) => s.deviceId)
  const active = useSession((s) => s.deviceName)
  const [list, setList] = useState<Device[]>([])
  useEffect(() => {
    if (!open || foreign) return
    let gone = false
    api.devices().then((d) => !gone && setList(d)).catch(() => !gone && setList([]))
    return () => {
      gone = true
    }
  }, [open, foreign])
  const icon = <MonitorSpeaker {...J} />
  if (foreign) return { label: t('Andere Geräte'), icon, run: () => openSpotify('devices') }
  const choose = (id: string | null) => void api.setDevice(id).catch((e) => toast({ text: `${message(e)}. ${t('Das bisherige Gerät bleibt aktiv.')}`, tone: 'error' }))
  return {
    label: t('Ausgabegerät'), icon,
    sub: [
      { label: current === null && active ? `${t('Systemstandard')}: ${active}` : t('Systemstandard'), checked: current === null, run: () => choose(null) },
      ...list.map((d) => ({ label: d.name, checked: current === d.id, run: () => choose(d.id) })),
    ],
  }
}

export function Remaining() {
  const timer = useSession((s) => s.timer)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!timer) return
    const paint = () => {
      const left = timer.kind === 'until' ? timer.endsAt - Date.now() : timer.kind === 'chapterEnd' ? timer.atMs - clock.now() : clock.duration - clock.now()
      if (ref.current) ref.current.textContent = clockTime(left)
    }
    paint()
    return ticker.add(paint, { fps: 2 })
  }, [timer])
  if (!timer) return null
  return (
    <button type="button" className="press wide flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-tile px-2.5 text-[0.75rem] tnum" title={t('Timer abbrechen')} aria-label={t('Timer abbrechen')} onClick={() => player.timer(null)}>
      <TimerIcon size={14} aria-hidden /><span ref={ref} />
    </button>
  )
}

/** Klang, Übergang, Timer und Tempo für den laufenden Titel. */
function useSoundItems(track: Track | undefined): MenuItems {
  const timer = useSession((s) => s.timer)
  const speed = useSession((s) => s.speed)
  const { setOverlay, go } = useUi.getState()
  const next = useSession((s) => s.queue.manual[0] ?? s.queue.upcoming[0])
  const nextTrack = useLibrary((s) => (next ? s.byId.get(next.trackId) : undefined))
  const foreign = track?.source === 'spotify'
  const minutes = (m: number) => ({ label: t('{n} Minuten', { n: m }), run: () => player.timer({ kind: 'until', endsAt: Date.now() + m * 60000 }) })
  const chapter = track?.chapters.find((c) => clock.now() >= c.startMs && clock.now() < (c.endMs ?? Infinity))
  return [
    ...(foreign ? [] : [{ label: t('Equalizer'), icon: <SlidersHorizontal {...J} />, run: () => go('settings', 'klang') }, {
      label: t('Übergang bearbeiten'), icon: <AudioLines {...J} />, disabled: !track || !nextTrack || track.kind !== 'music' || nextTrack.kind !== 'music' || track.id === nextTrack.id,
      run: () => { useUi.setState({ mixPair: [track!.id, nextTrack!.id] }); setOverlay('mix') },
    }]),
    {
      label: timer ? t('Timer läuft') : t('Sleep-Timer'), icon: <TimerIcon {...J} />,
      sub: [
        ...[5, 15, 30, 45, 60].map(minutes),
        { label: track?.kind === 'music' || !track ? t('Am Titelende') : t('Am Ende der Datei'), checked: timer?.kind === 'trackEnd', run: () => player.timer(null, true) },
        ...(chapter?.endMs ? [{ label: t('Am Kapitelende stoppen'), run: () => player.timer({ kind: 'chapterEnd', atMs: chapter.endMs! }) }] : []),
        { label: t('Eigene Zeit'), run: () => useDialog.getState().open({ kind: 'timer' }) },
        ...(timer ? [{ label: t('Timer abbrechen'), danger: true, run: () => player.timer(null) }] : []),
      ],
    },
    ...(track && track.kind !== 'music'
      ? [{ label: t('Tempo {x}×', { x: number(speed, 2) }), sub: [0.75, 1, 1.25, 1.5, 1.75, 2, 2.5].map((s) => ({ label: `${number(s, 2)}×`, checked: s === speed, run: () => player.speed(s) })) }]
      : []),
  ]
}

const cinemaItem = (track: Track | undefined): MenuEntry => ({ label: t('Kinomodus'), icon: <MonitorPlay {...J} />, hint: 'F', disabled: !track, run: () => useUi.getState().setStage('cinema') })

export function useMoreItems(track: Track | undefined): MenuItems {
  const sound = useSoundItems(track)
  return [cinemaItem(track), ...sound, ...(track ? (['line', ...trackMenu([track])] as MenuItems) : [])]
}

/** Menü der Leiste. Hier steht alles, was keinen eigenen Knopf braucht, die Titelaktionen gesammelt in einem Untermenü. */
function BarMenu({ track }: { track: Track | undefined }) {
  const [open, setOpen] = useState(false)
  const { dj, miniOnTop, miniSquare, set } = useSettings()
  const device = useDeviceItem(open, track?.source === 'spotify')
  const sound = useSoundItems(track)
  const items: MenuItems = [
    { label: t('Großer Player'), icon: <Maximize2 {...J} />, disabled: !track, run: () => useUi.getState().setStage('player') },
    cinemaItem(track),
    { label: t('Mini-Player'), icon: <PictureInPicture2 {...J} />, run: () => void api.miniPlayer(true, miniOnTop, miniSquare).catch((e) => toast({ text: message(e), tone: 'error' })) },
    // Unter 1100 Pixeln bleibt der Player immer unten.
    ...(window.innerWidth >= 1100 ? [{ label: t('Player nach rechts'), icon: <PanelRight {...J} />, run: () => set({ playerDock: 'right' }) }] : []),
    { label: t('DJ-Modus'), icon: <AudioWaveform {...J} />, checked: dj, run: () => set({ dj: !dj }) },
    'line',
    device,
    ...sound,
    ...(track ? (['line', { label: t('Dieser Titel'), icon: <Music2 {...J} />, sub: trackMenu([track]) }] as MenuItems) : []),
  ]
  return <Menu side="top" open={open} onOpenChange={setOpen} trigger={<button type="button" className="icon-btn press" aria-label={t('Mehr')}><MoreHorizontal size={20} aria-hidden /></button>} items={items} />
}

/** Rechte Seite der Leiste, gleich für lokale Musik und Spotify. */
export function BarTools({ track, children }: { track: Track | undefined; children?: ReactNode }) {
  const panel = useUi((s) => s.panel)
  const { setPanel, setStage } = useUi.getState()
  return (
    <div className="wide flex items-center justify-end gap-0.5">
      <Remaining />
      {children}
      <IconButton label={t('Songtext')} keys="L" disabled={!track} onClick={() => setStage('lyrics')}><MicVocal {...I} /></IconButton>
      <IconButton label={t('Warteschlange')} keys="Q" aria-pressed={panel === 'queue'} onClick={() => setPanel(panel === 'queue' ? null : 'queue')}><ListMusic {...I} /></IconButton>
      <Volume className="bar-volume" />
      <BarMenu track={track} />
    </div>
  )
}

export function PlayBar(props: { narrow: boolean; covered: boolean }) {
  return useSpotify((s) => s.active) ? <SpotifyBar {...props} /> : <LocalBar {...props} />
}

function LocalBar({ narrow, covered }: { narrow: boolean; covered: boolean }) {
  const track = useCurrentTrack()
  return (
    <section className="playbar" data-covered={covered} aria-label={t('Wiedergabe')} inert={covered}>
      {track ? <TrackMeta track={track} compact={narrow} /> : (
        <button type="button" className="press flex min-w-0 items-center gap-3 text-left" onClick={player.surprise}>
          <CoverSlot name="bar" className="bar-cover"><span className="block h-full w-full bg-tile" /></CoverSlot>
          <span className="min-w-0"><span className="block font-semibold">{t('Nichts ausgewählt')}</span><span className="sub">{t('Überrasch mich')}</span></span>
        </button>
      )}
      <div className="flex min-w-0 flex-col items-center gap-0.5">
        <TransportButtons lean={narrow} />
        {!narrow && <SeekBar />}
      </div>
      <BarTools track={track} />
    </section>
  )
}
