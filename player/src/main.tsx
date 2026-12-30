import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { api } from '@/lib/api'
import { clock } from '@/lib/clock'
import { flight } from '@/lib/flight'
import { ticker } from '@/lib/ticker'
import { boot } from '@/state/boot'
import { useLibrary } from '@/state/library'
import { useSession, player } from '@/state/session'
import { levels } from '@/lib/levels'
import { start, unload, useSpotify } from '@/state/spotify'
import { useSettings } from '@/state/settings'
import { useUi } from '@/state/ui'
import '@/styles/index.css'

const mini = new URLSearchParams(location.search).get('window') === 'mini'

async function show() {
  const [{ default: View }] = await Promise.all([mini ? import('./Mini') : import('./App'), boot(mini)])
  createRoot(document.getElementById('root')!).render(<StrictMode><View /></StrictMode>)
  if (!mini) requestAnimationFrame(() => requestAnimationFrame(() => void api.ready()))
}

// Zugriff für die End-to-End-Tests, die die echte App über das DevTools-Protokoll steuern.
Object.assign(window, { __remixtify: { flight, ticker, clock, player, useUi, useSettings, useSession, useLibrary, useSpotify, sdk: { start, unload }, levels, api, share: () => import('@/lib/share') } })

void show()
