import { create } from 'zustand'
import type { Boot, UpdatePhase } from '@/lib/types'

interface Store { ready: boolean; error: string | null; version: string; platform: string; startupMs: number; providers: Boot['providers']; discord: { connected: boolean; error: string | null }; update: UpdatePhase }

export const useApp = create<Store>()(() => ({ ready: false, error: null, version: '', platform: '', startupMs: 0, providers: [], discord: { connected: false, error: null }, update: { phase: 'idle' } }))
