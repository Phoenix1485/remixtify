import { create } from 'zustand'

export interface Toast { id: number; text: string; tone: 'info' | 'error'; action?: { label: string; run: () => void }; ttl: number }

interface Store { items: Toast[]; push: (t: Omit<Toast, 'id'>) => number; drop: (id: number) => void }

let next = 0
export const useToasts = create<Store>()((set, get) => ({
  items: [],
  push: (t) => {
    const id = ++next
    // Höchstens drei gleichzeitig, sonst verdecken sie Inhalt.
    set({ items: [...get().items.filter((x) => x.text !== t.text).slice(-2), { ...t, id }] })
    return id
  },
  drop: (id) => set({ items: get().items.filter((t) => t.id !== id) }),
}))

export const toast = (t: { text: string; tone?: Toast['tone']; action?: Toast['action']; ttl?: number }) =>
  useToasts.getState().push({ tone: 'info', ttl: t.action ? 7000 : 5000, ...t })
