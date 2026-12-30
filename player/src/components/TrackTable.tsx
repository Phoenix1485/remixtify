import { useVirtualizer } from '@tanstack/react-virtual'
import { Clock3, GripVertical, MoreHorizontal } from 'lucide-react'
import { memo, useCallback, useContext, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { clockTime, date } from '@/lib/format'
import { t } from '@/lib/i18n'
import type { Track } from '@/lib/types'
import { trackMenu } from '@/state/actions'
import { albumId, primaryArtist } from '@/state/library'
import { openMenu, useMenu } from '@/state/menu'
import { player, useSession } from '@/state/session'
import { useUi } from '@/state/ui'
import { PageScroll } from '@/shell/page-scroll'
import { Cover } from './Cover'
import { PauseGlyph, PlayGlyph } from './glyphs'
import { Heart, Levels } from './Transport'
import type { MenuItems } from './ui'
import { useReorder } from './useReorder'

export interface Row { key: string | number; track: Track; added?: number }

interface Props {
  rows: Row[]
  onPlay: (index: number) => void
  numbered?: boolean
  showAlbum?: boolean
  showAdded?: boolean
  label: string
  onReorder?: (from: number, to: number) => void
  onRemove?: (rows: Row[]) => void
  menuExtra?: (rows: Row[]) => MenuItems
}

const HEIGHT = 56

function useWidth(el: HTMLElement | null) {
  const [w, setW] = useState(900)
  useEffect(() => {
    if (!el) return
    const o = new ResizeObserver(([e]) => setW(e!.contentRect.width))
    o.observe(el)
    return () => o.disconnect()
  }, [el])
  return w
}

export function TrackTable({ rows, onPlay, numbered, showAlbum = true, showAdded, label, onReorder, onRemove, menuExtra }: Props) {
  const scroller = useContext(PageScroll)
  const [host, setHost] = useState<HTMLDivElement | null>(null)
  const width = useWidth(host)
  const [selected, setSelected] = useState<ReadonlySet<string | number>>(new Set())
  const [cursor, setCursor] = useState(0)
  const anchor = useRef(0)
  const currentId = useSession((s) => s.trackId)
  const playing = useSession((s) => s.playing)
  const owner = useMenu((s) => s.owner)
  const [margin, setMargin] = useState(0)

  useEffect(() => {
    if (!host || !scroller) return
    const measure = () => setMargin(host.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop)
    measure()
    const o = new ResizeObserver(measure)
    o.observe(scroller.firstElementChild ?? scroller)
    return () => o.disconnect()
  }, [host, scroller])

  const v = useVirtualizer({ count: rows.length, getScrollElement: () => scroller, estimateSize: () => HEIGHT, overscan: 8, scrollMargin: margin, getItemKey: (i) => rows[i]!.key })
  const { grip, from, mark } = useReorder({ height: HEIGHT, count: rows.length, onMove: onReorder ?? (() => {}), scroller: () => scroller })

  const wideAlbum = showAlbum && width > 640
  const wideAdded = showAdded && width > 820
  const cols = [
    onReorder && width > 520 ? '18px' : null, width > 420 ? '28px' : null, 'minmax(0, 5fr)', wideAlbum ? 'minmax(0, 3fr)' : null, wideAdded ? '118px' : null, width > 420 ? '128px' : '88px',
  ].filter(Boolean).join(' ')

  const chosen = useMemo(() => rows.filter((r) => selected.has(r.key)), [rows, selected])
  const itemsFor = useCallback(
    (row: Row): MenuItems => {
      const target = selected.has(row.key) && chosen.length > 1 ? chosen : [row]
      const extra: MenuItems = [
        ...(menuExtra?.(target) ?? []),
        ...(onRemove ? [{ label: t('Aus dieser Playlist entfernen'), run: () => onRemove(target) }] : []),
      ]
      return trackMenu(target.map((r) => r.track), extra)
    },
    [selected, chosen, menuExtra, onRemove],
  )

  const select = (i: number, e: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }) => {
    const k = rows[i]!.key
    if (e.shiftKey) {
      const [a, b] = [Math.min(anchor.current, i), Math.max(anchor.current, i)]
      setSelected(new Set(rows.slice(a, b + 1).map((r) => r.key)))
    } else if (e.ctrlKey || e.metaKey) {
      const next = new Set(selected)
      if (!next.delete(k)) next.add(k)
      setSelected(next)
      anchor.current = i
    } else {
      setSelected(new Set([k]))
      anchor.current = i
    }
    setCursor(i)
  }

  const focusRow = (i: number) => {
    setCursor(i)
    v.scrollToIndex(i, { align: 'auto' })
    requestAnimationFrame(() => host?.querySelector<HTMLElement>(`[data-index="${i}"]`)?.focus({ preventScroll: true }))
  }

  const keys = (e: KeyboardEvent) => {
    const i = Math.min(cursor, rows.length - 1)
    if (!rows.length || (e.target as HTMLElement).closest('button')) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const to = Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))
      if (e.altKey && onReorder) {
        if (to !== i) onReorder(i, to)
      } else if (e.shiftKey) select(to, e)
      focusRow(to)
    } else if (e.key === 'Enter') onPlay(i)
    else if (e.key === 'Delete' && onRemove) onRemove(chosen.length ? chosen : [rows[i]!])
    else if (e.key === 'a' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      setSelected(new Set(rows.map((r) => r.key)))
    }
  }

  return (
    <div style={{ ['--cols' as string]: cols }}>
      {width > 520 && (
        <div className="table-head">
          {onReorder && <span />}
          <span className="text-center">#</span>
          <span>{t('Titel')}</span>
          {wideAlbum && <span>{t('Album')}</span>}
          {wideAdded && <span>{t('Hinzugefügt')}</span>}
          <span className="pr-10 text-right"><Clock3 size={15} aria-label={t('Dauer')} className="inline" /></span>
        </div>
      )}
      <div ref={setHost} role="listbox" aria-label={label} aria-multiselectable className="relative" style={{ height: v.getTotalSize() }} onKeyDown={keys}>
        {v.getVirtualItems().map((it) => {
          const row = rows[it.index]!
          return (
            <div key={it.key} data-row className="absolute inset-x-0 top-0" style={{ height: HEIGHT, top: it.start - margin, zIndex: from === it.index ? 5 : undefined }}>
              <TrackRow
                row={row}
                index={it.index}
                numbered={numbered}
                album={wideAlbum}
                added={wideAdded}
                narrow={width <= 420}
                current={row.track.id === currentId}
                playing={playing && row.track.id === currentId}
                selected={selected.has(row.key)}
                menuOpen={owner === row.key}
                tab={it.index === Math.min(cursor, rows.length - 1)}
                grip={onReorder && width > 520 ? grip(it.index) : undefined}
                onSelect={(e) => select(it.index, e)}
                onPlay={() => (row.track.id === currentId ? player.toggle() : onPlay(it.index))}
                onDouble={() => onPlay(it.index)}
                onMenu={(e) => openMenu(e, itemsFor(row), row.key)}
              />
            </div>
          )
        })}
        {mark !== null && <span className="drop-mark" style={{ top: mark * HEIGHT - 1 }} />}
      </div>
    </div>
  )
}

interface RowProps {
  row: Row
  index: number
  numbered?: boolean
  album?: boolean
  added?: boolean
  narrow: boolean
  current: boolean
  playing: boolean
  selected: boolean
  menuOpen: boolean
  tab: boolean
  grip?: ReturnType<ReturnType<typeof useReorder>['grip']>
  onSelect: (e: MouseEvent) => void
  onPlay: () => void
  onDouble: () => void
  onMenu: (e: MouseEvent) => void
}

const TrackRow = memo(
  function TrackRow({ row, index, numbered, album, added, narrow, current, playing, selected, menuOpen, tab, grip, onSelect, onPlay, onDouble, onMenu }: RowProps) {
    const { track } = row
    const go = useUi.getState().go
    const [hover, setHover] = useState(false)
    const lead = hover ? (
      <button type="button" className="grid h-8 w-8 place-items-center rounded-full" aria-label={playing ? t('Pause') : t('{x} spielen', { x: track.title })} onClick={(e) => { e.stopPropagation(); onPlay() }} disabled={track.missing}>
        {playing ? <PauseGlyph size={17} /> : <PlayGlyph size={17} />}
      </button>
    ) : current ? (
      <Levels playing={playing} />
    ) : (
      <span className="text-faint tnum">{numbered ? (track.trackNo ?? index + 1) : index + 1}</span>
    )
    return (
      <div
        className="track-row"
        role="option"
        aria-selected={selected}
        aria-label={`${track.title}, ${track.artist}`}
        tabIndex={tab ? 0 : -1}
        data-index={index}
        data-current={current}
        data-selected={selected}
        data-missing={track.missing}
        data-menu={menuOpen}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        onClick={onSelect}
        onDoubleClick={() => !track.missing && onDouble()}
        onContextMenu={onMenu}
      >
        {grip && (
          <span {...grip} className="row-tool -ml-1 grid h-10 cursor-grab touch-none place-items-center text-faint active:cursor-grabbing" title={t('Ziehen zum Sortieren, Alt+Pfeil per Tastatur')}>
            <GripVertical size={15} aria-hidden />
          </span>
        )}
        {!narrow && <span className="grid place-items-center">{lead}</span>}
        <span className="flex min-w-0 items-center gap-3" onClick={narrow ? (e) => { e.stopPropagation(); onPlay() } : undefined}>
          {!numbered && <Cover id={track.cover} name={track.album || track.title} className="h-10 w-10" />}
          <span className="min-w-0 flex-1">
            <span className="track-title clip block font-semibold">{track.title}</span>
            <span className="sub flex min-w-0 items-center gap-1.5">
              {track.missing && <span className="shrink-0 text-[color:var(--danger)]">{t('Datei fehlt')}</span>}
              <button type="button" className="clip hover:text-ink hover:underline" tabIndex={-1} onClick={(e) => { e.stopPropagation(); go('artist', primaryArtist(track.artist)) }}>{track.artist}</button>
            </span>
          </span>
        </span>
        {album && <button type="button" tabIndex={-1} className="clip text-left text-soft hover:text-ink hover:underline" onClick={(e) => { e.stopPropagation(); go('album', albumId(track)) }}>{track.album}</button>}
        {added && <span className="text-soft">{row.added ? date(row.added) : ''}</span>}
        <span className="row-actions">
          <Heart plain track={track} size={16} className={`row-tool ${track.likedAt ? '!opacity-100' : ''}`} />
          <span className="w-11 text-right text-soft tnum">{clockTime(track.durationMs)}</span>
          <button type="button" className="icon-btn row-tool" data-keep={menuOpen} aria-label={t('Mehr zu {x}', { x: track.title })} onClick={onMenu}><MoreHorizontal size={18} aria-hidden /></button>
        </span>
      </div>
    )
  },
  (a, b) =>
    a.row === b.row && a.index === b.index && a.current === b.current && a.playing === b.playing && a.selected === b.selected && a.menuOpen === b.menuOpen &&
    a.tab === b.tab && a.album === b.album && a.added === b.added && a.narrow === b.narrow && a.numbered === b.numbered && a.onMenu === b.onMenu,
)
