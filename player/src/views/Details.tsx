import { FileText, FolderPlus, FolderSync, Link2, MoreHorizontal, RefreshCw, Trash2, Upload } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Cover } from '@/components/Cover'
import { TrackTable } from '@/components/TrackTable'
import { Heart } from '@/components/Transport'
import { Chips, IconButton, Menu, Select } from '@/components/ui'
import { api, message, on } from '@/lib/api'
import { bytes, clockTime, count, date, dayLabel, longDuration, number } from '@/lib/format'
import { t } from '@/lib/i18n'
import type { Play, Track } from '@/lib/types'
import { importPaths, pickAudio, pickFile, pickFolder, saveText } from '@/shell/import'
import { KeyTag } from '@/shell/PlayBar'
import { trackMenu, useDialog } from '@/state/actions'
import { albumId, primaryArtist, useLibrary } from '@/state/library'
import { player } from '@/state/session'
import { toast } from '@/state/toast'
import { useRouteState, useUi } from '@/state/ui'
import { Empty, Head, PlayAll, Section } from './bits'
import { useScan } from '@/state/scan'

const fail = (e: unknown) => void toast({ text: message(e), tone: 'error' })
const SOURCES = { local: 'Lokale Datei', demo: 'Demo Provider', feed: 'Podcast-Feed' } as const

export function TrackView({ id }: { id: string }) {
  const x = useLibrary((s) => s.byId.get(Number(id)))
  const [text, setText] = useState<string | null>(null)
  const { go } = useUi.getState()
  useEffect(() => {
    let gone = false
    const load = () => void api.lyricsSource(Number(id)).then((s) => !gone && setText(s), () => !gone && setText(''))
    load()
    const off = on('lyrics', load)
    return () => {
      gone = true
      off()
    }
  }, [id])
  if (!x) return <Empty title={t('Titel nicht gefunden')} text={t('Er ist nicht mehr in der Bibliothek.')} />
  const trust = (x.bpmConfidence ?? 0) >= 0.35
  const facts: [string, React.ReactNode][] = [
    [t('Interpret'), <button key="a" type="button" className="hover:underline" onClick={() => go('artist', primaryArtist(x.artist))}>{x.artist}</button>],
    [t('Album'), <button key="b" type="button" className="hover:underline" onClick={() => go('album', albumId(x))}>{x.album}</button>],
    [t('Dauer'), clockTime(x.durationMs)],
    ...(x.year ? [[t('Jahr'), x.year] as [string, number]] : []),
    ...(x.genre ? [[t('Genre'), x.genre] as [string, string]] : []),
    ...(x.bpm && trust ? [[t('Tempo'), `${number(x.bpm, 1)} BPM`] as [string, string]] : []),
    ...(x.keyName ? [[t('Tonart'), <span key="k" className="flex items-center gap-2">{x.keyName} {x.key && <KeyTag value={x.key} />}</span>] as [string, React.ReactNode]] : []),
    ...(x.lufs && x.lufs > -69 ? [[t('Lautheit'), `${number(x.lufs, 1)} LUFS`] as [string, string]] : []),
    [t('Quelle'), t(SOURCES[x.source])],
    ...(x.codec && x.source === 'local' ? [[t('Format'), [x.codec, x.bitrate ? `${x.bitrate} kbit/s` : null, bytes(x.size)].filter(Boolean).join(', ')] as [string, string]] : []),
  ]
  const plain = (text ?? '').replace(/\[[^\]]*\]|<[^>]*>/g, '').trim()
  return (
    <>
      <Head art={<Cover id={x.cover} name={x.album} size={384} />} kind={t('Titel')} title={x.title} meta={<span>{x.artist}</span>}>
        <PlayAll kind="track" id={id} disabled={x.missing} onPlay={() => player.play({ kind: 'track', id, title: x.title }, [x], 0)} />
        <Heart track={x} size={20} />
        <Menu align="start" trigger={<button type="button" className="icon-btn press" aria-label={t('Mehr')}><MoreHorizontal size={20} aria-hidden /></button>} items={trackMenu([x])} />
      </Head>
      {!x.analysed && x.kind === 'music' && <p className="sub mb-4">{t('Tempo, Tonart und Lautheit werden im Hintergrund ermittelt.')}</p>}
      <div className="grid gap-x-14 gap-y-8 min-[1000px]:grid-cols-2">
        <section>
          <h2 className="h2 mb-3">{t('Angaben')}</h2>
          <dl className="grid grid-cols-[130px_1fr] gap-y-2.5">{facts.map(([k, v]) => <div key={k} className="contents"><dt className="text-soft">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}</dl>
          {x.credits.length > 0 && <><h2 className="h2 mt-8 mb-3">{t('Mitwirkende')}</h2><dl className="grid grid-cols-[130px_1fr] gap-y-2.5">{x.credits.map((c) => <div key={c.role + c.name} className="contents"><dt className="text-soft">{t(c.role)}</dt><dd>{c.name}</dd></div>)}</dl></>}
        </section>
        <section>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="h2">{t('Songtext')}</h2>
            <span className="flex gap-1">
              <IconButton label={t('LRC-Datei laden')} onClick={() => void pickFile(['lrc', 'txt'], 'LRC').then((p) => { if (p) void api.setLyrics(x.id, { path: p }).then(() => toast({ text: t('Text übernommen') }), fail) })}><Upload size={17} /></IconButton>
              <IconButton label={t('Text bearbeiten')} onClick={() => useDialog.getState().open({ kind: 'lyrics', track: x })}><FileText size={17} /></IconButton>
              {text && <button type="button" className="btn btn-small press" onClick={() => void saveText(text, `${x.title}.lrc`, 'lrc').catch(fail)}>{t('Als LRC sichern')}</button>}
            </span>
          </div>
          {text === null ? <div className="skeleton h-40" /> : plain ? <p data-selectable className="max-h-[420px] overflow-y-auto leading-7 whitespace-pre-line text-soft">{plain}</p> : <p className="text-soft">{t('Zu diesem Titel liegt kein Text vor. Eine LRC-Datei mit gleichem Namen im selben Ordner wird automatisch gefunden.')}</p>}
        </section>
      </div>
    </>
  )
}

export function History() {
  const byId = useLibrary((s) => s.byId)
  const [plays, setPlays] = useState<Play[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(() => {
    api.plays(Date.now() - 90 * 86400000, Date.now() + 1000).then((p) => { setPlays(p); setError(null) }, (e) => setError(message(e)))
  }, [])
  useEffect(() => {
    load()
    return on('history', load)
  }, [load])
  const days = useMemo(() => {
    const m = new Map<string, { track: Track; play: Play }[]>()
    for (const p of plays ?? []) {
      const track = byId.get(p.trackId)
      if (!track) continue
      const k = dayLabel(p.startedAt)
      m.set(k, [...(m.get(k) ?? []), { track, play: p }])
    }
    return [...m.entries()]
  }, [plays, byId])
  return (
    <>
      <div className="flex items-center justify-between gap-3 pt-3 pb-5">
        <div><h1 className="h1">{t('Verlauf')}</h1><p className="mt-1 text-soft">{t('Die letzten 90 Tage, gespeichert auf diesem Gerät.')}</p></div>
        <button type="button" className="btn press" onClick={() => useUi.getState().setOverlay('recap')}>{t('Rückblick öffnen')}</button>
      </div>
      {error && <Empty title={t('Der Verlauf ließ sich nicht laden')} text={error}><button type="button" className="btn press" onClick={load}>{t('Erneut laden')}</button></Empty>}
      {!plays && !error && <div className="skeleton h-64" />}
      {plays && !days.length && <Empty title={t('Noch nichts gehört')} text={t('Titel erscheinen hier, sobald sie mindestens fünf Sekunden liefen.')} />}
      {days.map(([day, list]) => (
        <section key={day} className="mb-7">
          <h2 className="h2 mb-2">{day}</h2>
          <TrackTable label={day} rows={list.map((x) => ({ key: x.play.id, track: x.track }))} onPlay={(i) => player.play({ kind: 'history', id: day, title: t('Verlauf') }, list.map((x) => x.track), i)} />
        </section>
      ))}
    </>
  )
}

export function Local() {
  const { tracks, folders } = useLibrary()
  const scan = useScan((s) => s.current)
  const [view, setView] = useRouteState<'all' | 'missing' | 'twins'>('view', 'all')
  const [busy, setBusy] = useState(false)
  const local = useMemo(() => tracks.filter((x) => x.source === 'local'), [tracks])
  const missing = useMemo(() => local.filter((x) => x.missing), [local])
  const twins = useMemo(() => {
    const m = new Map<string, Track[]>()
    for (const x of local) if (x.fingerprint) m.set(x.fingerprint, [...(m.get(x.fingerprint) ?? []), x])
    return [...m.values()].filter((g) => g.length > 1).flat()
  }, [local])
  const rows = { all: local, missing, twins }[view]
  const rescan = async () => {
    setBusy(true)
    try {
      const r = await api.rescan()
      const bad = r.find((x) => x.error)
      const sum = r.reduce((n, x) => n + (x.report?.added ?? 0), 0)
      toast(bad ? { text: bad.error!, tone: 'error' } : { text: t('{n} neu aufgenommen.', { n: count(sum, 'Titel', 'Titel') }) })
    } catch (e) {
      fail(e)
    } finally {
      setBusy(false)
    }
  }
  const relink = async (x: Track) => {
    const p = await pickAudio()
    if (!p) return
    try {
      await api.relink(x.id, p)
      toast({ text: t('„{x}“ ist wieder verfügbar', { x: x.title }) })
    } catch (e) {
      fail(e)
    }
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5 pt-3 pb-5">
        <h1 className="h1 mr-auto">{t('Lokale Dateien')}</h1>
        <button type="button" className="btn press" disabled={busy || !folders.length} onClick={() => void rescan()}><FolderSync size={17} aria-hidden /> {t('Neu einlesen')}</button>
        <button type="button" className="btn btn-primary press" onClick={() => void pickFolder()}><FolderPlus size={17} aria-hidden /> {t('Ordner einbinden')}</button>
      </div>
      {scan && (
        <div className="sheet !py-4" role="status">
          <div className="flex items-center justify-between gap-4"><span className="clip">{t('Lese {x}', { x: scan.path })}</span><button type="button" className="btn btn-small press" onClick={() => void api.cancelScan()}>{t('Abbrechen')}</button></div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-tile-hover"><div className="h-full origin-left bg-action transition-transform" style={{ transform: `scaleX(${scan.total ? scan.done / scan.total : 0})` }} /></div>
          <p className="sub mt-2 tnum">{t('{a} von {b} Dateien', { a: number(scan.done), b: number(scan.total) })}</p>
        </div>
      )}
      {folders.map((f) => (
        <div key={f.path} className="mb-2 flex items-center gap-3 rounded-2xl bg-tile py-2.5 pr-2 pl-4">
          <span className="min-w-0 flex-1"><span className="clip block font-semibold">{f.path}</span><span className="sub">{f.scannedAt ? t('Eingelesen am {x}', { x: date(f.scannedAt) }) : t('Noch nicht eingelesen')}</span></span>
          <Select className="!w-[150px]" label={t('Inhalt des Ordners')} value={f.kind} onChange={(kind) => void api.addFolder(f.path, kind).catch(fail)} options={[{ value: 'auto', label: t('Automatisch') }, { value: 'music', label: t('Musik') }, { value: 'episode', label: t('Podcast') }, { value: 'chapter', label: t('Hörbuch') }]} />
          <IconButton label={t('Ordner lösen')} onClick={() => void api.removeFolder(f.path).then(() => toast({ text: t('Ordner gelöst. Die Dateien bleiben auf dem Datenträger.'), action: { label: t('Wieder aufnehmen'), run: () => void api.addFolder(f.path, f.kind).catch(fail) } }), fail)}><Trash2 size={17} /></IconButton>
        </div>
      ))}
      {local.length > 0 && <div className="mt-6 mb-3"><Chips label={t('Ansicht')} value={view} onChange={(v) => setView(v ?? 'all')} options={[{ value: 'all', label: `${t('Alle')} (${number(local.length)})` }, { value: 'missing', label: `${t('Fehlende')} (${number(missing.length)})` }, { value: 'twins', label: `${t('Duplikate')} (${number(twins.length)})` }]} /></div>}
      {!local.length && !scan && <div className="mt-4"><Empty title={t('Noch keine eigenen Dateien')} text={t('Zieh Dateien oder Ordner in dieses Fenster. Unterstützt werden MP3, FLAC, WAV, M4A, M4B, AAC, ALAC und OGG Vorbis.')}><button type="button" className="btn press" onClick={() => void pickAudio().then((p) => { if (p) void importPaths([p]) })}>{t('Einzelne Datei wählen')}</button></Empty></div>}
      {view === 'missing' && missing.length > 0 ? (
        missing.map((x) => (
          <div key={x.id} className="track-row !grid-cols-[40px_minmax(0,1fr)_auto]">
            <Cover id={x.cover} name={x.title} className="h-10 w-10 opacity-60" />
            <span className="min-w-0"><span className="clip block font-semibold">{x.title}</span><span className="sub clip block">{x.uri}</span></span>
            <span className="flex gap-1.5"><button type="button" className="btn btn-small press" onClick={() => void relink(x)}><Link2 size={15} aria-hidden /> {t('Neu zuordnen')}</button><IconButton label={t('Aus Bibliothek entfernen')} onClick={() => void api.removeTracks([x.id]).catch(fail)}><Trash2 size={16} /></IconButton></span>
          </div>
        ))
      ) : (
        rows.length > 0 && <TrackTable label={t('Lokale Dateien')} showAdded rows={rows.map((track) => ({ key: track.id, track, added: track.addedAt }))} onPlay={(i) => player.play({ kind: 'local', id: view, title: t('Lokale Dateien') }, rows, i)} />
      )}
      {local.length > 0 && !rows.length && <p className="text-soft">{view === 'missing' ? t('Alle Dateien sind erreichbar.') : t('Keine doppelten Dateien gefunden.')}</p>}
    </>
  )
}

function EpisodeRow({ x, onPlay }: { x: Track; onPlay: () => void }) {
  const { go } = useUi.getState()
  const done = x.finished ? 1 : x.durationMs ? x.positionMs / x.durationMs : 0
  return (
    <div className="track-row !h-auto !grid-cols-[minmax(0,1fr)_auto] !items-start !py-3.5">
      <div className="min-w-0">
        <button type="button" className="block max-w-full text-left font-semibold hover:underline" onClick={() => go('episode', String(x.id))}>{x.title}</button>
        {x.description && <p className="mt-1 line-clamp-2 max-w-[80ch] text-soft">{x.description}</p>}
        <p className="sub mt-1.5 flex items-center gap-2.5">
          <span>{[x.publishedAt ? date(x.publishedAt) : null, x.durationMs ? longDuration(x.durationMs) : null].filter(Boolean).join(', ')}</span>
          {done > 0 && done < 1 && <span className="flex items-center gap-2"><span className="h-1 w-20 overflow-hidden rounded bg-tile-hover"><span className="block h-full bg-action" style={{ width: `${done * 100}%` }} /></span>{t('noch {x}', { x: longDuration(x.durationMs - x.positionMs) })}</span>}
          {x.finished && <span>{t('Gehört')}</span>}
        </p>
      </div>
      <button type="button" className="btn btn-small press" onClick={onPlay}>{done > 0 && done < 1 ? t('Fortsetzen') : t('Abspielen')}</button>
    </div>
  )
}

export function Podcasts() {
  const { feeds, episodes } = useLibrary()
  const [busy, setBusy] = useState(false)
  const { go } = useUi.getState()
  const loose = useMemo(() => episodes.filter((e) => !e.feedId), [episodes])
  const refresh = async () => {
    setBusy(true)
    try {
      const bad = await api.refreshFeeds()
      toast(bad.length ? { text: bad[0]!, tone: 'error' } : { text: t('Alle Podcasts sind aktuell') })
    } catch (e) {
      fail(e)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5 pt-3 pb-5">
        <h1 className="h1 mr-auto">{t('Podcasts')}</h1>
        <button type="button" className="btn press" disabled={busy || !feeds.length} onClick={() => void refresh()}><RefreshCw size={16} className={busy ? 'animate-spin' : ''} aria-hidden /> {t('Aktualisieren')}</button>
        <button type="button" className="btn btn-primary press" onClick={() => useDialog.getState().open({ kind: 'feed' })}>{t('Podcast abonnieren')}</button>
      </div>
      {feeds.length > 0 && <div className="grid-cards">{feeds.map((f) => <button key={f.id} type="button" className="card" onClick={() => go('feed', String(f.id))}><Cover id={f.cover} name={f.title} size={384} /><span className="clip mt-2.5 block font-semibold">{f.title}</span><span className="sub">{count(episodes.filter((e) => e.feedId === f.id && !e.finished).length, 'offene Folge', 'offene Folgen')}</span></button>)}</div>}
      {loose.length > 0 && <Section title={t('Eigene Dateien')}>{loose.map((x) => <EpisodeRow key={x.id} x={x} onPlay={() => player.play({ kind: 'podcast', id: x.album, title: x.album }, [x], 0)} />)}</Section>}
      {!feeds.length && !loose.length && <Empty title={t('Noch keine Podcasts')} text={t('Du brauchst die Adresse des RSS-Feeds. Die meisten Shows verlinken sie auf ihrer Website.')}><button type="button" className="btn btn-primary press" onClick={() => useDialog.getState().open({ kind: 'feed' })}>{t('Adresse eingeben')}</button></Empty>}
    </>
  )
}

export function FeedView({ id }: { id: string }) {
  const f = useLibrary((s) => s.feeds.find((x) => String(x.id) === id))
  const episodes = useLibrary((s) => s.episodes)
  const [filter, setFilter] = useRouteState<'all' | 'open' | 'begun'>('filter', 'all')
  const [sort, setSort] = useRouteState<'new' | 'old'>('sort', 'new')
  const list = useMemo(() => {
    const own = episodes.filter((e) => String(e.feedId) === id && (filter === 'all' || (filter === 'open' ? !e.finished : e.positionMs > 0 && !e.finished)))
    return own.sort((a, b) => ((b.publishedAt ?? 0) - (a.publishedAt ?? 0)) * (sort === 'new' ? 1 : -1))
  }, [episodes, id, filter, sort])
  if (!f) return <Empty title={t('Podcast nicht gefunden')} text={t('Er wurde abbestellt.')} />
  const play = (x: Track) => player.play({ kind: 'podcast', id, title: f.title }, list, list.indexOf(x))
  const next = list.find((x) => x.positionMs > 0 && !x.finished) ?? list.find((x) => !x.finished)
  return (
    <>
      <Head art={<Cover id={f.cover} name={f.title} size={384} />} kind={t('Podcast')} title={f.title} text={f.description.length > 260 ? `${f.description.slice(0, 260)}…` : f.description} meta={<span>{f.author}</span>}>
        <PlayAll kind="podcast" id={id} disabled={!next} label={next?.positionMs ? t('Fortsetzen') : undefined} onPlay={() => next && play(next)} />
        <button type="button" className="btn press" onClick={() => void api.removeFeed(f.id).then(() => { useUi.getState().go('podcasts'); toast({ text: t('„{x}“ abbestellt', { x: f.title }), action: { label: t('Rückgängig'), run: () => void api.subscribeFeed(f.url).catch(fail) } }) }, fail)}>{t('Abbestellen')}</button>
        <span className="ml-auto flex gap-2.5">
          <Select className="!w-[170px]" label={t('Sortieren')} value={sort} onChange={setSort} options={[{ value: 'new', label: t('Neueste zuerst') }, { value: 'old', label: t('Älteste zuerst') }]} />
        </span>
      </Head>
      <div className="mb-3"><Chips label={t('Folgen filtern')} value={filter} onChange={(v) => setFilter(v ?? 'all')} options={[{ value: 'all', label: t('Alle') }, { value: 'open', label: t('Offen') }, { value: 'begun', label: t('Angefangen') }]} /></div>
      {list.slice(0, 300).map((x) => <EpisodeRow key={x.id} x={x} onPlay={() => play(x)} />)}
      {!list.length && <p className="text-soft">{t('Keine Folge passt zu diesem Filter.')}</p>}
    </>
  )
}

export function Chapters({ x, onPlayAt }: { x: Track; onPlayAt: (ms: number) => void }) {
  if (!x.chapters.length) return null
  return (
    <Section title={t('Kapitel')}>
      {x.chapters.map((c, i) => (
        <button key={i} type="button" className="track-row !h-12 w-full !grid-cols-[28px_minmax(0,1fr)_60px] text-left" onClick={() => onPlayAt(c.startMs)}>
          <span className="text-center text-faint tnum">{i + 1}</span><span className="clip font-medium">{c.title}</span><span className="text-right text-soft tnum">{clockTime(c.startMs)}</span>
        </button>
      ))}
    </Section>
  )
}

export function EpisodeView({ id }: { id: string }) {
  const x = useLibrary((s) => s.byId.get(Number(id)))
  if (!x) return <Empty title={t('Folge nicht gefunden')} text={t('Sie ist nicht mehr im Feed.')} />
  const ctx = { kind: 'podcast', id: String(x.feedId ?? x.album), title: x.album }
  const start = () => player.play(ctx, [x], 0)
  return (
    <>
      <Head art={<Cover id={x.cover} name={x.album} size={384} />} kind={t('Folge')} title={x.title} meta={<><button type="button" className="font-semibold text-ink hover:underline" onClick={() => x.feedId && useUi.getState().go('feed', String(x.feedId))}>{x.album}</button><span>{[x.publishedAt ? date(x.publishedAt) : null, x.durationMs ? longDuration(x.durationMs) : null].filter(Boolean).join(', ')}</span></>}>
        <button type="button" className="btn btn-primary press" onClick={start}>{x.positionMs && !x.finished ? t('Fortsetzen bei {x}', { x: clockTime(x.positionMs) }) : t('Abspielen')}</button>
        <button type="button" className="btn press" onClick={() => void api.setProgress(x.id, 0, !x.finished).catch(fail)}>{x.finished ? t('Als offen markieren') : t('Als gehört markieren')}</button>
        <Heart track={x} size={20} />
      </Head>
      {x.description && <p data-selectable className="max-w-[72ch] leading-7 whitespace-pre-line text-soft">{x.description}</p>}
      <Chapters x={x} onPlayAt={(ms) => { start(); setTimeout(() => player.seek(ms), 500) }} />
    </>
  )
}
