import { useEffect, useMemo, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { Collage, Cover } from '@/components/Cover'
import { Field, Switch } from '@/components/ui'
import { api, message } from '@/lib/api'
import { longDuration } from '@/lib/format'
import { t } from '@/lib/i18n'
import { playPlaylist } from '@/state/actions'
import { playlistTracks, useLibrary } from '@/state/library'
import { since, usePlays, useTops } from '@/state/plays'
import { Avatar } from '@/shell/Topbar'
import { picture, useSpotify } from '@/state/spotify'
import { useSettings } from '@/state/settings'
import { toast } from '@/state/toast'
import { useUi } from '@/state/ui'
import { Card, More, Section } from './bits'

export default function Profile() {
  const { name, statistics, set } = useSettings()
  const { playlists, byId, liked, albums, artists } = useLibrary()
  const sp = useSpotify()
  const photo = picture(sp.me?.images)
  const [from] = useState(() => since(30))
  const { list: plays, reload } = usePlays(from)
  const tops = useTops(plays)
  const [draft, setDraft] = useState(name)
  const listened = useMemo(() => (plays ?? []).reduce((n, x) => n + x.play.ms, 0), [plays])
  return (
    <>
      <header className="profile">
        {photo && <span className="profile-ground" style={{ backgroundImage: `url("${photo}")` }} aria-hidden />}
        <Avatar size={136} />
        <div className="min-w-0 flex-1">
          <p className="mb-1.5 text-[0.8125rem] font-semibold text-soft">{sp.connected ? t('Mit Spotify angemeldet') : t('Lokales Profil')}</p>
          <h1 className="clip text-[clamp(2rem,4vw,3.25rem)] leading-tight font-bold tracking-[-0.035em]">{sp.me?.display_name || name || t('Ohne Namen')}</h1>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {sp.connected ? (
              <>
                {sp.me && <button type="button" className="btn btn-small press" onClick={() => void api.openLink(`https://open.spotify.com/user/${encodeURIComponent(sp.me!.id)}`)}><ExternalLink size={14} aria-hidden /> {t('In Spotify öffnen')}</button>}
                <button type="button" className="btn btn-small press" onClick={() => useUi.getState().go('spotify')}>{t('Zur Spotify-Bibliothek')}</button>
              </>
            ) : <button type="button" className="btn btn-small btn-primary press" onClick={() => useUi.getState().go('spotify')}>{t('Mit Spotify anmelden')}</button>}
          </div>
        </div>
      </header>
      <dl className="stats">
        {([[t('Gehört in 30 Tagen'), listened ? longDuration(listened) : '0 Min.'], [t('Playlists'), String(playlists.length + sp.playlists.length)], [t('Lieblingssongs'), String(liked.length + sp.likedTotal)], [t('Alben'), String(albums.size + sp.albums.length)], [t('Interpreten'), String(artists.size + sp.artists.length)]] as const).map(([label, value]) => <div key={label}><dd className="tnum">{value}</dd><dt>{label}</dt></div>)}
      </dl>
      {sp.connected && tops.artists.length > 0 && <Section title={t('Meistgehörte Interpreten')}><div className="shelf">{tops.artists.slice(0, 10).map((x) => <Card key={x.key} title={x.title} sub={t('Interpret')} art={<Cover id={x.cover} name={x.title} size={384} round />} onOpen={() => (x.artistId ? useUi.getState().go('spotify', `artist:${x.artistId}`) : useUi.getState().go('artist', x.key))} />)}</div></Section>}
      <div className="mt-7 grid gap-4 min-[1000px]:grid-cols-2">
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
          <div className="setting"><span><span className="block font-semibold">{t('Verlauf löschen')}</span><span className="sub">{t('Entfernt alle gespeicherten Wiedergaben endgültig.')}</span></span><ConfirmButton label={t('Löschen')} confirm={t('Wirklich löschen')} onConfirm={() => void api.clearPlays().then(() => { reload(); toast({ text: t('Verlauf gelöscht') }) }, (e) => toast({ text: message(e), tone: 'error' }))} /></div>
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
