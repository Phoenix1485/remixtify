import { useEffect, useState } from 'react'
import { Dialog, Field } from '@/components/ui'
import { api } from '@/lib/api'
import { clockTime, count } from '@/lib/format'
import { t } from '@/lib/i18n'
import type { Playlist, Track } from '@/lib/types'
import { useDialog, type DialogState } from '@/state/actions'
import { useLibrary } from '@/state/library'
import { player } from '@/state/session'
import { toast } from '@/state/toast'
import { useUi } from '@/state/ui'
import { Buttons, Problem, useSubmit } from './form'
import { StuckForm } from './Stuck'
import { CloseForm, RemoteForm, SmartForm, TagForm } from './ListDialogs'

const TITLES = { playlist: 'Neue Playlist', feed: 'Podcast abonnieren', lyrics: 'Songtext', timer: 'Sleep-Timer', update: 'Update installieren', bookmark: 'Lesezeichen setzen', remote: 'Neue Playlist bei Spotify', smart: 'Intelligente Playlist', tags: 'Tags bearbeiten', close: 'Soll die Musik weiterlaufen?', stuck: 'Spotify bricht auf diesem PC ab' } as const

export function Dialogs() {
  const { state, open } = useDialog()
  // Der letzte Inhalt bleibt während der Schließbewegung stehen.
  const [shown, setShown] = useState<DialogState>(state)
  if (state && shown !== state) setShown(state)
  const close = () => open(null)
  if (!shown) return null
  const title = shown.kind === 'playlist' && shown.playlist ? t('Playlist bearbeiten') : t(TITLES[shown.kind])
  const text = {
    remote: t('Sie erscheint auch in Spotify und ist zuerst privat.'), smart: t('Der Inhalt folgt aus Regeln und bleibt von selbst aktuell.'),
    tags: shown.kind === 'tags' ? (shown.tracks.length === 1 ? undefined : t('{n}. Leere Felder mit „Verschieden“ bleiben, wie sie sind.', { n: count(shown.tracks.length, 'Titel', 'Titel') })) : undefined,
    close: t('Remixtify bleibt dann im Infobereich neben der Uhr. Ein Klick auf das Symbol öffnet das Fenster wieder.'),
    stuck: t('Mehrere Titel hintereinander ließen sich nicht abspielen. Damit Spotify nicht weiterspringt, ist die Wiedergabe angehalten.'),
    playlist: undefined, feed: t('Füge die Adresse des RSS-Feeds ein. Folgen werden erst beim Abspielen geladen.'), lyrics: undefined, timer: t('Die Musik blendet in den letzten zehn Sekunden aus.'), update: shown.kind === 'update' ? t('Version {x} ist geladen und geprüft. Remixtify schließt sich, installiert sie und öffnet sich wieder. Bibliothek und Einstellungen bleiben.', { x: shown.version }) : undefined, bookmark: shown.kind === 'bookmark' ? `${shown.track.title}, ${clockTime(shown.at)}` : undefined,
  }[shown.kind]
  return (
    <Dialog open={state !== null} onClose={close} title={title} text={text} wide={shown.kind === 'smart' || shown.kind === 'tags'}>
      {shown.kind === 'remote' && <RemoteForm tracks={shown.tracks} close={close} />}
      {shown.kind === 'smart' && <SmartForm key={shown.playlist?.id ?? 'new'} playlist={shown.playlist} close={close} />}
      {shown.kind === 'tags' && <TagForm key={shown.tracks.map((x) => x.id).join()} tracks={shown.tracks} close={close} />}
      {shown.kind === 'stuck' && <StuckForm close={close} />}
      {shown.kind === 'close' && <CloseForm close={close} />}
      {shown.kind === 'playlist' && <PlaylistForm key={shown.playlist?.id ?? 'new'} playlist={shown.playlist} tracks={shown.tracks} close={close} />}
      {shown.kind === 'feed' && <FeedForm close={close} />}
      {shown.kind === 'lyrics' && <LyricsForm key={shown.track.id} track={shown.track} close={close} />}
      {shown.kind === 'timer' && <TimerForm close={close} />}
      {shown.kind === 'update' && <UpdateForm close={close} />}
      {shown.kind === 'bookmark' && <BookmarkForm track={shown.track} at={shown.at} close={close} />}
    </Dialog>
  )
}

function PlaylistForm({ playlist, tracks, close }: { playlist: Playlist | null; tracks: number[]; close: () => void }) {
  const [name, setName] = useState(playlist?.name ?? '')
  const [description, setDescription] = useState(playlist?.description ?? '')
  const [folder, setFolder] = useState(playlist?.folder ?? '')
  const folders = [...new Set(useLibrary((s) => s.playlists).flatMap((p) => (p.folder ? [p.folder] : [])))]
  const { error, busy, submit } = useSubmit(async () => {
    if (playlist) await api.updatePlaylist({ id: playlist.id, name, description, folder: folder || null })
    else {
      const id = await api.createPlaylist(name, tracks, folder || null)
      if (description.trim()) await api.updatePlaylist({ id, name, description, folder: folder || null })
      if (tracks.length) toast({ text: t('„{x}“ angelegt', { x: name.trim() }), action: { label: t('Öffnen'), run: () => useUi.getState().go('playlist', String(id)) } })
      else useUi.getState().go('playlist', String(id))
    }
  }, close)
  return (
    <form onSubmit={(e) => void submit(e)}>
      <Field label={t('Name')}>{(id) => <input id={id} className="field" autoFocus value={name} maxLength={80} placeholder={t('Zum Beispiel: Heimweg')} onChange={(e) => setName(e.target.value)} />}</Field>
      <Field label={t('Beschreibung')}>{(id) => <textarea id={id} className="field" rows={2} value={description} maxLength={300} onChange={(e) => setDescription(e.target.value)} />}</Field>
      <Field label={t('Ordner')} hint={t('Freiwillig. Playlists mit gleichem Ordner lassen sich in der Bibliothek zusammen filtern.')}>{(id) => <><input id={id} className="field" list="folders" value={folder} maxLength={40} onChange={(e) => setFolder(e.target.value)} /><datalist id="folders">{folders.map((f) => <option key={f} value={f} />)}</datalist></>}</Field>
      <Problem text={error} />
      <Buttons close={close} busy={busy} disabled={!name.trim()} label={playlist ? t('Speichern') : t('Anlegen')} />
    </form>
  )
}

function FeedForm({ close }: { close: () => void }) {
  const [url, setUrl] = useState('')
  const { error, busy, submit } = useSubmit(async () => {
    const id = await api.subscribeFeed(url)
    useUi.getState().go('feed', String(id))
  }, close)
  return (
    <form onSubmit={(e) => void submit(e)}>
      <Field label={t('Feed-Adresse')}>{(id) => <input id={id} className="field" autoFocus type="url" value={url} placeholder="https://" onChange={(e) => setUrl(e.target.value)} />}</Field>
      <Problem text={error} />
      <Buttons close={close} busy={busy} disabled={!/^https?:\/\/.+/.test(url.trim())} label={t('Abonnieren')} />
    </form>
  )
}

function LyricsForm({ track, close }: { track: Track; close: () => void }) {
  const [text, setText] = useState<string | null>(null)
  useEffect(() => {
    let gone = false
    void (track.id < 0 ? Promise.resolve('') : api.lyricsSource(track.id)).then((s) => !gone && setText(s), () => !gone && setText(''))
    return () => {
      gone = true
    }
  }, [track.id])
  const { error, busy, submit } = useSubmit(async () => {
    const value = text?.trim() ? text : null
    if (track.id < 0) await api.setOwnLyrics(track.id, track.uri, value)
    else await api.setLyrics(track.id, { text: value })
  }, close)
  return (
    <form onSubmit={(e) => void submit(e)}>
      <Field label={track.title} hint={t('Zeitmarken im LRC-Format, zum Beispiel [00:12.50]. Wortzeiten stehen in spitzen Klammern. Ohne Marken bleibt der Text frei scrollbar.')}>{(id) => <textarea id={id} className="field !text-[0.8125rem]" rows={12} spellCheck={false} disabled={text === null} value={text ?? ''} placeholder={'[00:12.50]'} onChange={(e) => setText(e.target.value)} />}</Field>
      <Problem text={error} />
      <Buttons close={close} busy={busy} disabled={text === null} label={t('Speichern')} />
    </form>
  )
}

function TimerForm({ close }: { close: () => void }) {
  const [min, setMin] = useState('20')
  const n = Number(min)
  const ok = Number.isFinite(n) && n >= 1 && n <= 720
  const { busy, submit } = useSubmit(async () => {
    player.timer({ kind: 'until', endsAt: Date.now() + n * 60_000 })
    toast({ text: t('Stoppt in {n} Minuten', { n }) })
  }, close)
  return (
    <form onSubmit={(e) => void submit(e)}>
      <Field label={t('Minuten')} hint={t('1 bis 720')}>{(id) => <input id={id} className="field" autoFocus type="number" min={1} max={720} value={min} onChange={(e) => setMin(e.target.value)} />}</Field>
      <Buttons close={close} busy={busy} disabled={!ok} label={t('Timer starten')} />
    </form>
  )
}

function UpdateForm({ close }: { close: () => void }) {
  const { error, busy, submit } = useSubmit(() => api.installUpdate(), close)
  return (
    <form onSubmit={(e) => void submit(e)}>
      <Problem text={error && t(error)} />
      <Buttons close={close} busy={busy} label={t('Installieren')} />
    </form>
  )
}

function BookmarkForm({ track, at, close }: { track: Track; at: number; close: () => void }) {
  const [note, setNote] = useState('')
  const { error, busy, submit } = useSubmit(async () => {
    await api.addBookmark(track.id, Math.round(at), note)
    window.dispatchEvent(new Event('bookmarks-changed'))
  }, close)
  return (
    <form onSubmit={(e) => void submit(e)}>
      <Field label={t('Notiz')}>{(id) => <input id={id} className="field" autoFocus value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />}</Field>
      <Problem text={error} />
      <Buttons close={close} busy={busy} label={t('Setzen')} />
    </form>
  )
}
