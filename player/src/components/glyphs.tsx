/** Eigene, gefüllte Transportzeichen. Sie sind breiter als die Linienicons und tragen die Hauptaktion. */
interface P { size?: number }
const svg = (size: number, d: string) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d={d} />
  </svg>
)
const TRI = 'a1.4 1.4 0 0 1 0 2.36l-7.2 4.7A1.4 1.4 0 0 1'
export const PlayGlyph = ({ size = 20 }: P) => svg(size, 'M8 5.6c0-1.2 1.33-1.94 2.36-1.3l9.1 5.9a2.14 2.14 0 0 1 0 3.6l-9.1 5.9C9.33 20.34 8 19.6 8 18.4z')
export const PauseGlyph = ({ size = 20 }: P) => svg(size, 'M8.2 4.5A1.7 1.7 0 0 1 9.9 6.2v11.6a1.7 1.7 0 0 1-3.4 0V6.2a1.7 1.7 0 0 1 1.7-1.7zm7.6 0a1.7 1.7 0 0 1 1.7 1.7v11.6a1.7 1.7 0 0 1-3.4 0V6.2a1.7 1.7 0 0 1 1.7-1.7z')
export const NextGlyph = ({ size = 22 }: P) => svg(size, `M12.4 10.82${TRI} 3 16.7V7.3a1.4 1.4 0 0 1 2.2-1.18zm9.6 0${TRI} 12.6 16.7V7.3a1.4 1.4 0 0 1 2.2-1.18z`)
export const PreviousGlyph = ({ size = 22 }: P) => (
  <span style={{ display: 'inline-flex', transform: 'scaleX(-1)' }}><NextGlyph size={size} /></span>
)
export const HeartGlyph = ({ size = 18, filled }: P & { filled: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.9} strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20.3C7 16.6 3 13.2 3 8.9 3 6.1 5.1 4 7.7 4 9.4 4 11 4.9 12 6.4 13 4.9 14.6 4 16.3 4 18.9 4 21 6.1 21 8.9c0 4.3-4 7.7-9 11.4z" />
  </svg>
)

const RING = Array.from({ length: 90 }, (_, i) => {
  const a = (i / 90) * Math.PI * 2
  const r = 8 + 0.75 * Math.sin(3 * a + 0.7) + 0.4 * Math.sin(5 * a - 1.1)
  return `${i ? 'L' : 'M'}${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`
}).join('') + 'Z'

/** Das App-Zeichen: ein unregelmäßiger Lichtring. */
export const Mark = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="mark" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#8aefff" /><stop offset=".5" stopColor="#b9b4ff" /><stop offset="1" stopColor="#ff9ec4" />
      </linearGradient>
    </defs>
    <path d={RING} stroke="url(#mark)" strokeWidth="2.6" strokeLinejoin="round" />
  </svg>
)
