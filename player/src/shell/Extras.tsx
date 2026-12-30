import { AudioWaveform, PanelBottom, PanelRight } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { IconButton } from '@/components/ui'
import { SceneRenderer } from '@/lib/gl'
import { t } from '@/lib/i18n'
import { useLevels } from '@/lib/levels'
import { DJ } from '@/looks'
import { useSession } from '@/state/session'
import { useSettings } from '@/state/settings'

export function DjButton() {
  const dj = useSettings((s) => s.dj)
  return <IconButton label={dj ? t('DJ-Modus ausschalten') : t('DJ-Modus einschalten')} aria-pressed={dj} onClick={() => useSettings.getState().set({ dj: !dj })}><AudioWaveform size={19} strokeWidth={1.7} aria-hidden /></IconButton>
}

/** Verlegt den Player nach unten oder rechts. Unter 1100 Pixeln Breite bleibt er unten. */
export function DockButton() {
  const right = useSettings((s) => s.playerDock) === 'right'
  const Icon = right ? PanelBottom : PanelRight
  return <IconButton label={right ? t('Player nach unten') : t('Player nach rechts')} className="max-[1099px]:!hidden" onClick={() => useSettings.getState().set({ playerDock: right ? 'bottom' : 'right' })}><Icon size={18} strokeWidth={1.7} aria-hidden /></IconButton>
}

/** Hintergrund des DJ-Modus. Bei Pause bleibt das letzte Bild ruhig stehen. */
export function DjBackdrop({ covered }: { covered: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<SceneRenderer | null>(null)
  const playing = useSession((s) => s.playing)
  const live = playing && !covered
  useLevels(live)
  useEffect(() => {
    const s = new SceneRenderer(canvas.current!, { scale: 0.5, fps: 60, reactive: true })
    s.show('dj', DJ)
    scene.current = s
    return () => {
      s.dispose()
      scene.current = null
    }
  }, [])
  useEffect(() => {
    const s = scene.current
    if (!s) return
    s.still = !live
    s.start()
    if (live) return
    const id = setTimeout(() => s.pause(), 900)
    return () => clearTimeout(id)
  }, [live])
  return <canvas ref={canvas} className="dj-backdrop" aria-hidden />
}
