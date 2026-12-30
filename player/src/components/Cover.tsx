import { clsx } from 'clsx'
import { useState, type CSSProperties } from 'react'
import { coverUrl } from '@/lib/api'
import { PRESETS } from '@/lib/color'

const HUES = Object.values(PRESETS)

function tone(name: string) {
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) | 0
  return HUES[Math.abs(h) % HUES.length]!
}

export const initials = (name: string) =>
  name.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).slice(0, 2).map((w) => [...w][0]!.toUpperCase()).join('')

interface Props { id: string | null | undefined; name: string; size?: number; className?: string; style?: CSSProperties; round?: boolean; eager?: boolean }

/** Cover mit festen Maßen. Ohne Bild stehen Initialen auf einer ruhigen Fläche. */
export function Cover({ id, name, size = 96, className, style, round, eager }: Props) {
  const [broken, setBroken] = useState<string | null>(null)
  const url = coverUrl(id, size)
  const c = tone(name)
  return (
    <span className={clsx('cover', className)} style={{ ...(round ? { borderRadius: '50%' } : null), containerType: 'size', ...style }}>
      {url && broken !== url ? (
        <img src={url} alt="" width={size} height={size} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} onError={() => setBroken(url)} />
      ) : (
        <span className="cover-letters" aria-hidden style={{ background: `linear-gradient(150deg, ${c.light}, ${c.ground})`, fontSize: '34cqmin' }}>{initials(name)}</span>
      )}
    </span>
  )
}

export function Collage({ ids, name, size = 192, className }: { ids: (string | null)[]; name: string; size?: number; className?: string }) {
  const unique = [...new Set(ids.filter((i): i is string => !!i))]
  if (unique.length < 4) return <Cover id={unique[0]} name={name} size={size} className={className} />
  return (
    <span className={clsx('cover', className)}>
      <span className="collage">
        {unique.slice(0, 4).map((id) => <img key={id} src={coverUrl(id, size / 2)!} alt="" width={size / 2} height={size / 2} loading="lazy" draggable={false} />)}
      </span>
    </span>
  )
}

export function LikedCover({ size, className }: { size?: number; className?: string }) {
  return (
    <span className={clsx('cover', className)} style={{ background: 'linear-gradient(145deg,#8d6cff,#e2b3ff 70%,#ffd3e6)', width: size, height: size, containerType: 'size' }}>
      <span className="cover-letters">
        <svg viewBox="0 0 24 24" style={{ width: '40cqmin', height: '40cqmin' }} fill="#fff" aria-hidden="true">
          <path d="M12 20.3C7 16.6 3 13.2 3 8.9 3 6.1 5.1 4 7.7 4 9.4 4 11 4.9 12 6.4 13 4.9 14.6 4 16.3 4 18.9 4 21 6.1 21 8.9c0 4.3-4 7.7-9 11.4z" />
        </svg>
      </span>
    </span>
  )
}
