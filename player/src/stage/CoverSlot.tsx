import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { coverUrl } from '@/lib/api'
import { flight, type Slot } from '@/lib/flight'
import type { Track } from '@/lib/types'
import { Cover } from '@/components/Cover'
import { useCurrentTrack } from '@/state/session'

/** Platz, an dem das Cover landen kann. Nur der aktive Platz ist sichtbar. */
export function CoverSlot({ name, className, style, children, angle }: { name: Slot; className?: string; style?: CSSProperties; children: ReactNode; angle?: () => number }) {
  const turn = useRef(angle)
  turn.current = angle
  const ref = useCallback((el: HTMLDivElement | null) => flight.register(name, el, el && turn.current ? () => turn.current!() : undefined), [name])
  return <div ref={ref} data-slot={name} className={`overflow-hidden ${className ?? ''}`} style={{ visibility: 'hidden', ...style }}>{children}</div>
}

/** Cover, das beim Titelwechsel überblendet: alt auf 97 %, neu von 103 %. */
export function CoverImage({ track, size, className }: { track: Track; size: number; className?: string }) {
  const [previous, setPrevious] = useState<Track | null>(null)
  const last = useRef(track)
  useLayoutEffect(() => {
    if (last.current.id !== track.id) {
      if (last.current.cover !== track.cover) setPrevious(last.current)
      last.current = track
    }
  }, [track])
  return (
    <span className={`relative block h-full w-full overflow-hidden ${className ?? ''}`} style={{ borderRadius: 'inherit' }}>
      {previous && previous.id !== track.id && <Cover key={`out${previous.id}`} id={previous.cover} name={previous.album || previous.title} size={size} eager className="cover-out !absolute inset-0 !h-full !w-full !rounded-none" />}
      <span key={track.cover ?? track.id} className={previous ? 'cover-in absolute inset-0' : 'absolute inset-0'} onAnimationEnd={() => setPrevious(null)}>
        <Cover id={track.cover} name={track.album || track.title} size={size} eager className="!h-full !w-full !rounded-none" />
      </span>
    </span>
  )
}

/** Die eine Coverkopie für alle Übergänge. */
export function Flyer() {
  const track = useCurrentTrack()
  return (
    <div ref={(el) => flight.setFlyer(el)} className="flyer" aria-hidden style={{ visibility: 'hidden' }}>
      {track && <CoverImage track={track} size={768} />}
    </div>
  )
}

/** Lädt die große Fassung vorab, damit der erste Flug nicht auf das Bild wartet. */
export function preloadCover(track: Track | undefined) {
  const url = coverUrl(track?.cover, 768)
  if (url) new Image().src = url
}
