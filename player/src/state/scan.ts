import { create } from 'zustand'

export const useScan = create<{ current: { path: string; done: number; total: number } | null }>()(() => ({ current: null }))
