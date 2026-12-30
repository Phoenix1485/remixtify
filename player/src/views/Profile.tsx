import { useEffect, useMemo, useState } from 'react'
import { Collage, initials } from '@/components/Cover'
import { Field, Switch } from '@/components/ui'
import { api, message } from '@/lib/api'
import { count, longDuration } from '@/lib/format'
import { t } from '@/lib/i18n'
import type { Play } from '@/lib/types'
import { playPlaylist } from '@/state/actions'
import { playlistTracks, useLibrary } from '@/state/library'
import { useSettings } from '@/state/settings'
import { toast } from '@/state/toast'
import { useUi } from '@/state/ui'
import { Card, More, Section } from './bits'

export default function Profile() {
  const { name, statistics, set } = useSettings()
  const { playlists, byId, liked } = useLibrary()
  const [plays, setPlays] = useState<Play[]>([])
  const [draft, setDraft] = useState(name)
  useEffect(() => void api.plays(Date.now() - 30 * 86400000, Date.now() + 1000).then(setPlays, () => {}), [])
  const listened = useMemo(() => plays.reduce((n, p) => n + p.ms, 0), [plays])
  return (
    <>
      <header className="head">
        <span className="grid h-[148px] w-[148px] shrink-0 place-items-center rounded-full bg-[linear-gradient(145deg,var(--action),var(--second))] text-[3rem] font-bold text-[#17142b]">{name ? initials(name) : 'L'}</span>
        <div className="min-w-0"><p className="mb-2 text-[0.8125rem] font-semibold text-soft">{t('Lokales Profil')}</p><h1>{name || t('Ohne Namen')}</h1><p className="mt-3 text-soft">{count(playlists.length, 'Playlist', 'Playlists')}, {count(liked.length, 'Lieblingssong', 'Lieblingssongs')}{listened > 0 && `, ${t('{x} in den letzten 30 Tagen', { x: longDuration(listened) })}`}</p></div>
      </header>
      <div className="grid gap-4 min-[1000px]:grid-cols-2">
        <section className="sheet !py-5">
          <h2 className="h2 mb-3">{t('Bearbeiten')}</h2>
          <form onSubmit={(e) => { e.preventDefault(); set({ name: draft.trim() }); toast({ text: t('Name gespeichert') }) }}>
            <Field label={t('Anzeigename')} hint={t('Erscheint nur in der Begrüßung und im Rückblick auf diesem Gerät.')}>{(id) => <input id={id} className="field" value={draft} maxLength={40} placeholder={t('Dein Name')} onChange={(e) => setDraft(e.target.value)} />}</Field>
            <button type="submit" className="btn press" disabled={draft.trim() === name}>{t('Speichern')}</button>
          </form>
        </section>
        <section className="sheet !py-5">
          <h2 className="h2 mb-1">{t('Datenschutz')}</h2>
          <div className="setting"><span><span className="block font-semibold">{t('Hörverlauf führen')}</span><span className="sub">{t('Grundlage für Verlauf und Rückblick. Die Daten verlassen dieses Gerät nicht.')}</span></span><Switch label={t('Hörverlauf führen')} checked={statistics} onChange={(v) => { set({ statistics: v }); void api.setStatistics(v) }} /></div>
          <div className="setting"><span><span className="block font-semibold">{t('Verlauf löschen')}</span><span className="sub">{t('Entfernt alle gespeicherten Wiedergaben endgültig.')}</span></span><ConfirmButton label={t('Löschen')} confirm={t('Wirklich löschen')} onConfirm={() => void api.clearPlays().then(() => { setPlays([]); toast({ text: t('Verlauf gelöscht') }) }, (e) => toast({ text: message(e), tone: 'error' }))} /></div>
        </section>
      </div>
      {playlists.length > 0 && <Section title={t('Deine Playlists')} action={<More label={t('Zur Bibliothek')} onClick={() => useUi.getState().go('library')} />}><div className="grid-cards">{playlists.map((p) => <Card key={p.id} title={p.name} sub={t('Nur auf diesem Gerät')} art={<Collage ids={playlistTracks(p, byId).map((r) => r.track.cover)} name={p.name} size={384} />} onOpen={() => useUi.getState().go('playlist', String(p.id))} onPlay={() => playPlaylist(p)} />)}</div></Section>}
    </>
  )
}

/** Zweistufige Taste für nicht umkehrbare Aktionen. */
export function ConfirmButton({ label, confirm, onConfirm }: { label: string; confirm: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const id = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(id)
  }, [armed])
  return <button type="button" className="btn btn-small press" style={armed ? { background: '#8d2f3c' } : undefined} onBlur={() => setArmed(false)} onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}>{armed ? confirm : label}</button>
}
