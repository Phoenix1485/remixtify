import { Clock, MicVocal, MonitorPlay, MoreHorizontal, PictureInPicture2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Cover } from '@/components/Cover'
import { Heart, SeekBar, TransportButtons, Volume } from '@/components/Transport'
import { IconButton, Menu, Segment, Swap } from '@/components/ui'
import { api, message } from '@/lib/api'
import { t } from '@/lib/i18n'
import { CoverImage, CoverSlot } from '@/stage/CoverSlot'
import { openArtist, openTrack, trackMenu } from '@/state/actions'
import { openMenu } from '@/state/menu'
import { since, usePlays } from '@/state/plays'
import { player, useCurrentTrack } from '@/state/session'
import { useSettings } from '@/state/settings'
import { toast } from '@/state/toast'
import { useUi } from '@/state/ui'
import { DjButton, DockButton } from './Extras'
import { Remaining, SwapText, useMoreItems } from './PlayBar'
import { QueueList } from './Queue'
import { CaptionButtons } from './Topbar'

const I = { size: 19, strokeWidth: 1.7, 'aria-hidden': true } as const

/** Player als rechte Spalte: Cover, Steuerung und darunter die nächsten oder die letzten Titel. */
export function SidePlayer({ covered }: { covered: boolean }) {
  const track = useCurrentTrack()
  const more = useMoreItems(track)
  const { miniOnTop, miniSquare } = useSettings()
  const { setStage } = useUi.getState()
  const [tab, setTab] = useState<'next' | 'past'>('next')
  return (
    <aside className="side" aria-label={t('Wiedergabe')} inert={covered} data-covered={covered}>
      <div className="side-top" data-tauri-drag-region><CaptionButtons /></div>
      <section className="side-card">
        <button type="button" className="side-art press" aria-label={t('Großen Player öffnen')} disabled={!track} onClick={() => setStage('player')} onContextMenu={(e) => track && openMenu(e, trackMenu([track]))}>
          <CoverSlot name="bar" className="side-cover">{track ? <CoverImage track={track} size={768} /> : <span className="block h-full w-full bg-tile" />}</CoverSlot>
        </button>
        <div className="flex items-center gap-2 px-1">
          {track ? (
            <SwapText id={track.id} className="flex-1">
              <button type="button" className="clip block max-w-full text-left text-[1.0625rem] font-bold tracking-tight hover:underline" title={track.title} onClick={() => openTrack(track)}>{track.title}</button>
              <button type="button" className="sub clip block max-w-full text-left hover:text-ink hover:underline" title={track.artist} onClick={() => openArtist(track)}>{track.artist}</button>
            </SwapText>
          ) : (
            <button type="button" className="press min-w-0 flex-1 text-left" onClick={player.surprise}><span className="block font-bold">{t('Nichts ausgewählt')}</span><span className="sub">{t('Überrasch mich')}</span></button>
          )}
          {track && <Heart track={track} size={20} />}
        </div>
        <SeekBar />
        <TransportButtons size="l" />
        <div className="flex items-center justify-between">
          <IconButton label={t('Songtext')} keys="L" disabled={!track} onClick={() => setStage('lyrics')}><MicVocal {...I} /></IconButton>
          <IconButton label={t('Kinomodus')} keys="F" disabled={!track} onClick={() => setStage('cinema')}><MonitorPlay {...I} /></IconButton>
          <DjButton />
          <IconButton label={t('Mini-Player')} onClick={() => void api.miniPlayer(true, miniOnTop, miniSquare).catch((e) => toast({ text: message(e), tone: 'error' }))}><PictureInPicture2 {...I} /></IconButton>
          <DockButton />
          <Menu trigger={<button type="button" className="icon-btn press" aria-label={t('Mehr')}><MoreHorizontal size={20} aria-hidden /></button>} items={more} />
        </div>
        <div className="flex items-center gap-1"><Volume className="flex-1" /><Remaining /></div>
      </section>
      <section className="side-card side-list">
        <div className="shrink-0 px-3 pt-3 pb-1">
          <Segment label={t('Titelliste')} value={tab} onChange={setTab} options={[{ value: 'next', label: t('Als Nächstes') }, { value: 'past', label: t('Verlauf') }]} />
        </div>
        <Swap id={tab} order={tab === 'next' ? 0 : 1} className="flex min-h-0 flex-1 flex-col">{tab === 'next' ? <QueueList /> : <Past />}</Swap>
      </section>
    </aside>
  )
}

function Past() {
  const [from] = useState(() => since(7))
  const { list } = usePlays(from)
  // Direkt wiederholte Titel stehen nur einmal in der Liste.
  const tracks = useMemo(() => (list ?? []).filter((x, i, all) => all[i - 1]?.track.id !== x.track.id).slice(0, 60).map((x) => x.track), [list])
  if (!list) return <div className="skeleton m-3 h-24" />
  if (!tracks.length) return <p className="sub flex items-center gap-2 px-4 py-4"><Clock size={15} aria-hidden /> {t('Noch nichts gehört')}</p>
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
      {tracks.map((x, i) => (
        <button key={`${i}:${x.id}`} type="button" className="queue-row w-full text-left" title={t('{x} spielen', { x: x.title })} onClick={() => player.play({ kind: 'history', id: 'side', title: t('Verlauf') }, tracks, i)} onContextMenu={(e) => openMenu(e, trackMenu([x]))}>
          <Cover id={x.cover} name={x.album || x.title} className="h-10 w-10" />
          <span className="min-w-0"><span className="clip block font-semibold">{x.title}</span><span className="sub clip block">{x.artist}</span></span>
        </button>
      ))}
    </div>
  )
}
