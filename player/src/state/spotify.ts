import { create } from 'zustand'

export const useSpotify = create<{ connected: boolean }>()(() => ({ connected: false }))
