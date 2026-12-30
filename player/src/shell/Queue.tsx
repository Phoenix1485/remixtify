import { GripVertical, X } from 'lucide-react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useCallback, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Cover } from '@/components/Cover'
import { Levels } from '@/components/Transport'
import { IconButton } from '@/components/ui'
import { useReorder } from '@/components/useReorder'
import { count } from '@/lib/format'
import { t } from '@/lib/i18n'
import type { Entry } from '@/lib/types'
import { trackMenu } from '@/state/actions'
import { useLibrary } from '@/state/library'
import { openMenu } from '@/state/menu'
import { player, trackById, useCurrentTrack, useSession } from '@/state/session'
import { toast } from '@/state/toast'
import { useUi } from '@/state/ui'

const ROW = 50
type Item = { type: 'head'; id: string; text: string; clear?: boolean } | { type: 'row'; entry: Entry; section: 'manual' | 'upcoming'; index: number }

const undoToast = (text: string) => toast({ text, action: { label: t('Rückgängig'), run: () => player.edit({ op: 'undo' }) } })

/** Rechnet eine flache Listenposition in Abschnitt und Index um. Überschriften zählen mit. */
export function targetOf(items: Item[], from: number, to: number): { manual: boolean; index: number } | null {
  const moved = items[from]
  if (moved?.type !== 'row') return null
  const rest = items.filter((_, i) => i !== from)
  const before = rest.slice(0, to)
  const split = rest.findIndex((x) => x.type === 'head' && x.id !== 'manual')
  const manual = split >= 0 ? to <= split : moved.section === 'manual'
  return { manual, index: before.filter((x) => x.type === 'row' && x.section === (manual ? 'manual' : 'upcoming')).length }
}

export function buildItems(manual: Entry[], upcoming: Entry[], next: string, after: string, similar = ''): Item[] {
  // Vorschläge stehen hinter der eigenen Auswahl. Wer sie umsortiert, mischt beides, dann gilt die erste Stelle.
  const cut = upcoming.findIndex((e) => e.auto)
  const [chosen, more] = cut < 0 ? [upcoming, []] : [upcoming.slice(0, cut), upcoming.slice(cut)]
  return [
    ...(manual.length ? [{ type: 'head', id: 'manual', text: next, clear: true } as const, ...manual.map((entry, index) => ({ type: 'row', entry, section: 'manual', index }) as const)] : []),
    ...(chosen.length ? [{ type: 'head', id: 'upcoming', text: after } as const, ...chosen.map((entry, index) => ({ type: 'row', entry, section: 'upcoming', index }) as const)] : []),
    ...(more.length ? [{ type: 'head', id: 'similar', text: similar } as const, ...more.map((entry, i) => ({ type: 'row', entry, section: 'upcoming', index: chosen.length + i }) as const)] : []),
  ]
}

export function QueuePanel({ float }: { float: boolean }) {
  const playing = useSession((s) => s.playing)
  const current = useSession((s) => s.queue.current)
  const track = useCurrentTrack()
  return (
    <aside className="queue" data-float={float} aria-label={t('Warteschlange')} style={{ animation: 'queue-in calc(280ms * var(--pace)) var(--ease-glide)' }}>
      <div className="flex h-14 shrink-0 items-center justify-between pr-3 pl-5">
        <h2 className="h2">{t('Warteschlange')}</h2>
        <IconButton label={t('Schließen')} keys="Q" onClick={() => useUi.getState().setPanel(null)}><X size={18} aria-hidden /></IconButton>
      </div>
      {track && current && (
        <div className="px-2 pb-2">
          <p className="menu-label">{t('Läuft')}</p>
          <div className="queue-row" onContextMenu={(e) => openMenu(e, trackMenu([track]))}>
            <Cover id={track.cover} name={track.title} className="h-10 w-10" />
            <span className="min-w-0"><span className="clip block font-semibold text-action">{track.title}</span><span className="sub clip block">{track.artist}</span></span>
            <span className="pr-2"><Levels playing={playing} /></span>
          </div>
        </div>
      )}
      <QueueList />
    </aside>
  )
}

/** Die nächsten Titel zum Umsortieren, Entfernen und Anspringen. */
export function QueueList() {
  const queue = useSession((s) => s.queue)
  const byId = useLibrary((s) => s.byId)
  const track = useCurrentTrack()
  const foreign = track?.source === 'spotify'
  const box = useRef<HTMLDivElement>(null)
  const [focus, setFocus] = useState<number | null>(null)
  const items = useMemo(
    () => buildItems(queue.manual, queue.upcoming, t('Als Nächstes'), queue.context ? t('Danach aus „{x}“', { x: queue.context.title }) : t('Danach'), t('Danach ähnliche Titel')),
    [queue],
  )
  const move = useCallback(
    (from: number, to: number) => {
      const row = items[from]
      const at = targetOf(items, from, to)
      if (row?.type === 'row' && at) player.edit({ op: 'move', id: row.entry.id, ...at })
    },
    [items],
  )
  const { grip, from, mark } = useReorder({ height: ROW, count: items.length, onMove: move, scroller: () => box.current })
  // Zeilen und Überschriften sind gleich hoch, dadurch bleibt die Rechnung beim Ziehen exakt.
  const v = useVirtualizer({ count: items.length, getScrollElement: () => box.current, estimateSize: () => ROW, overscan: 8, getItemKey: (i) => (items[i]!.type === 'head' ? (items[i] as { id: string }).id : (items[i] as { entry: Entry }).entry.id) })

  const remove = (e: Entry, title: string) => {
    player.edit({ op: 'remove', id: e.id })
    undoToast(t('„{x}“ aus der Warteschlange entfernt', { x: title }))
  }
  const keys = (e: KeyboardEvent, i: number, entry: Entry, title: string) => {
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault()
      const to = i + (e.key === 'ArrowUp' ? -1 : 1)
      if (to >= 0 && to < items.length) {
        move(i, to)
        setFocus(entry.id)
      }
    } else if (e.key === 'Enter') player.jump(entry.id)
    else if (e.key === 'Delete') remove(entry, title)
  }

  return (
    <div ref={box} className="relative min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        <div className="relative" style={{ height: v.getTotalSize() }} role="list">
          {v.getVirtualItems().map((it) => {
            const item = items[it.index]!
            const place = { position: 'absolute' as const, top: it.start, left: 0, right: 0, height: ROW, zIndex: from === it.index ? 5 : undefined }
            if (item.type === 'head') {
              return (
                <div key={it.key} style={place} className="flex items-end justify-between pb-1.5">
                  <span className="menu-label clip !p-0 !pl-2.5">{item.text}</span>
                  {item.clear && (
                    <button type="button" className="press rounded-lg px-2.5 py-1 text-[0.75rem] font-semibold text-soft hover:text-ink" onClick={() => { player.edit({ op: 'clear' }); undoToast(t('{n} aus der Warteschlange entfernt', { n: count(queue.manual.length, 'Titel', 'Titel') })) }}>{t('Leeren')}</button>
                  )}
                </div>
              )
            }
            const x = item.entry.trackId < 0 ? trackById(item.entry.trackId) : byId.get(item.entry.trackId)
            if (!x) return null
            return (
              <div
                key={it.key}
                data-row
                data-dragging={from === it.index}
                className="queue-row group"
                role="listitem"
                tabIndex={0}
                ref={(el) => {
                  if (el && focus === item.entry.id) {
                    el.focus()
                    setFocus(null)
                  }
                }}
                style={place}
                onKeyDown={(e) => keys(e, it.index, item.entry, x.title)}
                onDoubleClick={() => player.jump(item.entry.id)}
                onContextMenu={(e) => openMenu(e, foreign ? [{ label: t('Jetzt spielen'), run: () => player.jump(item.entry.id) }, { label: t('Aus Warteschlange entfernen'), run: () => remove(item.entry, x.title) }] : trackMenu([x], ['line', { label: t('Jetzt spielen'), run: () => player.jump(item.entry.id) }, { label: t('Aus Warteschlange entfernen'), run: () => remove(item.entry, x.title) }]))}
              >
                <Cover id={x.cover} name={x.title} className="h-10 w-10" />
                <span className="min-w-0"><span className="clip block font-semibold">{x.title}</span><span className="sub clip block">{x.artist}</span></span>
                <span className="flex items-center">
                  <button type="button" className="icon-btn !h-8 !w-8 opacity-0 group-hover:opacity-100 focus-visible:opacity-100" aria-label={t('„{x}“ entfernen', { x: x.title })} onClick={() => remove(item.entry, x.title)}><X size={15} aria-hidden /></button>
                  <span {...grip(it.index)} className="grid h-10 w-7 cursor-grab touch-none place-items-center text-faint active:cursor-grabbing" title={t('Ziehen zum Sortieren, Alt+Pfeil per Tastatur')}><GripVertical size={16} aria-hidden /></span>
                </span>
              </div>
            )
          })}
          {mark !== null && <span className="drop-mark" style={{ top: mark * ROW - 1 }} />}
        </div>
        {!items.length && <p className="sub px-3 py-4">{t('Danach ist Schluss. Rechtsklick auf einen Titel reiht ihn hier ein.')}</p>}
      </div>
  )
}
