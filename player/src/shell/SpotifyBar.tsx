import { ListMusic, Maximize2, MicVocal, MonitorPlay, MoreHorizontal, PictureInPicture2 } from 'lucide-react'
import { Names, openSpotify } from '@/components/SpotifyParts'
import { Heart, SeekBar, TransportButtons, Volume } from '@/components/Transport'
import { IconButton, Menu } from '@/components/ui'
import { api, message } from '@/lib/api'
import { t } from '@/lib/i18n'
import { CoverImage, CoverSlot } from '@/stage/CoverSlot'
import { useCurrentTrack } from '@/state/session'
import { useSettings } from '@/state/settings'
import { toast } from '@/state/toast'
import { useSpotify } from '@/state/spotify'
import { useUi } from '@/state/ui'
import { DjButton, DockButton } from './Extras'
import { Remaining, useMoreItems } from './PlayBar'

/** Leiste, solange Spotify spielt. Titel und Interpret führen in die Spotify-Ansichten. */
export function SpotifyBar({ narrow, covered }: { narrow: boolean; covered: boolean }) {
  const now = useSpotify((s) => s.now)
  const track = useCurrentTrack()
  const more = useMoreItems(track)
  const { miniOnTop, miniSquare } = useSettings()
  const { setStage } = useUi.getState()
  if (!now || !track) return null
  return (
    <section className="playbar" data-covered={covered} data-source="spotify" aria-label={t('Wiedergabe')} inert={covered}>
      <div className="flex min-w-0 items-center gap-3">
        <button type="button" className="press shrink-0 rounded-2xl" aria-label={t('Großen Player öffnen')} onClick={() => setStage('player')}><CoverSlot name="bar" className="bar-cover"><CoverImage track={track} size={192} /></CoverSlot></button>
        <div key={now.uri} className="min-w-0" style={{ animation: 'swap-in 180ms var(--ease-glide) backwards' }}>
          <button type="button" className="clip block max-w-full text-left font-semibold hover:underline" title={now.name} onClick={() => openSpotify(`album:${now.album.id}`)}>{now.name}</button>
          <Names artists={now.artists} className="sub block" />
        </div>
        <Heart track={track} />
      </div>
      <div className="flex min-w-0 flex-col items-center gap-0.5"><TransportButtons lean={narrow} />{!narrow && <SeekBar />}</div>
      <div className="wide flex min-w-0 items-center justify-end gap-0.5">
        <Remaining />
        <button type="button" className="press mr-2 text-[0.75rem] font-semibold text-soft hover:text-ink max-[1500px]:hidden" onClick={() => openSpotify()}>{t('Von Spotify')}</button>
        <IconButton label={t('Großer Player')} onClick={() => setStage('player')}><Maximize2 size={17} strokeWidth={1.7} aria-hidden /></IconButton>
        <IconButton label={t('Songtext')} keys="L" onClick={() => setStage('lyrics')}><MicVocal size={19} strokeWidth={1.7} aria-hidden /></IconButton>
        <IconButton label={t('Kinomodus')} keys="F" onClick={() => setStage('cinema')}><MonitorPlay size={19} strokeWidth={1.7} aria-hidden /></IconButton>
        <IconButton label={t('Mini-Player')} className="max-[1400px]:!hidden" onClick={() => void api.miniPlayer(true, miniOnTop, miniSquare).catch((e) => toast({ text: message(e), tone: 'error' }))}><PictureInPicture2 size={19} strokeWidth={1.7} aria-hidden /></IconButton>
        <IconButton label={t('Warteschlange')} keys="Q" onClick={() => useUi.getState().setPanel(useUi.getState().panel === 'queue' ? null : 'queue')}><ListMusic size={19} strokeWidth={1.7} aria-hidden /></IconButton>
        <DjButton />
        <DockButton />
        <Volume className="w-[124px] max-[1180px]:w-[36px] max-[1180px]:[&_.slider]:hidden" />
        <Menu side="top" trigger={<button type="button" className="icon-btn press" aria-label={t('Mehr')}><MoreHorizontal size={20} aria-hidden /></button>} items={more} />
      </div>
    </section>
  )
}
