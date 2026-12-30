import { createContext } from 'react'

/** Scrollbereich der aktuellen Seite, Bezugspunkt für virtualisierte Listen. */
export const PageScroll = createContext<HTMLElement | null>(null)
