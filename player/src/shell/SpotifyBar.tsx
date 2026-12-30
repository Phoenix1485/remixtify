import { Maximize2, MoreHorizontal } from 'lucide-react'
import { Art, linkItem, Names, openSpotify, SpHeart, SpTransport } from '@/components/SpotifyParts'
import { SeekBar, Volume } from '@/components/Transport'
import { IconButton, Menu } from '@/components/ui'
import { t } from '@/lib/i18n'
import { spotify, spotifyClock, useSpotify } from '@/state/spotify'

export const useSeek = (durationMs: number) => ({ clock: spotifyClock, durationMs, seek: spotify.seek, nudge: spotify.nudge })

/** Wiedergabeleiste, solange Spotify spielt. Text, Kino und Klang bleiben der lokalen Musik vorbehalten. */
export function SpotifyBar({ narrow, covered }: { narrow: boolean; covered: boolean }) {
  const now = useSpotify((s) => s.now)
  const source = useSeek(now?.durationMs ?? 0)
  if (!now) return null
  return (
    <section className="playbar" data-covered={covered} data-source="spotify" aria-label={t('Wiedergabe')} inert={covered}>
      <div className="flex min-w-0 items-center gap-3">
        <button type="button" className="press ml-3 shrink-0 rounded" aria-label={t('Großen Player öffnen')} onClick={() => openSpotify('now')}><Art images={now.images} name={now.album.name} size={64} className="h-12 w-12" /></button>
        <div key={now.uri} className="min-w-0" style={{ animation: 'swap-in 180ms var(--ease-glide) backwards' }}>
          <button type="button" className="clip block max-w-full text-left font-semibold hover:underline" title={now.name} onClick={() => openSpotify(`album:${now.album.id}`)}>{now.name}</button>
          <Names artists={now.artists} className="sub block" />
        </div>
        <SpHeart />
      </div>
      <div className="flex min-w-0 flex-col items-center gap-0.5"><SpTransport lean={narrow} />{!narrow && <SeekBar source={source} />}</div>
      <div className="wide flex min-w-0 items-center justify-end gap-0.5">
        <button type="button" className="press mr-2 text-[0.75rem] font-semibold text-soft hover:text-ink max-[1180px]:hidden" onClick={() => openSpotify()}>{t('Von Spotify')}</button>
        <IconButton label={t('Großer Player')} onClick={() => openSpotify('now')}><Maximize2 size={17} strokeWidth={1.7} aria-hidden /></IconButton>
        <Volume className="w-[124px] max-[1180px]:w-[36px] max-[1180px]:[&_.slider]:hidden" />
        <Menu side="top" trigger={<button type="button" className="icon-btn press" aria-label={t('Mehr')}><MoreHorizontal size={20} aria-hidden /></button>} items={[linkItem(now.uri), { label: t('Andere Geräte'), run: () => openSpotify('devices') }]} />
      </div>
    </section>
  )
}
