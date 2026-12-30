import { Names, openSpotify } from '@/components/SpotifyParts'
import { Heart, SeekBar, TransportButtons } from '@/components/Transport'
import { t } from '@/lib/i18n'
import { CoverImage, CoverSlot } from '@/stage/CoverSlot'
import { useCurrentTrack } from '@/state/session'
import { useSpotify } from '@/state/spotify'
import { useUi } from '@/state/ui'
import { BarTools } from './PlayBar'

/** Leiste, solange Spotify spielt. Titel und Interpret führen in die Spotify-Ansichten. */
export function SpotifyBar({ narrow, covered }: { narrow: boolean; covered: boolean }) {
  const now = useSpotify((s) => s.now)
  const track = useCurrentTrack()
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
      <BarTools track={track}>
        <button type="button" className="press mr-2 text-[0.75rem] font-semibold whitespace-nowrap text-soft hover:text-ink max-[1500px]:hidden" onClick={() => openSpotify()}>{t('Von Spotify')}</button>
      </BarTools>
    </section>
  )
}
