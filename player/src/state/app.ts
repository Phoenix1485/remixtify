import { create } from 'zustand'
import type { Boot, Scrobble, UpdatePhase } from '@/lib/types'

interface Store { ready: boolean; error: string | null; version: string; platform: string; startupMs: number; providers: Boot['providers']; discord: { connected: boolean; error: string | null }; update: UpdatePhase; scrobble: Scrobble; /** Globale Tasten, die sich nicht belegen ließen. */ keyProblems: Record<string, string> }

export const useApp = create<Store>()(() => ({ ready: false, error: null, version: '', platform: '', startupMs: 0, providers: [], discord: { connected: false, error: null }, update: { phase: 'idle' }, scrobble: { user: null, pending: 0, error: null }, keyProblems: {} }))
