import { BookmarkPlus, FolderPlus, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Cover } from '@/components/Cover'
import { IconButton, Select } from '@/components/ui'
import { api, message } from '@/lib/api'
import { clock } from '@/lib/clock'
import { clockTime, count, longDuration, number } from '@/lib/format'
import { t } from '@/lib/i18n'
import { ticker } from '@/lib/ticker'
import type { Bookmark, Track } from '@/lib/types'
import { pickFolder } from '@/shell/import'
import { playAlbum, useDialog, visited } from '@/state/actions'
import { useLibrary } from '@/state/library'
import { player, useCurrentTrack, useSession } from '@/state/session'
import { toast } from '@/state/toast'
import { useUi } from '@/state/ui'
import { Empty, Head, Section } from './bits'

const heard = (x: Track) => (x.finished ? x.durationMs : x.positionMs)

export function Books() {
  const books = useLibrary((s) => s.books)
  const { go } = useUi.getState()
  return (
    <>
      <div className="flex items-center justify-between gap-3 pt-3 pb-5"><h1 className="h1">{t('Hörbücher')}</h1><button type="button" className="btn btn-primary press" onClick={() => void pickFolder('chapter')}><FolderPlus size={17} aria-hidden /> {t('Ordner einbinden')}</button></div>
      {books.size ? (
        <div className="grid-cards">{[...books.values()].map((b) => {
          const total = b.tracks.reduce((n, x) => n + x.durationMs, 0)
          const done = b.tracks.reduce((n, x) => n + heard(x), 0)
          return <button key={b.id} type="button" className="card" onClick={() => go('book', b.id)}><Cover id={b.cover} name={b.title} size={384} className="!aspect-[3/4]" /><span className="clip mt-2.5 block font-semibold">{b.title}</span><span className="sub clip block">{b.artist}</span><span className="sub">{done > 0 ? t('noch {x}', { x: longDuration(total - done) }) : longDuration(total)}</span></button>
        })}</div>
      ) : <Empty title={t('Noch keine Hörbücher')} text={t('Ein Ordner pro Buch genügt. M4B-Dateien bringen ihre Kapitel mit.')}><button type="button" className="btn press" onClick={() => void pickFolder('chapter')}>{t('Hörbuchordner einbinden')}</button></Empty>}
    </>
  )
}

export function BookView({ id }: { id: string }) {
  const b = useLibrary((s) => s.books.get(id))
  const now = useCurrentTrack()
  const speed = useSession((s) => s.speed)
  const [marks, setMarks] = useState<Bookmark[]>([])
  const [second, setSecond] = useState(() => clock.now())
  useEffect(() => ticker.add(() => setSecond(clock.now()), { fps: 1 }), [])
  useEffect(() => visited('book', id), [id])
  useEffect(() => {
    const load = () => void api.bookmarks().then(setMarks, () => {})
    load()
    window.addEventListener('bookmarks-changed', load)
    return () => window.removeEventListener('bookmarks-changed', load)
  }, [])
  const mine = useMemo(() => marks.filter((m) => b?.tracks.some((x) => x.id === m.trackId)), [marks, b])
  if (!b) return <Empty title={t('Hörbuch nicht gefunden')} text={t('Es ist nicht mehr in der Bibliothek.')} />
  const total = b.tracks.reduce((n, x) => n + x.durationMs, 0)
  const done = b.tracks.reduce((n, x) => n + heard(x), 0)
  const at = Math.max(0, b.tracks.findIndex((x) => !x.finished))
  const here = now && b.tracks.some((x) => x.id === now.id) ? now : null
  const narrator = b.tracks.flatMap((x) => x.credits).find((c) => c.role === 'Mitwirkung' || c.role === 'Komposition')
  const seekIn = (x: Track, ms: number) => {
    if (here?.id === x.id) return player.seek(ms)
    playAlbum(b, b.tracks.indexOf(x))
    setTimeout(() => player.seek(ms), 500)
  }
  interface Row { key: string; title: string; ms: number; run: () => void; done: boolean; here: boolean }
  const rows: Row[] = b.tracks.flatMap((x, i): Row[] =>
    x.chapters.length
      ? x.chapters.map((c, k) => {
          const end = c.endMs ?? x.chapters[k + 1]?.startMs ?? x.durationMs
          return { key: `${x.id}:${k}`, title: c.title, ms: end - c.startMs, run: () => seekIn(x, c.startMs), done: heard(x) >= end, here: here?.id === x.id && second >= c.startMs && second < end }
        })
      : [{ key: String(x.id), title: x.title, ms: x.durationMs, run: () => playAlbum(b, i), done: x.finished, here: here?.id === x.id }],
  )
  return (
    <>
      <Head art={<Cover id={b.cover} name={b.title} size={384} className="!h-[272px] !w-[204px]" />} kind={t('Hörbuch')} title={b.title} meta={<><span className="font-semibold text-ink">{b.artist}</span>{narrator && <span>{t('Gelesen von {x}', { x: narrator.name })}</span>}<span>{t('noch {x} von {y}', { x: longDuration(Math.max(0, total - done)), y: longDuration(total) })}</span></>}>
        <button type="button" className="btn btn-primary press" onClick={() => (here ? player.toggle() : playAlbum(b, at))}>{done > 0 ? t('Fortsetzen') : t('Von vorn hören')}</button>
        <Select className="!w-[120px]" label={t('Tempo')} value={String(speed)} onChange={(v) => player.speed(Number(v))} options={[0.75, 1, 1.25, 1.5, 1.75, 2, 2.5].map((s) => ({ value: String(s), label: `${number(s, 2)}×` }))} />
        <button type="button" className="btn press" disabled={!here} onClick={() => here && useDialog.getState().open({ kind: 'bookmark', track: here, at: clock.now() })}><BookmarkPlus size={16} aria-hidden /> {t('Lesezeichen')}</button>
        <button type="button" className="btn press" disabled={!here} onClick={() => {
          const c = here?.chapters.find((x) => clock.now() >= x.startMs && clock.now() < (x.endMs ?? Infinity))
          if (c?.endMs) player.timer({ kind: 'chapterEnd', atMs: c.endMs })
          else player.timer(null, true)
          toast({ text: t('Stoppt am Kapitelende') })
        }}>{t('Am Kapitelende stoppen')}</button>
      </Head>
      {mine.length > 0 && (
        <Section title={t('Lesezeichen')}>
          {mine.map((m) => {
            const x = b.tracks.find((y) => y.id === m.trackId)!
            return (
              <div key={m.id} className="track-row !grid-cols-[70px_minmax(0,1fr)_auto]">
                <button type="button" className="text-left font-semibold text-action tnum hover:underline" onClick={() => seekIn(x, m.positionMs)}>{clockTime(m.positionMs)}</button>
                <span className="min-w-0"><span className="clip block">{m.note || t('Ohne Notiz')}</span><span className="sub clip block">{x.title}</span></span>
                <IconButton label={t('Lesezeichen löschen')} onClick={() => void api.removeBookmark(m.id).then(setMarks, (e) => toast({ text: message(e), tone: 'error' }))}><X size={16} /></IconButton>
              </div>
            )
          })}
        </Section>
      )}
      <Section title={count(b.tracks.reduce((n, x) => n + Math.max(1, x.chapters.length), 0), 'Kapitel', 'Kapitel')}>
        {rows.map((c, i) => (
          <button key={c.key} type="button" className="track-row !h-12 w-full !grid-cols-[28px_minmax(0,1fr)_auto_64px] text-left" data-current={c.here} onClick={c.run}>
            <span className="text-center text-faint tnum">{i + 1}</span><span className="track-title clip font-medium">{c.title}</span><span className="sub">{c.done ? t('Gehört') : ''}</span><span className="text-right text-soft tnum">{clockTime(c.ms)}</span>
          </button>
        ))}
      </Section>
    </>
  )
}
