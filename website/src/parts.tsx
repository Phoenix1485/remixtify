import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react"
import { cover } from "./engine/cover"
import { director, type Part, type View } from "./engine/director"

export const vars = (v: Record<string, string | number>) => v as CSSProperties

/** Abschnitt mit fester Bühne: Die Bühne bleibt stehen, während `screens` Bildschirmhöhen vorbeiziehen. */
export function Pin({ id, screens, part, rest = 1, frame, className = "", children }: { id: string; screens: number; part: Part; rest?: number; frame?: (v: View) => void; className?: string; children: ReactNode }) {
  const el = useRef<HTMLElement>(null)
  const latest = useRef(frame)
  useLayoutEffect(() => {
    latest.current = frame
  })
  useEffect(() => director.add({ id, el: el.current!, part, rest, frame: (v) => latest.current?.(v) }), [id, part, rest])
  return (
    <section ref={el} id={id} className={`pin ${className}`} style={vars({ "--screens": screens })} aria-labelledby={`${id}-h`}>
      <div className="pin-stage">{children}</div>
    </section>
  )
}

/** Abschnitt im normalen Fluss. */
export function Flow({ id, part, className = "", children }: { id: string; part: Part; className?: string; children: ReactNode }) {
  const el = useRef<HTMLElement>(null)
  useEffect(() => director.add({ id, el: el.current!, part, rest: 1, flow: true }), [id, part])
  return <section ref={el} id={id} className={`flow ${className}`} aria-labelledby={`${id}-h`}>{children}</section>
}

/** Platz, an dem das eine Cover landen kann. */
export function Slot({ id, className = "" }: { id: string; className?: string }) {
  return <span ref={(el) => { cover.slot(id, el); return () => cover.slot(id, null) }} className={`slot ${className}`} aria-hidden="true" />
}

export function useSeen<T extends Element>(ref: { current: T | null }, margin = "0px 0px -18% 0px") {
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => e!.isIntersecting && (setSeen(true), o.disconnect()), { rootMargin: margin })
    o.observe(ref.current!)
    return () => o.disconnect()
  }, [ref, margin])
  return seen
}

/**
 * Überschrift, deren Buchstaben nacheinander aufklappen wie Lamellen, die sich zum Leser drehen.
 * Nur transform und opacity: Eine Fahrt über die Schriftachsen löst je Buchstabe und Bild ein Layout aus.
 */
export function Big({ id, lines, as: Tag = "h2", className = "" }: { id?: string; lines: string[]; as?: "h1" | "h2"; className?: string }) {
  const el = useRef<HTMLHeadingElement>(null)
  const seen = useSeen(el, "0px 0px -8% 0px")
  let n = 0
  return (
    <Tag id={id} ref={el as Ref<HTMLHeadingElement>} className={`big ${className}`} data-in={seen} style={vars({ "--n": Math.max(...lines.map((l) => l.length)) })}>
      <span className="sr">{lines.join(" ")}</span>
      {lines.map((l) => (
        <span className="big-line" aria-hidden="true" key={l}>
          {[...l].map((c, i) => <span key={i} style={vars({ "--i": n++ })}>{c === " " ? "\u00a0" : c}</span>)}
        </span>
      ))}
    </Tag>
  )
}

/** Taste, deren Fläche vom Zeiger aus aufgeht. */
export function Action({ children, href, onClick, kind = "solid", label, pressed }: { children: ReactNode; href?: string; onClick?: () => void; kind?: "solid" | "quiet"; label?: string; pressed?: boolean }) {
  const move = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty("--px", `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty("--py", `${e.clientY - r.top}px`)
  }
  const cls = `action action-${kind}`
  const inner = <><span className="action-fill" aria-hidden="true" /><span className="action-text">{children}</span></>
  return href
    ? <a className={cls} href={href} onPointerEnter={move} onPointerLeave={move} aria-label={label}>{inner}</a>
    : <button type="button" className={cls} onClick={onClick} onPointerEnter={move} onPointerLeave={move} aria-label={label} aria-pressed={pressed}>{inner}</button>
}

const RING = Array.from({ length: 120 }, (_, i) => {
  const a = (i / 120) * Math.PI * 2
  const r = 30 + 2.6 * Math.sin(3 * a + 0.7) + 1.4 * Math.sin(5 * a - 1.1)
  return `${i ? "L" : "M"}${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`
}).join("") + "Z"

/** App-Zeichen, dieselbe Kurve wie in player/scripts/icon.mjs. */
export const Mark = () => (
  <svg className="mark" viewBox="0 0 100 100" aria-hidden="true">
    <defs><linearGradient id="mark-g" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#8aefff" /><stop offset=".5" stopColor="#b9b4ff" /><stop offset="1" stopColor="#ff9ec4" /></linearGradient></defs>
    <path d={RING} fill="none" stroke="url(#mark-g)" strokeWidth="13" strokeLinejoin="round" />
  </svg>
)

export const Glyph = ({ name }: { name: "play" | "pause" | "next" | "still" | "move" }) => (
  <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
    {name === "play" && <path d="M7 4.6v14.8a1 1 0 0 0 1.5.86l12.3-7.4a1 1 0 0 0 0-1.72L8.5 3.74A1 1 0 0 0 7 4.6Z" />}
    {name === "pause" && <path d="M7 4h2.6a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm7.4 0H17a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-2.6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z" />}
    {name === "next" && <path d="M4 5.7v12.6a.9.9 0 0 0 1.4.75L12 14.6v3.7a.9.9 0 0 0 1.4.75l9-6.3a.9.9 0 0 0 0-1.5l-9-6.3a.9.9 0 0 0-1.4.75v3.7L5.4 4.95A.9.9 0 0 0 4 5.7Z" />}
    {name === "still" && <path d="M3 11h18v2H3z" />}
    {name === "move" && <path d="M2.6 13.6C5 6.8 7.700 6.800 10.100 12c2 4.400 4.700 4.400 7-1.900l1.300-3.500 2.800 1-1.300 3.500c-3.300 9-9 9.200-12.500 2.200-1-2-1.700-2-2.800 1.200Z" />}
  </svg>
)
