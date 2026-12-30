import { create } from 'zustand'
import type { MouseEvent } from 'react'
import type { MenuItems } from '@/components/ui'

interface Store { open: boolean; x: number; y: number; items: MenuItems; owner: string | number | null; close: () => void }

export const useMenu = create<Store>()((set) => ({ open: false, x: 0, y: 0, items: [], owner: null, close: () => set({ open: false, owner: null }) }))

/** Öffnet das Kontextmenü am Zeiger, bei Umschalt+F10 am fokussierten Element. */
export function openMenu(e: MouseEvent, items: MenuItems, owner: string | number | null = null) {
  e.preventDefault()
  e.stopPropagation()
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const key = e.clientX === 0 && e.clientY === 0
  useMenu.setState({ open: true, x: key ? r.left + 48 : e.clientX, y: key ? r.top + r.height / 2 : e.clientY, items, owner })
}
