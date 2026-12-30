import { useVirtualizer } from '@tanstack/react-virtual'
import { useEffect, useState, type ReactNode } from 'react'

interface Props { count: number; height: number; scroller: HTMLElement | null; keyOf: (i: number) => string | number; render: (i: number) => ReactNode; className?: string }

/** Liste mit fester Zeilenhöhe. Nur sichtbare Zeilen stehen im DOM. */
export function VirtualRows({ count, height, scroller, keyOf, render, className }: Props) {
  const [host, setHost] = useState<HTMLDivElement | null>(null)
  const [margin, setMargin] = useState(0)
  useEffect(() => {
    if (!host || !scroller) return
    const measure = () => setMargin(host.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop)
    measure()
    const o = new ResizeObserver(measure)
    o.observe(scroller.firstElementChild ?? scroller)
    return () => o.disconnect()
  }, [host, scroller])
  const v = useVirtualizer({ count, getScrollElement: () => scroller, estimateSize: () => height, overscan: 6, scrollMargin: margin, getItemKey: keyOf })
  // Ändert sich die Zeilenhöhe, etwa beim Einklappen, sind alle gemerkten Positionen ungültig.
  useEffect(() => v.measure(), [height, v])
  return (
    <div ref={setHost} className={`relative ${className ?? ''}`} style={{ height: v.getTotalSize() }}>
      {v.getVirtualItems().map((it) => <div key={it.key} className="absolute inset-x-0" style={{ top: it.start - margin, height }}>{render(it.index)}</div>)}
    </div>
  )
}

/** Zahl der Spalten, die mit der Mindestbreite in den Bereich passen. */
export function useColumns(min: number, gap: number) {
  const [el, setEl] = useState<HTMLElement | null>(null)
  const [state, setState] = useState({ cols: 4, width: min })
  useEffect(() => {
    if (!el) return
    const o = new ResizeObserver(([e]) => {
      const w = e!.contentRect.width
      const cols = Math.max(2, Math.floor((w + gap) / (min + gap)))
      setState({ cols, width: (w - gap * (cols - 1)) / cols })
    })
    o.observe(el)
    return () => o.disconnect()
  }, [el, min, gap])
  return { ref: setEl, ...state }
}
