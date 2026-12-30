import { useCallback, useRef, useState, type PointerEvent } from 'react'
import { clamp } from '@/lib/motion'

interface Options { height: number; count: number; onMove: (from: number, to: number) => void; scroller?: () => HTMLElement | null }

/**
 * Umsortieren per Zeiger. Die gezogene Zeile folgt ohne Verzögerung, `mark` ist die Einfügeposition
 * zwischen den Zeilen von 0 bis `count`.
 */
export function useReorder({ height, count, onMove, scroller }: Options) {
  const [state, setState] = useState<{ from: number; mark: number } | null>(null)
  const drag = useRef<{ from: number; y: number; scroll: number; row: HTMLElement; mark: number } | null>(null)

  const finish = useCallback(
    (commit: boolean) => {
      const d = drag.current
      if (!d) return
      drag.current = null
      d.row.style.transform = ''
      setState(null)
      const to = d.mark > d.from ? d.mark - 1 : d.mark
      if (commit && to !== d.from) onMove(d.from, to)
    },
    [onMove],
  )

  const grip = (index: number) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      const row = e.currentTarget.closest<HTMLElement>('[data-row]')
      if (e.button !== 0 || !row) return
      e.preventDefault()
      e.stopPropagation()
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = { from: index, y: e.clientY, scroll: scroller?.()?.scrollTop ?? 0, row, mark: index }
      setState({ from: index, mark: index })
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const d = drag.current
      if (!d) return
      const box = scroller?.()
      if (box) {
        const r = box.getBoundingClientRect()
        if (e.clientY < r.top + 40) box.scrollTop -= 12
        else if (e.clientY > r.bottom - 40) box.scrollTop += 12
      }
      const dy = e.clientY - d.y + ((box?.scrollTop ?? 0) - d.scroll)
      d.row.style.transform = `translateY(${dy}px)`
      const center = d.from * height + height / 2 + dy
      const mark = clamp(Math.round(center / height), 0, count)
      if (mark !== d.mark) {
        d.mark = mark
        setState({ from: d.from, mark })
      }
    },
    onPointerUp: () => finish(true),
    onPointerCancel: () => finish(false),
  })

  return { grip, from: state?.from ?? null, mark: state && state.mark !== state.from && state.mark !== state.from + 1 ? state.mark : null }
}
