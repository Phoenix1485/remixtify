import { getCurrentWebview } from '@tauri-apps/api/webview'
import { api, message, on } from '@/lib/api'
import { count } from '@/lib/format'
import { t } from '@/lib/i18n'
import { ticker } from '@/lib/ticker'
import { useApp } from './app'
import { useLibrary } from './library'
import { followMain, serveMini } from './relay'
import { useScan } from './scan'
import { receiveQueue, useSession } from './session'
import { useSettings } from './settings'
import { loadLibrary, spotify, syncPlays, useSpotify, watchSession } from './spotify'
import { toast } from './toast'
import { useUi } from './ui'

/** Lädt den Startzustand und verbindet alle Ereignisse. Gilt für Hauptfenster und Mini-Player. */
export async function boot(mini: boolean): Promise<() => void> {
  let reload: ReturnType<typeof setTimeout> | undefined
  const offs = [
    on('playback', (p) => useSession.getState().receive(p)),
    on('queue', receiveQueue),
    on('audio', (audio) => useSession.setState({ audio })),
    on('track', (x) => useLibrary.getState().patch(x)),
    on('settings', (e) => e.from !== getCurrentWebview().label && useSettings.getState().receive(e.settings)),
    on('library', () => {
      clearTimeout(reload)
      reload = setTimeout(() => void useLibrary.getState().reload(), 60)
    }),
    on('update', (update) => useApp.setState({ update })),
    on('discord', (d) => useApp.setState({ discord: d })),
    on('download', (d) => useSession.setState({ download: d.finished ? null : { trackId: d.trackId, ratio: d.total ? d.done / d.total : null } })),
    on('window', (w) => {
      const hidden = !!(w.minimized || w.hidden)
      ticker.setHidden(hidden)
      const ui: Record<string, boolean> = {}
      if (w.maximized !== undefined) ui.maximized = w.maximized
      if (w.fullscreen !== undefined) ui.fullscreen = w.fullscreen
      useUi.setState(ui)
      if (w.focused !== undefined) ticker.setBackground(!w.focused)
      if (w.focused !== undefined) window.dispatchEvent(new CustomEvent('app-focus', { detail: w.focused }))
    }),
  ]
  if (mini) offs.push(followMain())
  if (!mini) {
    offs.push(
      serveMini(),
      on('scan', (s) => useScan.setState({ current: s.finished ? null : { path: s.path, done: s.done ?? 0, total: s.total ?? 0 } })),
      on('problem', (p) => {
        toast({ text: p.title ? `${p.title}: ${p.message}` : p.message, tone: 'error', action: p.trackId ? { label: t('Anzeigen'), run: () => useUi.getState().go('local', undefined, { view: 'missing' }) } : undefined })
      }),
      on('timer', () => {
        if (useSpotify.getState().now?.playing) spotify.toggle()
        toast({ text: t('Der Timer hat die Wiedergabe angehalten') })
      }),
      watchSession(),
      (() => {
        const id = setInterval(() => void syncPlays(), 600_000)
        return () => clearInterval(id)
      })(),
    )
    void getCurrentWebview().onDragDropEvent((e) => {
      const p = e.payload
      if (p.type === 'enter') window.dispatchEvent(new CustomEvent('files', { detail: p.paths.length }))
      else if (p.type === 'leave') window.dispatchEvent(new CustomEvent('files', { detail: 0 }))
      else if (p.type === 'drop') {
        window.dispatchEvent(new CustomEvent('files', { detail: 0 }))
        api.importPaths(p.paths).then(
          (r) => toast({ text: r.failed.length ? `${t('{n} neu aufgenommen.', { n: count(r.added, 'Titel', 'Titel') })} ${r.failed[0]}` : t('{n} neu aufgenommen.', { n: count(r.added, 'Titel', 'Titel') }), tone: r.added ? 'info' : 'error' }),
          (err) => toast({ text: message(err), tone: 'error' }),
        )
      }
    }).then((f) => offs.push(f))
  }
  try {
    const b = await api.boot()
    if (b.settings) useSettings.getState().receive(b.settings)
    useLibrary.getState().apply(b.library)
    useSession.getState().receive(b.playback)
    useSession.setState({ queue: b.queue, audio: b.audio })
    useSpotify.setState({ connected: b.spotify })
    useApp.setState({ ready: true, version: b.version, platform: b.platform, startupMs: b.startupMs, providers: b.providers, update: b.update })
    if (!b.settings) useSettings.setState({ name: b.userName.charAt(0).toUpperCase() + b.userName.slice(1) })
    if (!mini) {
      if (b.spotify) void Promise.all([loadLibrary(), syncPlays()])
      const s = useSettings.getState()
      const last = s.lastRoute as Parameters<ReturnType<typeof useUi.getState>['go']>[0]
      if (last !== 'home' && s.onboarded) useUi.setState({ history: [{ view: 'home', key: -1, state: {} }, { view: last, key: 0, state: {} }], index: 1 })
      if (s.discord && s.discordId) void api.configureDiscord(s.discordId).catch(() => {})
    }
  } catch (e) {
    useApp.setState({ error: message(e) })
  }
  return () => {
    clearTimeout(reload)
    offs.forEach((f) => f())
  }
}
