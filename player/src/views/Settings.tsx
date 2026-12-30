import { AudioLines, Cable, Captions, Gauge, HardDrive, Info, Keyboard, Palette, Play, Search, Settings2 } from 'lucide-react'
import { save } from '@tauri-apps/plugin-dialog'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Marker, Segment, Select, Slider, Swap, Switch } from '@/components/ui'
import { api, message } from '@/lib/api'
import { bytes, count, number } from '@/lib/format'
import { t } from '@/lib/i18n'
import { ticker } from '@/lib/ticker'
import type { LyricLine, Usage } from '@/lib/types'
import { pickFile, pickFolder } from '@/shell/import'
import { useDialog } from '@/state/actions'
import { useApp } from '@/state/app'
import { rank, score, useLibrary } from '@/state/library'
import { player, useSession } from '@/state/session'
import { INKS, MOVES, REVEALS, useSettings, type LyricFx, type Settings as S } from '@/state/settings'
import { toast } from '@/state/toast'
import { useRoute, useUi } from '@/state/ui'
import { WordLine } from '@/stage/WordLine'
import { Appearance } from './Appearance'
import { Equalizer, setAudio } from './Equalizer'
import { GlobalKeys, ListenBrainz, Phone } from './Connect'
import { ConfirmButton } from './Profile'
import { openSetting, SETTINGS } from './settings-index'

export function Setting({ title, text, children, stack }: { title: string; text?: string; children: ReactNode; stack?: boolean }) {
  return <div className="setting" data-stack={stack} data-setting={title}><span><span className="block font-semibold">{title}</span>{text && <span className="sub block max-w-[52ch]">{text}</span>}</span>{children}</div>
}

export function Range({ title, text, value, min, max, step, show, onChange }: { title: string; text?: string; value: number; min: number; max: number; step: number; show: (v: number) => string; onChange: (v: number) => void }) {
  return <Setting title={title} text={text}><span className="flex w-[230px] items-center gap-3"><Slider label={title} value={value} min={min} max={max} step={step} text={show(value)} onChange={onChange} /><span className="w-14 text-right text-soft tnum">{show(value)}</span></span></Setting>
}

const I = { size: 18, strokeWidth: 1.8, 'aria-hidden': true } as const
const fail = (e: unknown) => void toast({ text: t(message(e)), tone: 'error' })
const pct = (v: number) => `${Math.round(v * 100)} %`

const SECTIONS: { id: string; name: string; icon: ReactNode; words: string; keys: readonly (keyof S)[] }[] = [
  { id: 'allgemein', name: 'Allgemein', icon: <Settings2 {...I} />, words: 'Sprache Name Bedienungshilfen Kontrast Bewegung Transparenz Infobereich Hintergrund', keys: ['language', 'reducedMotion', 'highContrast', 'reduceTransparency'] },
  { id: 'wiedergabe', name: 'Wiedergabe', icon: <Play {...I} />, words: 'Crossfade Überblenden Beatmatching Lautstärke normalisieren Mono Tempo', keys: [] },
  { id: 'klang', name: 'Klang', icon: <AudioLines {...I} />, words: 'Equalizer Limiter Effekt Hall Bass Vorverstärker Spektrum', keys: ['bandMode', 'eqPreset'] },
  { id: 'texte', name: 'Texte', icon: <Captions {...I} />, words: 'Lyrics Songtext Karaoke Animation Schriftgröße Übersetzung', keys: ['lyricsFx', 'cinemaFx', 'lyricsSize', 'lyricsIntensity', 'lyricsTranslation'] },
  { id: 'darstellung', name: 'Darstellung', icon: <Palette {...I} />, words: 'Design Theme Farbe Akzent Blur Schrift Glas Classic OLED Player Kino', keys: [] },
  { id: 'leistung', name: 'Leistung', icon: <Gauge {...I} />, words: 'Performance Gaming FPS Bildrate Speicher CPU', keys: ['performance', 'fps'] },
  { id: 'speicher', name: 'Speicher', icon: <HardDrive {...I} />, words: 'Cache Offline Folgen Cover Ordner Backup Umzug', keys: [] },
  { id: 'verbindungen', name: 'Verbindungen', icon: <Cable {...I} />, words: 'Spotify Discord Demo ListenBrainz Handy Fernbedienung QR', keys: [] },
  { id: 'tastatur', name: 'Tastatur', icon: <Keyboard {...I} />, words: 'Kürzel Tasten', keys: [] },
  { id: 'info', name: 'Info', icon: <Info {...I} />, words: 'Version Quellen Funktionen Update Aktualisierung', keys: [] },
]

export default function Settings() {
  const route = useRoute()
  const { set, reset } = useSettings()
  const [q, setQ] = useState('')
  const current = SECTIONS.find((s) => s.id === route.id) ?? SECTIONS[0]!
  const hits = q.trim() ? rank(SETTINGS, q, (x) => [t(x.title)], 8) : []
  const list = SECTIONS.filter((s) => !q || score(q, t(s.name), s.words))
  const { go } = useUi.getState()
  const Body = BODIES[current.id]!
  return (
    <div className="settings pt-3">
      <nav className="settings-nav" aria-label={t('Einstellungsbereiche')}>
        <h1 className="h1 mb-4 max-[1099px]:hidden">{t('Einstellungen')}</h1>
        <label className="searchbar mb-3 !h-9 !px-3"><Search size={14} aria-hidden /><span className="sr">{t('Einstellungen durchsuchen')}</span><input value={q} placeholder={t('Durchsuchen')} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key !== 'Enter') return; if (hits[0]) openSetting(hits[0]); else if (list[0]) go('settings', list[0].id) }} /></label>
        {list.map((s) => <button key={s.id} type="button" aria-label={t(s.name)} aria-current={s.id === current.id} title={t(s.name)} onClick={() => go('settings', s.id)}>{s.id === current.id && <Marker group="settings" />}{s.icon}<span>{t(s.name)}</span></button>)}
        {hits.length > 0 && <div role="group" aria-label={t('Einzelne Einstellungen')} className="mt-2 border-t border-white/10 pt-2 max-[1099px]:contents">{hits.map((x) => <button key={x.section + x.title} type="button" className="!h-auto !py-2" data-hit onClick={() => openSetting(x)}><span className="min-w-0"><span className="clip block text-ink">{t(x.title)}</span><span className="sub clip block">{t(x.name)}</span></span></button>)}</div>}
        {!list.length && !hits.length && <p className="sub px-2.5">{t('Keine Einstellung passt.')}</p>}
      </nav>
      <div className="min-w-0 pb-6">
        <div className="mb-4 flex min-h-[40px] items-center justify-between gap-3"><h2 className="h1 !text-[1.5rem]">{t(current.name)}</h2>{current.keys.length > 0 && <button type="button" className="btn btn-small press" onClick={() => { const old = Object.fromEntries(current.keys.map((k) => [k, useSettings.getState()[k]])) as Partial<S>; reset(current.keys); toast({ text: t('Bereich zurückgesetzt'), action: { label: t('Rückgängig'), run: () => set(old) } }) }}>{t('Bereich zurücksetzen')}</button>}</div>
        <Swap id={current.id} order={SECTIONS.indexOf(current)}><Body /></Swap>
      </div>
    </div>
  )
}

function General() {
  const s = useSettings()
  return (
    <>
      <div className="sheet">
        <Setting title={t('Sprache')}><Segment label={t('Sprache')} value={s.language} onChange={(language) => s.set({ language })} options={[{ value: 'de', label: 'Deutsch' }, { value: 'en', label: 'English' }]} /></Setting>
      </div>
      <div className="sheet">
        <Setting title={t('Player-Position')} text={t('Rechts zeigt der Player ein großes Cover und darunter die nächsten Titel. Dafür braucht das Fenster 1100 Pixel Breite.')}><Segment label={t('Player-Position')} value={s.playerDock} onChange={(playerDock) => s.set({ playerDock })} options={[{ value: 'bottom', label: t('Unten') }, { value: 'right', label: t('Rechts') }]} /></Setting>
        <Setting title={t('DJ-Modus')} text={t('Hintergrund, Lichtring und alle Szenen bewegen sich mit Bass und Schlag. Mit reduzierter Bewegung bleibt der Hintergrund ruhig.')}><Switch label={t('DJ-Modus')} checked={s.dj} onChange={(dj) => s.set({ dj })} /></Setting>
      </div>
      <div className="sheet">
        <Setting title={t('Beim Schließen des Fensters')} text={t('Gilt, solange Musik läuft. Im Hintergrund bleibt Remixtify über das Symbol neben der Uhr erreichbar.')}><Segment label={t('Beim Schließen des Fensters')} value={s.background} onChange={(background) => s.set({ background })} options={[{ value: 'ask', label: t('Fragen') }, { value: 'stay', label: t('Weiterspielen') }, { value: 'quit', label: t('Beenden') }]} /></Setting>
        <Setting title={t('Mini-Player im Vordergrund')}><Switch label={t('Mini-Player im Vordergrund')} checked={s.miniOnTop} onChange={(miniOnTop) => s.set({ miniOnTop })} /></Setting>
      </div>
      <div className="sheet">
        <Setting title={t('Bewegung')} text={t('Reduziert ersetzt Flüge und Parallaxe durch kurze Überblendungen.')}><Segment label={t('Bewegung')} value={s.reducedMotion} onChange={(reducedMotion) => s.set({ reducedMotion })} options={[{ value: 'system', label: t('System') }, { value: 'off', label: t('Voll') }, { value: 'on', label: t('Reduziert') }]} /></Setting>
        <Setting title={t('Hoher Kontrast')} text={t('Hellt Nebentexte, Linien und abgedunkelte Textzeilen auf.')}><Switch label={t('Hoher Kontrast')} checked={s.highContrast} onChange={(highContrast) => s.set({ highContrast })} /></Setting>
        <Setting title={t('Transparenz verringern')} text={t('Flächen werden deckend, Unschärfe entfällt.')}><Switch label={t('Transparenz verringern')} checked={s.reduceTransparency} onChange={(reduceTransparency) => s.set({ reduceTransparency })} /></Setting>
      </div>
    </>
  )
}

function Playback() {
  const a = useSession((s) => s.audio)
  const speed = useSession((s) => s.speed)
  const { autoplay, set } = useSettings()
  if (!a) return null
  return (
    <>
      <div className="sheet">
        <Setting title={t('Endlos weiterspielen')} text={t('Nach dem letzten lokalen Titel folgen ähnliche aus deiner Bibliothek. Mit Wiederholung bleibt es bei deiner Auswahl.')}><Switch label={t('Endlos weiterspielen')} checked={autoplay} onChange={(v) => set({ autoplay: v })} /></Setting>
      </div>
      <div className="sheet">
        <Range title={t('Überblendung')} text={t('Gilt zwischen Musiktiteln. Aufeinanderfolgende Albumtitel bleiben lückenlos.')} value={a.crossfade} min={0} max={20} step={1} show={(v) => (v ? `${v} s` : t('Aus'))} onChange={(crossfade) => setAudio({ crossfade })} />
        <Setting title={t('Beatmatching')} text={t('Gleicht das Tempo an, wenn beide Titel ein verlässliches Taktraster haben und höchstens 8 % auseinanderliegen.')}><Switch label={t('Beatmatching')} checked={a.beatmatch} disabled={a.crossfade === 0} onChange={(beatmatch) => setAudio({ beatmatch })} /></Setting>
        <Setting title={t('Übergang von Hand einstellen')} text={t('Öffnet den Editor für den laufenden und den nächsten Titel.')}><MixButton /></Setting>
      </div>
      <div className="sheet">
        <Setting title={t('Lautstärke angleichen')} text={t('Bringt alle Titel auf −14 LUFS. Grundlage ist die Analyse nach BS.1770.')}><Switch label={t('Lautstärke angleichen')} checked={a.normalize} onChange={(normalize) => setAudio({ normalize })} /></Setting>
        <Setting title={t('Mono')} text={t('Beide Kanäle auf beiden Seiten.')}><Switch label={t('Mono')} checked={a.mono} onChange={(mono) => setAudio({ mono })} /></Setting>
        <Setting title={t('Tempo für Gesprochenes')} text={t('Podcasts und Hörbücher, ohne Änderung der Tonhöhe.')}><Select className="!w-[120px]" label={t('Tempo für Gesprochenes')} value={String(speed)} onChange={(v) => player.speed(Number(v))} options={[0.75, 1, 1.25, 1.5, 1.75, 2, 2.5].map((s) => ({ value: String(s), label: `${number(s, 2)}×` }))} /></Setting>
      </div>
    </>
  )
}

function MixButton() {
  const q = useSession((s) => s.queue)
  const byId = useLibrary((s) => s.byId)
  const a = q.current ? byId.get(q.current.trackId) : undefined
  const n = q.manual[0] ?? q.upcoming[0]
  const b = n ? byId.get(n.trackId) : undefined
  const ok = a?.kind === 'music' && b?.kind === 'music' && a.id !== b.id
  return <button type="button" className="btn btn-small press" disabled={!ok} onClick={() => { useUi.setState({ mixPair: [a!.id, b!.id] }); useUi.getState().setOverlay('mix') }}>{t('Editor öffnen')}</button>
}

const SAMPLE: LyricLine = (() => {
  const words = 'Wir fahren durch die Nacht'.split(' ')
  const len = [380, 640, 420, 300, 900]
  let at = 500
  const list = words.map((text, i) => {
    const w = { text, startMs: at, endMs: at + len[i]! }
    at += len[i]!
    return w
  })
  return { startMs: 500, endMs: at, text: words.join(' '), words: list, translation: null, voice: 0 }
})()

function FxPreview({ fx }: { fx: LyricFx }) {
  const start = useRef(performance.now())
  const time = useCallback(() => (performance.now() - start.current) % 4600, [])
  return <div className="my-2 grid h-24 place-items-center rounded-2xl bg-black/30 text-[1.75rem] font-bold tracking-tight"><WordLine line={SAMPLE} active fx={fx} time={time} /></div>
}

const FX = {
  reveal: { label: 'Aufdeckung', names: { line: 'Ganze Zeile', jump: 'Wortsprung', mask: 'Laufende Maske', sheen: 'Lichtsaum' }, all: REVEALS },
  move: { label: 'Bewegung', names: { calm: 'Ruhig', lift: 'Anheben', grow: 'Vergrößern', advance: 'Nachrücken' }, all: MOVES },
  ink: { label: 'Farbe', names: { white: 'Weiß', accent: 'Akzent' }, all: INKS },
} as const

export function FxEditor({ field }: { field: 'lyricsFx' | 'cinemaFx' }) {
  const fx = useSettings((s) => s[field])
  const set = useSettings((s) => s.set)
  return (
    <>
      <FxPreview fx={fx} />
      {(['reveal', 'move', 'ink'] as const).map((k) => (
        <Setting key={k} title={t(FX[k].label)}>
          <Segment label={t(FX[k].label)} value={fx[k] as string} onChange={(v) => set({ [field]: { ...fx, [k]: v } })} options={FX[k].all.map((v) => ({ value: v as string, label: t((FX[k].names as Record<string, string>)[v]!) }))} />
        </Setting>
      ))}
    </>
  )
}

function Texts() {
  const s = useSettings()
  return (
    <>
      <div className="sheet"><h3 className="h2 pt-3">{t('Textansicht')}</h3><FxEditor field="lyricsFx" /></div>
      <div className="sheet"><h3 className="h2 pt-3">{t('Kinomodus')}</h3><FxEditor field="cinemaFx" /></div>
      <div className="sheet">
        <Range title={t('Schriftgröße')} value={s.lyricsSize} min={0.7} max={1.6} step={0.05} show={pct} onChange={(lyricsSize) => s.set({ lyricsSize })} />
        <Range title={t('Bewegungsstärke')} value={s.lyricsIntensity} min={0} max={1.5} step={0.05} show={pct} onChange={(lyricsIntensity) => s.set({ lyricsIntensity })} />
        <Setting title={t('Texte online suchen')} text={t('Fehlt ein Text, fragt Remixtify die freie Datenbank LRCLIB. Gesendet werden Interpret, Titel, Album und Dauer.')}><Switch label={t('Texte online suchen')} checked={s.onlineLyrics} onChange={(onlineLyrics) => s.set({ onlineLyrics })} /></Setting>
        <Setting title={t('Übersetzung zeigen')} text={t('Eine zweite LRC-Zeile mit gleicher Zeitmarke gilt als Übersetzung.')}><Switch label={t('Übersetzung zeigen')} checked={s.lyricsTranslation} onChange={(lyricsTranslation) => s.set({ lyricsTranslation })} /></Setting>
      </div>
      <p className="sub px-1">{t('Vier Aufdeckungen, vier Bewegungen und zwei Farben ergeben 32 Kombinationen. Beide Ansichten merken sich ihre eigene.')}</p>
    </>
  )
}

function Performance() {
  const s = useSettings()
  const boot = useApp((x) => x.startupMs)
  const [u, setU] = useState<Usage | null>(null)
  const [fps, setFps] = useState<{ avg: number; low: number } | null>(null)
  const [measuring, setMeasuring] = useState(false)
  useEffect(() => {
    const load = () => !ticker.paused && void api.usage().then(setU, () => {})
    load()
    const id = setInterval(load, 2000)
    return () => clearInterval(id)
  }, [])
  const measure = () => {
    setMeasuring(true)
    ticker.frames = []
    ticker.measuring = true
    const off = ticker.add(() => {})
    setTimeout(() => {
      off()
      ticker.measuring = false
      const f = [...ticker.frames].sort((a, b) => a - b)
      if (f.length) setFps({ avg: 1000 / (f.reduce((a, b) => a + b, 0) / f.length), low: 1000 / f[Math.floor(f.length * 0.99)]! })
      setMeasuring(false)
    }, 3000)
  }
  return (
    <>
      <div className="sheet">
        <Setting title={t('Performance-Modus')} text={t('Halbiert die Auflösung der Szenen, begrenzt Effekte auf 30 Bilder, dünnt Partikel aus und pausiert Titelanalysen. Automatisch heißt: sobald ein anderes Fenster im Vordergrund ist, etwa ein Spiel.')}><Segment label={t('Performance-Modus')} value={s.performance} onChange={(performance) => s.set({ performance })} options={[{ value: 'off', label: t('Aus') }, { value: 'auto', label: t('Automatisch') }, { value: 'on', label: t('An') }]} /></Setting>
        <Setting title={t('Bildrate der Effekte')} text={t('Übergänge und Bedienung folgen immer deinem Bildschirm.')}><Select className="!w-[190px]" label={t('Bildrate der Effekte')} value={String(s.fps)} onChange={(v) => s.set({ fps: Number(v) })} options={[{ value: '30', label: '30' }, { value: '60', label: '60' }, { value: '120', label: '120' }, { value: '144', label: '144' }, { value: '0', label: t('Wie der Bildschirm') }]} /></Setting>
      </div>
      <div className="sheet">
        <h3 className="h2 pt-3 pb-1">{t('Gemessen auf diesem Gerät')}</h3>
        <dl className="grid grid-cols-[1fr_auto] gap-y-2.5 py-3">
          <dt className="font-semibold">{t('Arbeitsspeicher gesamt')}</dt><dd className="tnum font-semibold">{u ? bytes(u.appBytes + u.webviewBytes) : '…'}</dd>
          <dt className="text-soft">{t('Davon Hauptprozess')}</dt><dd className="tnum">{u ? bytes(u.appBytes) : '…'}</dd>
          <dt className="text-soft">{t('Davon WebView, {n} Prozesse', { n: u ? u.processes - 1 : 0 })}</dt><dd className="tnum">{u ? bytes(u.webviewBytes) : '…'}</dd>
          <dt className="text-soft">{t('Mit mehrfach gezähltem, geteiltem Speicher')}</dt><dd className="tnum">{u ? bytes(u.sharedBytes) : '…'}</dd>
          <dt className="text-soft">{t('Prozessorlast, alle Kerne')}</dt><dd className="tnum">{u ? `${number(u.cpu, 1)} %` : '…'}</dd>
          <dt className="text-soft">{t('Start bis zur Oberfläche')}</dt><dd className="tnum">{boot ? `${number(boot)} ms` : '…'}</dd>
          <dt className="text-soft">{t('Bildrate, Durchschnitt und schwächstes Prozent')}</dt><dd className="tnum">{fps ? `${number(fps.avg)} / ${number(fps.low)}` : '–'}</dd>
        </dl>
        <button type="button" className="btn btn-small press mb-4" disabled={measuring} onClick={measure}>{measuring ? t('Misst drei Sekunden') : t('Bildrate messen')}</button>
      </div>
    </>
  )
}

function Storage() {
  const folders = useLibrary((s) => s.folders)
  const [d, setD] = useState<Awaited<ReturnType<typeof api.storage>> | null>(null)
  const load = useCallback(() => void api.storage().then(setD, fail), [])
  useEffect(load, [load])
  const [busy, setBusy] = useState(false)
  const backup = async () => {
    try {
      const path = await save({ defaultPath: `Remixtify ${new Date().toISOString().slice(0, 10)}.json`, filters: [{ name: 'JSON', extensions: ['json'] }] })
      if (!path) return
      await api.exportBackup(path)
      toast({ text: t('Sicherung gespeichert') })
    } catch (e) {
      fail(e)
    }
  }
  const restore = async () => {
    const path = await pickFile(['json'], 'JSON')
    if (!path) return
    setBusy(true)
    try {
      const { report: r, problems } = await api.importBackup(path)
      const missing = r.missing ? ` ${t('{n} fehlen noch, binde ihren Ordner ein.', { n: count(r.missing, 'Datei', 'Dateien') })}` : ''
      toast({ text: `${t('Sicherung eingelesen: {n}.', { n: count(r.playlists, 'Playlist', 'Playlists') })}${missing}${problems.length ? ` ${problems[0]}` : ''}`, ttl: 9000 })
      load()
    } catch (e) {
      fail(e)
    } finally {
      setBusy(false)
    }
  }
  const clear = (what: 'covers' | 'episodes') => void api.clearCache(what).then((n) => { toast({ text: t('{x} freigegeben', { x: bytes(n) }) }); load() }, fail)
  return (
    <>
      <div className="sheet">
        <Setting title={t('Eigene Musik')} text={t('{n} Ordner eingebunden. Remixtify verändert diese Dateien nicht.', { n: folders.length })}><span className="tnum">{d ? bytes(d.music) : '…'}</span></Setting>
        <Setting title={t('Geladene Podcast-Folgen')} text={t('Folgen werden beim Abspielen vollständig geladen und sind danach offline verfügbar.')}><span className="flex items-center gap-3"><span className="tnum">{d ? bytes(d.episodes) : '…'}</span><ConfirmButton label={t('Leeren')} confirm={t('Wirklich leeren')} onConfirm={() => clear('episodes')} /></span></Setting>
        <Setting title={t('Coverbilder')} text={t('Entfernt Vorschaubilder und nicht mehr benutzte Cover.')}><span className="flex items-center gap-3"><span className="tnum">{d ? bytes(d.covers) : '…'}</span><button type="button" className="btn btn-small press" onClick={() => clear('covers')}>{t('Aufräumen')}</button></span></Setting>
        <Setting title={t('Datenbank')} text={d?.dataDir}><span className="tnum">{d ? bytes(d.database) : '…'}</span></Setting>
      </div>
      <div className="sheet">
        <Setting title={t('Sicherung speichern')} text={t('Playlists, Lieblingssongs, Verlauf, Songtexte, Übergänge und Einstellungen in einer Datei. Musik, Passwörter und Zugänge sind nicht enthalten.')}><button type="button" className="btn btn-small press" onClick={() => void backup()}>{t('Speichern')}</button></Setting>
        <Setting title={t('Sicherung einlesen')} text={t('Ergänzt deine Bibliothek und übernimmt die Einstellungen. Auf einem neuen Rechner finden sich Titel wieder, sobald ihr Ordner eingebunden ist.')}><button type="button" className="btn btn-small press" disabled={busy} onClick={() => void restore()}>{busy ? t('Einen Moment') : t('Datei wählen')}</button></Setting>
      </div>
      <button type="button" className="btn press" onClick={() => void pickFolder()}>{t('Musikordner einbinden')}</button>
    </>
  )
}

function Connections() {
  const s = useSettings()
  const demo = useLibrary((x) => x.tracks.some((y) => y.source === 'demo'))
  const state = useApp((x) => x.discord)
  const { go } = useUi.getState()
  const discord = async (on: boolean) => {
    try {
      await api.configureDiscord(on ? s.discordId : null)
      s.set({ discord: on })
    } catch (e) {
      fail(e)
    }
  }
  return (
    <>
      <div className="sheet">
        <Setting title={t('Demostücke')} text={t('Vierzehn auf diesem Gerät erzeugte Stücke mit eigenen Texten und Covern.')}><Switch label={t('Demostücke')} checked={demo} onChange={(v) => void api.demo(v).catch(fail)} /></Setting>
        <Setting title="Spotify" text={t('Anmelden und die eigene Spotify-Bibliothek in Remixtify hören. Premium nötig.')}><button type="button" className="btn btn-small press" onClick={() => go('spotify')}>{t('Öffnen')}</button></Setting>
      </div>
      <div className="sheet">
        <Setting title={t('Discord-Status')} text={state.error ?? (state.connected ? t('Verbunden. Zeigt Titel, Interpret und Restzeit, solange Musik läuft.') : t('Zeigt den laufenden Titel in deinem Discord-Profil. Standardmäßig aus.'))}><Switch label={t('Discord-Status')} checked={s.discord} onChange={(v) => void discord(v)} /></Setting>
        <Setting title={t('Discord-Anwendungs-ID')} text={t('Aus dem Discord Developer Portal. Der Name dieser Anwendung erscheint im Status.')}><input className="field !w-[230px]" aria-label={t('Discord-Anwendungs-ID')} value={s.discordId} inputMode="numeric" placeholder={t('17 bis 20 Ziffern')} onChange={(e) => {
          const discordId = e.target.value.trim()
          s.set({ discordId })
          if (s.discord && /^\d{17,20}$/.test(discordId)) void api.configureDiscord(discordId).catch(fail)
        }} /></Setting>
      </div>
      <Phone />
      <ListenBrainz />
    </>
  )
}

export const SHORTCUTS: [string, string][] = [
  ['Leertaste', 'Wiedergabe und Pause'], ['Strg K', 'Schnellsuche'], ['Strg F', 'Suchfeld'], ['← →', '5 Sekunden zurück oder vor, im großen Player'], ['Strg ← →', 'Vorheriger oder nächster Titel'], ['Strg ↑ ↓', 'Lautstärke'], ['M', 'Stummschalten'],
  ['L', 'Songtext'], ['Q', 'Warteschlange'], ['F', 'Kinomodus'], ['F11', 'Vollbild'], ['S', 'Zufallswiedergabe'], ['R', 'Wiederholung'], ['H', 'Herz für den laufenden Titel'], ['Alt ← →', 'Seitenverlauf'], ['Alt ↑ ↓', 'Zeile in Playlist oder Warteschlange verschieben'], ['Umschalt F10', 'Kontextmenü'], ['Esc', 'Oberste Ebene schließen'],
]

const Keys = () => <><GlobalKeys /><div className="sheet"><h3 className="h2 pt-3">{t('In der App')}</h3>{SHORTCUTS.map(([k, v]) => <Setting key={k} title={t(v)}><span className="kbd !text-[0.75rem]">{t(k)}</span></Setting>)}</div></>

function Updates() {
  const u = useApp((s) => s.update)
  const { autoUpdate, set } = useSettings()
  const busy = u.phase === 'checking' || u.phase === 'downloading'
  const text = {
    idle: t('Noch nicht geprüft.'),
    checking: t('Sucht nach Updates.'),
    current: t('Du hast die neueste Version.'),
    downloading: u.phase === 'downloading' ? t('Lädt Version {x}, {n} %.', { x: u.version, n: u.percent ?? 0 }) : '',
    ready: u.phase === 'ready' ? t('Version {x} ist bereit', { x: u.version }) : '',
    failed: u.phase === 'failed' ? t(u.message) : '',
  }[u.phase]
  return (
    <>
      <Setting title={t('Updates')} text={text}>
        {u.phase === 'ready' ? (
          <button type="button" className="btn btn-small btn-primary press" onClick={() => useDialog.getState().open({ kind: 'update', version: u.version })}>{t('Installieren')}</button>
        ) : (
          <button type="button" className="btn btn-small press" disabled={busy} onClick={() => void api.checkUpdate().catch(fail)}>{t('Jetzt suchen')}</button>
        )}
      </Setting>
      <Setting title={t('Automatisch suchen und laden')} text={t('Fragt beim Start und alle sechs Stunden bei GitHub nach. Installiert wird erst, wenn du es bestätigst.')}><Switch label={t('Automatisch suchen und laden')} checked={autoUpdate} onChange={(v) => set({ autoUpdate: v })} /></Setting>
    </>
  )
}

function About() {
  const { version, providers } = useApp()
  const names: Record<string, string> = { local: 'Lokale Musik', demo: 'Demo Provider', spotify: 'Spotify' }
  const caps = [['localPlayback', 'Eigene Wiedergabe'], ['audioEffects', 'Equalizer und Effekte'], ['mixing', 'Übergänge'], ['lyrics', 'Songtexte'], ['syncedVisuals', 'Bilder im Takt'], ['statistics', 'Verlauf und Rückblick']] as const
  return (
    <>
      <div className="sheet"><Setting title="Remixtify" text={t('Player für lokale Musik und Spotify. Keine Telemetrie.')}><span className="tnum">{version}</span></Setting><Updates /></div>
      <div className="sheet overflow-x-auto !py-4">
        <h3 className="h2 mb-2">{t('Musikquellen und ihre Funktionen')}</h3>
        <table className="w-full text-left"><thead><tr className="text-[0.75rem] text-faint"><th className="py-2 font-semibold">{t('Funktion')}</th>{providers.map((p) => <th key={p.id} className="px-2 font-semibold">{t(names[p.id] ?? p.id)}</th>)}</tr></thead>
          <tbody>{caps.map(([k, label]) => <tr key={k} className="border-t border-white/10"><td className="py-2.5">{t(label)}</td>{providers.map((p) => <td key={p.id} className={p.capabilities[k] ? 'px-2 font-semibold text-action' : 'px-2 text-faint'}>{p.capabilities[k] ? t('Ja') : t('Nein')}</td>)}</tr>)}</tbody></table>
        <p className="sub mt-3">{t('Spotify spielt über den offiziellen Player von Spotify. Remixtify kann dessen Ton nicht verändern, deshalb gelten Equalizer und Übergänge nur für lokale Musik.')}</p>
      </div>
      <p className="sub px-1">{t('Remixtify ist unabhängig und steht in keiner Verbindung zu Spotify oder OverGlow.')}</p>
    </>
  )
}

const BODIES: Record<string, () => ReactNode> = { allgemein: General, wiedergabe: Playback, klang: Equalizer, texte: Texts, darstellung: Appearance, leistung: Performance, speicher: Storage, verbindungen: Connections, tastatur: Keys, info: About }
