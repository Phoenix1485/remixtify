import { clamp } from '@/lib/motion'
import { useLibrary } from '@/state/library'
import { external, player, useSession } from '@/state/session'
import { closeTop, useUi } from '@/state/ui'
import { getCurrentWindow } from '@tauri-apps/api/window'

const typing = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) && (el as HTMLInputElement).type !== 'range'

export async function toggleFullscreen(on?: boolean) {
  const w = getCurrentWindow()
  const next = on ?? !(await w.isFullscreen())
  await w.setFullscreen(next)
  useUi.setState({ fullscreen: next })
}

export function handleKey(e: KeyboardEvent) {
  const ui = useUi.getState()
  const mod = e.ctrlKey || e.metaKey
  const k = e.key.toLowerCase()
  if (mod && k === 'k') {
    e.preventDefault()
    ui.setOverlay(ui.overlay === 'search' ? null : 'search')
    return
  }
  if (mod && k === 'f') {
    e.preventDefault()
    if (ui.stage !== 'none') ui.setStage('none')
    window.dispatchEvent(new Event('focus-search'))
    return
  }
  if (e.key === 'F11') {
    e.preventDefault()
    void toggleFullscreen()
    return
  }
  // Offene Dialoge und Menüs behandeln Escape selbst.
  const layer = document.querySelector('.dialog[data-state="open"], .menu[data-state="open"], .quick, .recap, .mix')
  if (e.key === 'Escape') {
    if (layer || e.defaultPrevented) return
    if (ui.fullscreen && ui.stage !== 'cinema') return void toggleFullscreen(false)
    if (closeTop()) e.preventDefault()
    return
  }
  if (typing(e.target)) return
  if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    e.preventDefault()
    if (e.key === 'ArrowLeft') ui.back()
    else ui.forward()
    return
  }
  if (mod) {
    const s = useSession.getState()
    const p = external.current ?? player
    const run = { arrowright: p.next, arrowleft: p.previous, arrowup: () => player.volume(clamp(s.volume + 0.05)), arrowdown: () => player.volume(clamp(s.volume - 0.05)) }[k]
    if (run) {
      e.preventDefault()
      run()
    }
    return
  }
  if (e.altKey || (layer && !document.querySelector('.mix'))) return
  // Spielt Spotify, gelten Tasten der Leiste. Text und Kino gehören zur lokalen Musik.
  const p = external.current ?? player
  const track = external.current ? null : useSession.getState().trackId
  if (e.key === ' ') {
    // Auf fokussierten Tasten löst die Leertaste die Taste aus, nicht die Wiedergabe.
    if ((e.target as HTMLElement).closest?.('button, [role="slider"], a')) return
    e.preventDefault()
    if (!e.repeat) p.toggle()
    return
  }
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && ui.stage !== 'none') {
    if ((e.target as HTMLElement).closest?.('[role="slider"], [role="radio"]')) return
    e.preventDefault()
    player.nudge(e.key === 'ArrowLeft' ? -5000 : 5000)
    return
  }
  if (e.repeat) return
  const act: Record<string, () => void> = {
    l: () => track && ui.setStage(ui.stage === 'lyrics' ? 'player' : 'lyrics'),
    q: () => ui.setPanel(ui.panel === 'queue' ? null : 'queue'),
    f: () => track && ui.setStage(ui.stage === 'cinema' ? ui.beforeCinema : 'cinema'),
    m: player.mute,
    s: p.shuffle,
    r: p.repeat,
    h: () => external.current ? void external.current.like() : track && void useLibrary.getState().toggleLike(track),
  }
  if (act[k]) {
    e.preventDefault()
    act[k]()
  }
}
