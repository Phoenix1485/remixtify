import { ExternalLink, MonitorSpeaker, Search, Unplug } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { NextGlyph, PauseGlyph, PlayGlyph, PreviousGlyph } from '@/components/glyphs'
import { Field, IconButton, Slider } from '@/components/ui'
import { api, message } from '@/lib/api'
import { clockTime } from '@/lib/format'
import { t } from '@/lib/i18n'
import { ticker } from '@/lib/ticker'
import { useSettings } from '@/state/settings'
import { useSpotify } from '@/state/spotify'
import { toast } from '@/state/toast'
import { Empty, Section } from './bits'

interface Item { uri: string; name: string; artists?: { name: string }[]; duration_ms?: number; external_urls?: { spotify?: string } }
interface State { is_playing: boolean; progress_ms: number | null; item: Item | null; device?: { name: string; volume_percent: number | null; supports_volume?: boolean } }
interface Dev { id: string | null; name: string; type: string; is_active: boolean; is_restricted: boolean }
interface Found { tracks?: { items: Item[] }; albums?: { items: Item[] }; playlists?: { items: (Item | null)[] } }

/**
 * Fernsteuerung einer vorhandenen Spotify-Sitzung. Bewusst nüchtern: keine Lyrics, keine
 * synchronen Bilder, kein Mischen, keine Statistik. Das verlangt die Developer Policy.
 */
export default function SpotifyView() {
  const connected = useSpotify((s) => s.connected)
  const { spotifyId, set } = useSettings()
  const [busy, setBusy] = useState(false)
  const connect = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api.spotifyConnect(spotifyId)
      useSpotify.setState({ connected: true })
      toast({ text: t('Mit Spotify verbunden') })
    } catch (err) {
      toast({ text: message(err), tone: 'error' })
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="flex items-center justify-between gap-3 pt-3 pb-5">
        <h1 className="h1">{t('Spotify fernsteuern')}</h1>
        {connected && <button type="button" className="btn press" onClick={() => void api.spotifyDisconnect().then(() => useSpotify.setState({ connected: false }), (e) => toast({ text: message(e), tone: 'error' }))}><Unplug size={16} aria-hidden /> {t('Trennen')}</button>}
      </div>
      {connected ? <Remote /> : (
        <div className="grid gap-4 min-[1000px]:grid-cols-2">
          <form className="sheet !py-5" onSubmit={(e) => void connect(e)}>
            <h2 className="h2 mb-3">{t('Verbinden')}</h2>
            <Field label={t('Client-ID')} hint={t('Aus deiner eigenen App im Spotify-Entwicklerbereich. Trage dort als Redirect URI http://127.0.0.1:8000/callback ein. Der Port darf beim Anmelden abweichen.')}>{(id) => <input id={id} className="field" value={spotifyId} spellCheck={false} autoComplete="off" placeholder={t('32 Zeichen')} onChange={(e) => set({ spotifyId: e.target.value.trim() })} />}</Field>
            <div className="flex flex-wrap gap-2.5">
              <button type="submit" className="btn btn-primary press" disabled={busy || !spotifyId}>{busy ? t('Warte auf den Browser') : t('Im Browser anmelden')}</button>
              <button type="button" className="btn press" onClick={() => void api.openLink('https://developer.spotify.com/dashboard')}><ExternalLink size={15} aria-hidden /> {t('Entwicklerbereich öffnen')}</button>
            </div>
          </form>
          <section className="sheet !py-5">
            <h2 className="h2 mb-2">{t('Was die Verbindung kann')}</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-soft">
              <li>{t('Wiedergabe, Lautstärke und Gerät einer laufenden Spotify-Sitzung steuern. Premium ist nötig.')}</li>
              <li>{t('Im Katalog suchen und einen Treffer auf dem aktiven Gerät starten.')}</li>
            </ul>
            <h2 className="h2 mt-5 mb-2">{t('Was sie nicht darf')}</h2>
            <p className="text-soft">{t('Spotify untersagt externe Songtexte, Bilder im Takt, Mischen und Auswertungen. Equalizer, Übergänge, Kinomodi, Rückblick und Player-Designs gelten deshalb nur für eigene Musik.')}</p>
            <p className="mt-3 text-soft">{t('Das Refresh-Token liegt im Anmeldeinformationsspeicher deines Systems, nicht in der Datenbank.')}</p>
          </section>
        </div>
      )}
    </>
  )
}

function Remote() {
  const [state, setState] = useState<State | null>(null)
  const [devices, setDevices] = useState<Dev[]>([])
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [found, setFound] = useState<Found | null>(null)
  const refresh = useCallback(async () => {
    try {
      const [s, d] = await Promise.all([api.spotifyQuery<State | null>('state'), api.spotifyQuery<{ devices: Dev[] }>('devices')])
      setState(s)
      setDevices(d.devices)
      setError(null)
    } catch (e) {
      setError(message(e))
      if (message(e).includes('abgelaufen') || message(e).includes('nicht verbunden')) useSpotify.setState({ connected: false })
    }
  }, [])
  useEffect(() => {
    void refresh()
    // Abfragen kosten Kontingent, deshalb nur alle fünf Sekunden und nie im Hintergrund.
    const id = setInterval(() => !ticker.paused && void refresh(), 5000)
    return () => clearInterval(id)
  }, [refresh])
  useEffect(() => {
    if (q.trim().length < 2) return setFound(null)
    let gone = false
    const id = setTimeout(() => void api.spotifyQuery<Found>('search', q.trim()).then((r) => !gone && setFound(r), (e) => !gone && setError(message(e))), 400)
    return () => {
      gone = true
      clearTimeout(id)
    }
  }, [q])
  const run = async (action: string, arg?: Record<string, unknown>) => {
    try {
      await api.spotifyControl(action, arg)
      setTimeout(() => void refresh(), 350)
    } catch (e) {
      toast({ text: message(e), tone: 'error' })
    }
  }
  const vol = state?.device?.volume_percent
  const rows: { label: string; items: Item[]; context: boolean }[] = found ? [
    { label: t('Titel'), items: found.tracks?.items ?? [], context: false },
    { label: t('Alben'), items: found.albums?.items ?? [], context: true },
    { label: t('Playlists'), items: (found.playlists?.items ?? []).filter((x): x is Item => x !== null), context: true },
  ] : []
  return (
    <>
      {error && <div className="mb-4"><Empty title={t('Spotify antwortet nicht wie erwartet')} text={error}><button type="button" className="btn press" onClick={() => void refresh()}>{t('Erneut laden')}</button></Empty></div>}
      <section className="sheet flex flex-wrap items-center gap-4 !py-4">
        <div className="min-w-[200px] flex-1">
          {state?.item ? (<><p className="font-semibold">{state.item.name}</p><p className="sub">{state.item.artists?.map((a) => a.name).join(', ')}{state.progress_ms !== null && ` · ${clockTime(state.progress_ms)}`}</p></>) : <p className="text-soft">{t('Keine aktive Spotify-Sitzung. Starte Spotify auf einem Gerät und wähle es unten.')}</p>}
        </div>
        <span className="flex items-center gap-1">
          <IconButton label={t('Zurück')} onClick={() => void run('previous')}><PreviousGlyph /></IconButton>
          <IconButton label={state?.is_playing ? t('Pause') : t('Wiedergabe')} onClick={() => void run(state?.is_playing ? 'pause' : 'play')}>{state?.is_playing ? <PauseGlyph size={22} /> : <PlayGlyph size={22} />}</IconButton>
          <IconButton label={t('Weiter')} onClick={() => void run('next')}><NextGlyph /></IconButton>
        </span>
        {typeof vol === 'number' && state?.device?.supports_volume !== false && <span className="w-36"><Slider label={t('Lautstärke auf {x}', { x: state!.device!.name })} value={vol} min={0} max={100} onChange={(v) => setState({ ...state!, device: { ...state!.device!, volume_percent: v } })} onCommit={(v) => void run('volume', { percent: Math.round(v) })} /></span>}
        {state?.item?.external_urls?.spotify && <button type="button" className="btn btn-small press" onClick={() => void api.openLink(state.item!.external_urls!.spotify!)}>{t('In Spotify öffnen')}</button>}
      </section>
      <Section title={t('Geräte')}>
        {devices.map((d) => <button key={d.id ?? d.name} type="button" className="menu-item !min-h-[48px]" disabled={d.is_restricted || !d.id} onClick={() => void run('transfer', { device: d.id })}><MonitorSpeaker size={18} aria-hidden style={{ color: d.is_active ? 'var(--action)' : undefined }} /><span className="flex-1 font-semibold">{d.name}</span><span className="sub">{d.is_active ? t('Aktiv') : d.type}</span></button>)}
        {!devices.length && <p className="text-soft">{t('Kein Gerät gefunden.')}</p>}
      </Section>
      <Section title={t('Im Spotify-Katalog suchen')}>
        <label className="searchbar max-w-[480px]"><Search size={16} aria-hidden /><span className="sr">{t('Im Spotify-Katalog suchen')}</span><input value={q} placeholder={t('Titel, Album oder Playlist')} onChange={(e) => setQ(e.target.value)} /></label>
        {rows.map((g) => g.items.length > 0 && (
          <div key={g.label} className="mt-4"><p className="menu-label">{g.label}</p>{g.items.map((x) => <button key={x.uri} type="button" className="menu-item !min-h-[44px]" onClick={() => void run('play', g.context ? { context: x.uri } : { uri: x.uri })}><span className="clip flex-1 font-semibold">{x.name}</span><span className="sub clip">{x.artists?.map((a) => a.name).join(', ')}</span></button>)}</div>
        ))}
      </Section>
    </>
  )
}
