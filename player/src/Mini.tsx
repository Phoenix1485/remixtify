import { Maximize2, Pin, PinOff, Square, RectangleHorizontal } from 'lucide-react'
import { useTheme } from './App'
import { Provider, IconButton } from '@/components/ui'
import { PlayButton, SeekBar, Heart } from '@/components/Transport'
import { NextGlyph, PreviousGlyph } from '@/components/glyphs'
import { api, message } from '@/lib/api'
import { t } from '@/lib/i18n'
import { CoverImage } from '@/stage/CoverSlot'
import { player, useCurrentTrack } from '@/state/session'
import { useSettings } from '@/state/settings'
import { toast } from '@/state/toast'

/** Eigenes Fenster, 360 × 104 oder quadratisch. Liest und schreibt dieselbe Sitzung wie das Hauptfenster. */
export default function Mini() {
  const track = useCurrentTrack()
  const { miniOnTop, miniSquare, set } = useSettings()
  useTheme()
  const apply = (onTop: boolean, square: boolean) => {
    set({ miniOnTop: onTop, miniSquare: square })
    void api.miniPlayer(true, onTop, square).catch((e) => toast({ text: message(e), tone: 'error' }))
  }
  const restore = () => void api.miniPlayer(false, false, false)
  const tools = (
    <span className="mini-tools">
      <IconButton label={miniOnTop ? t('Nicht mehr im Vordergrund') : t('Immer im Vordergrund')} side="bottom" onClick={() => apply(!miniOnTop, miniSquare)}>{miniOnTop ? <PinOff size={14} /> : <Pin size={14} />}</IconButton>
      <IconButton label={miniSquare ? t('Kompakt') : t('Großes Cover')} side="bottom" onClick={() => apply(miniOnTop, !miniSquare)}>{miniSquare ? <RectangleHorizontal size={14} /> : <Square size={13} />}</IconButton>
      <IconButton label={t('Hauptfenster öffnen')} side="bottom" onClick={restore}><Maximize2 size={14} /></IconButton>
    </span>
  )
  const buttons = (
    <span className="flex items-center gap-0.5">
      <IconButton label={t('Zurück')} className="!h-8 !w-8" onClick={player.previous}><PreviousGlyph size={18} /></IconButton>
      <PlayButton />
      <IconButton label={t('Weiter')} className="!h-8 !w-8" onClick={player.next}><NextGlyph size={18} /></IconButton>
    </span>
  )
  return (
    <Provider>
      <div className="backdrop" />
      <main className="mini" data-square={miniSquare} data-tauri-drag-region onDoubleClick={(e) => !(e.target as HTMLElement).closest('button, [role="slider"]') && restore()}>
        <div className="mini-cover" data-tauri-drag-region>{track ? <span className="pointer-events-none block h-full w-full"><CoverImage track={track} size={miniSquare ? 768 : 192} /></span> : <span className="block h-full bg-tile" />}</div>
        <div className="mini-body" data-tauri-drag-region>
          <div className="flex min-w-0 items-center gap-1" data-tauri-drag-region>
            <div className="pointer-events-none min-w-0 flex-1"><p className="clip font-semibold">{track?.title ?? t('Nichts ausgewählt')}</p><p className="sub clip">{track?.artist}</p></div>
            {track && miniSquare && <Heart track={track} size={16} />}
            {tools}
          </div>
          <div className="flex items-center gap-2.5">{buttons}<SeekBar times={false} /></div>
        </div>
      </main>
    </Provider>
  )
}
