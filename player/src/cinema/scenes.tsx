import { useEffect, useMemo, useRef, type ComponentType } from 'react'
import { Cover } from '@/components/Cover'
import { coverUrl } from '@/lib/api'
import { clock } from '@/lib/clock'
import { clockTime } from '@/lib/format'
import { t } from '@/lib/i18n'
import { clamp, isReduced } from '@/lib/motion'
import { ticker } from '@/lib/ticker'
import type { Track } from '@/lib/types'
import { CoverImage, CoverSlot } from '@/stage/CoverSlot'
import { fill, wordsOf } from '@/stage/lyrics'
import { WordLine } from '@/stage/WordLine'
import { useSession } from '@/state/session'
import { useSettings } from '@/state/settings'
import type { CinemaId } from './modes'
import {
  ActiveLine, breakRows, Corner, Digits, fit, FilledDigits, Name, OutlineDigits, PortraitScene, Remaining, RowCard, Side, u, useNeighbors, useProgress, useQueueCovers, useWall, type Script,
} from './parts'

interface P { track: Track; script: Script }

/** Maße der Reihe: Mitte, dann drei Nachbarn je Seite. */
const ROW = { x: [0, 264, 388, 500], s: [284, 186, 150, 120], o: [1, 1, 0.82, 0.6] }

function Covers({ track, script }: P) {
  const near = useNeighbors(4, 4)
  return (
    <>
      <Corner track={track} mode="covers" cover={false} />
      {near.map((n) => {
        const i = Math.abs(n.offset)
        const k = Math.min(3, i)
        const x = Math.sign(n.offset) * (i > 3 ? 590 : ROW.x[k]!)
        return (
          <RowCard key={n.id} item={n} slot="cinema:covers" className="cine-row" style={{ width: u(284), height: u(284), transform: `translate(${u(x)}, 0) scale(${(i > 3 ? 90 : ROW.s[k]!) / 284})`, opacity: i > 3 ? 0 : ROW.o[k], zIndex: 10 - i }} />
        )
      })}
      <div className="cine-block" style={{ top: u(478), left: u(140), right: u(140) }}>
        <Side text={script.previous} />
        <ActiveLine script={script} width={1000} size={60} rows={2} />
        <Side text={script.next} />
      </div>
    </>
  )
}

function Magazine({ track, script }: P) {
  return (
    <>
      <CoverSlot name="cinema:magazine" className="cine-abs" style={{ left: u(27), top: u(27), width: u(564), height: u(746), borderRadius: u(22) }}><div className="cine-zoom"><CoverImage track={track} size={768} /></div></CoverSlot>
      <div className="cine-abs flex flex-col" style={{ left: u(653), right: u(54), top: u(118) }}>
        <i key={track.id} className="cine-rule" />
        <div className="cine-block !static !items-start !text-left" style={{ marginTop: u(108), minHeight: u(330) }}>
          <Side text={script.previous} />
          <ActiveLine script={script} width={560} size={78} rows={3} serif style={{ textAlign: 'left' }} />
          <Side text={script.next} />
        </div>
        <div className="border-t border-white/30" style={{ paddingTop: u(18) }}><Name track={track} /></div>
      </div>
    </>
  )
}

function Video({ track, script }: P) {
  return (
    <>
      <Corner track={track} mode="video" cover={false} />
      <CoverSlot name="cinema:video" className="cine-abs cine-frame" style={{ left: u(449), top: u(61), width: u(382), height: u(678), borderRadius: u(26) }}><CoverImage track={track} size={768} /></CoverSlot>
      <PortraitScene className="cine-frame-scene" />
      <div className="cine-block justify-center" style={{ top: u(200), bottom: u(180), left: u(110), right: u(110) }}><ActiveLine script={script} width={1040} size={112} rows={2} serif /></div>
    </>
  )
}

function StageMode({ track, script }: P) {
  const wall = useWall()
  const next = useNeighbors(0, 3)
  return (
    <>
      <div className="cine-block" style={{ top: u(56), left: 0, right: 0 }}><p className="cine-day">{wall.day}</p><OutlineDigits value={wall.time} style={{ height: u(84) }} /></div>
      <div className="cine-abs" style={{ left: u(48), top: u(190), width: u(222) }}>
        <p className="cine-head">{t('Als Nächstes')}</p>
        <div className="cine-next">{next.map((n) => <div key={n.id} data-now={n.offset === 0}><Cover id={n.track.cover} name={n.track.title} /><span><b className="clip">{n.track.title}</b><span className="clip">{n.track.artist}</span></span></div>)}</div>
      </div>
      <CoverSlot name="cinema:stage" className="cine-abs" style={{ left: u(289), top: u(182), width: u(332), height: u(436), borderRadius: u(22) }}><CoverImage track={track} size={768} /></CoverSlot>
      <div className="cine-abs overflow-hidden" style={{ left: u(289), top: u(182), width: u(332), height: u(436), borderRadius: u(22) }}><PortraitScene className="!inset-0 !h-full !w-full" /><div className="cine-caption"><Name track={track} /></div></div>
      <div className="cine-abs flex flex-col justify-center" style={{ left: u(661), right: u(48), top: u(170), bottom: u(180), gap: u(14) }}>
        <Side text={script.previous} className="!text-left" />
        <div key={script.key} className="cine-blocks" style={{ fontSize: u(fit(script.line.text, 540, 62, 3, 26, 0.72)) }}><WordLine line={script.line} active upper fx={{ reveal: 'jump', move: 'calm', ink: 'white' }} /></div>
        <Side text={script.next} className="!text-left" />
      </div>
    </>
  )
}

function Focus({ track, script }: P) {
  const fx = useSettings((s) => s.cinemaFx)
  const rows = useMemo(() => breakRows(wordsOf(script.line)), [script.line])
  const longest = Math.max(...rows.map((r) => r.map((w) => w.text).join(' ').length))
  const size = Math.min(172, 1160 / (longest * 0.66), 610 / (rows.length * 1.06))
  return (
    <>
      <Corner track={track} mode="focus" />
      <div className="cine-abs flex flex-col justify-center" style={{ left: u(62), right: u(40), top: u(164), bottom: u(60) }}>
        <div key={script.key} className="cine-focus" style={{ fontSize: u(size) }}><WordLine line={script.line} rows={rows} active fx={script.timed ? { ...fx, ink: 'white' } : { reveal: 'line', move: 'calm', ink: 'white' }} /></div>
      </div>
    </>
  )
}

function Spotlight({ track, script }: P) {
  const wall = useWall()
  return (
    <>
      <Corner track={track} mode="spotlight" />
      <div className="cine-block" style={{ top: u(96), left: 0, right: 0 }}><Digits value={wall.time} style={{ fontSize: u(140), fontWeight: 700, letterSpacing: '-.05em' }} /></div>
      <div className="cine-block justify-center" style={{ top: u(300), bottom: u(110), left: u(200), right: u(200) }}>
        <Side text={script.previous} />
        <div className="cine-spot"><ActiveLine script={script} width={760} size={94} rows={2} /></div>
        <Side text={script.next} />
      </div>
    </>
  )
}

const CARD = { x: [0, 217, 372, 518], s: [1, 0.84, 0.71, 0.58], o: [1, 1, 0.9, 0.62] }

function Cards({ track, script }: P) {
  const wall = useWall()
  const near = useNeighbors(4, 4)
  return (
    <>
      <div className="cine-block" style={{ top: u(36), left: 0, right: 0 }}><p className="cine-day">{wall.day}</p><OutlineDigits value={wall.time} style={{ height: u(84) }} /></div>
      {near.map((n) => {
        const i = Math.abs(n.offset)
        const k = Math.min(3, i)
        return (
          <RowCard key={n.id} item={n} slot="cinema:cards" className="cine-tall" style={{ width: u(252), height: u(362), transform: `translate(${u(Math.sign(n.offset) * (i > 3 ? 600 : CARD.x[k]!))}, 0) scale(${i > 3 ? 0.46 : CARD.s[k]})`, opacity: i > 3 ? 0 : CARD.o[k], zIndex: 10 - i }}>
            {i === 0 && <div className="cine-caption"><Name track={track} /></div>}
          </RowCard>
        )
      })}
      <div className="cine-block" style={{ top: u(560), left: u(180), right: u(180), gap: u(16) }}>
        <div className="cine-glass"><ActiveLine script={script} width={800} size={38} rows={2} /></div>
        <Side text={script.next} />
      </div>
    </>
  )
}

function Ambient({ track, script }: P) {
  const wall = useWall()
  const next = useNeighbors(0, 4).filter((n) => n.offset > 0)
  const segs = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLElement>(null)
  const now = useRef<HTMLSpanElement>(null)
  useProgress((p) => {
    ;[...(segs.current?.children ?? [])].forEach((el, i) => ((el.firstChild as HTMLElement).style.transform = `scaleY(${clamp(7 * p - i)})`))
    if (bar.current) bar.current.style.transform = `scaleX(${p})`
    if (now.current) now.current.textContent = clockTime(clock.now())
  }, 10)
  return (
    <>
      <div className="cine-block !flex-row justify-center" style={{ top: u(50), left: 0, right: 0, gap: u(12) }}><Digits value={wall.time} style={{ fontSize: u(20), fontWeight: 600 }} /><p className="cine-day">{wall.day}</p></div>
      <div className="cine-abs" style={{ left: u(70), top: u(150), width: u(250) }}>
        <div ref={segs} className="cine-segs" role="img" aria-label={t('Fortschritt')}>{Array.from({ length: 7 }, (_, i) => <span key={i}><i /></span>)}</div>
        <Remaining className="cine-left" />
        <p className="cine-head" style={{ marginTop: u(26) }}>{t('Als Nächstes')}</p>
        <div className="cine-plain">{next.map((n) => <div key={n.id}><i /><span><b className="clip">{n.track.title}</b><span className="clip">{n.track.artist}</span></span></div>)}{!next.length && <span className="cine-side !text-left">{t('Die Warteschlange ist leer')}</span>}</div>
      </div>
      <CoverSlot name="cinema:ambient" className="cine-abs" style={{ left: u(465), top: u(145), width: u(350), height: u(350), borderRadius: u(22) }}><CoverImage track={track} size={768} /></CoverSlot>
      <div className="cine-glass cine-abs text-center" style={{ left: u(466), top: u(511), width: u(348), padding: `${u(16)} ${u(22)}` }}>
        <Name track={track} />
        <div className="cine-mini-seek tnum"><span ref={now} /><span><i ref={bar} /></span><span>{clockTime(track.durationMs)}</span></div>
      </div>
      <div className="cine-abs flex flex-col justify-center" style={{ left: u(872), right: u(50), top: u(200), bottom: u(260), gap: u(12) }}>
        <Side text={script.previous} className="!text-left" />
        <ActiveLine script={script} width={350} size={46} rows={3} style={{ textAlign: 'left' }} />
        <Side text={script.next} className="!text-left" />
      </div>
    </>
  )
}

function Arc({ script }: { script: Script }) {
  const root = useRef<SVGSVGElement>(null)
  const words = useMemo(() => wordsOf(script.line), [script.line])
  const text = script.line.text
  const split = text.length > 36
  const parts = useMemo(() => {
    if (!split) return [words]
    const rows = breakRows(words, 2)
    return rows.length === 2 ? rows : [words]
  }, [words, split])
  const longest = Math.max(...parts.map((p) => p.map((w) => w.text).join(' ').length))
  const size = Math.max(26, Math.min(50, (split ? 640 : 860) / (longest * 0.54)))
  useEffect(() => {
    const els = [...(root.current?.querySelectorAll<SVGTSpanElement>('tspan[data-c]') ?? [])]
    const paint = () => {
      const now = clock.held ?? clock.now()
      for (const el of els) {
        const w = words[Number(el.dataset.w)]!
        const lit = !script.timed || fill(w, now) * Number(el.dataset.n) > Number(el.dataset.c)
        el.style.opacity = lit ? '1' : '0.42'
      }
    }
    paint()
    return script.timed ? ticker.add(paint, { fps: 30 }) : undefined
  }, [words, script.timed])
  let at = -1
  return (
    <svg ref={root} viewBox="-400 -400 800 800" className="cine-arc" aria-hidden>
      <path id="arc-top" d="M-196 0A196 196 0 1 1 196 0A196 196 0 1 1 -196 0" transform="rotate(-90)" fill="none" />
      <path id="arc-bottom" d="M-232 0A232 232 0 0 0 232 0" fill="none" />
      {parts.map((p, r) => (
        <text key={r} fontSize={size} textAnchor="middle" fontWeight="700" letterSpacing="-0.02em" fill="color-mix(in srgb, var(--action) 45%, white)">
          <textPath href={r === 0 ? '#arc-top' : '#arc-bottom'} startOffset={r === 0 ? '50%' : '50%'}>
            {p.map((w, k) => {
              at++
              const id = at
              return <tspan key={k}>{[...w.text].map((c, i) => <tspan key={i} data-c={i} data-n={w.text.length} data-w={id}>{c}</tspan>)}{k < p.length - 1 ? ' ' : ''}</tspan>
            })}
          </textPath>
        </text>
      ))}
    </svg>
  )
}

function Disc({ track, script }: P) {
  const ring = useRef<SVGCircleElement>(null)
  const R = 169
  useProgress((p) => {
    if (ring.current) ring.current.style.strokeDashoffset = String(2 * Math.PI * R * (1 - p))
  })
  return (
    <>
      <Corner track={track} mode="disc" cover={false} />
      <svg className="cine-rings" viewBox="-400 -400 800 800" aria-hidden>
        {[258, 292, 326, 358, 390].map((r, i) => <circle key={r} r={r} fill="none" stroke="var(--action)" strokeOpacity={0.3 - i * 0.05} strokeWidth="1.4" />)}
        <circle r={R} fill="none" stroke="#fff" strokeOpacity=".18" strokeWidth="3.4" />
        <circle ref={ring} r={R} fill="none" stroke="var(--action)" strokeWidth="3.4" strokeLinecap="round" strokeDasharray={2 * Math.PI * R} transform="rotate(-90)" />
      </svg>
      <Arc key={script.key} script={script} />
      <span className="sr">{script.line.text}</span>
      <CoverSlot name="cinema:disc" className="cine-abs" style={{ left: u(480), top: u(200), width: u(320), height: u(320), borderRadius: '50%' }}><CoverImage track={track} size={768} /></CoverSlot>
      <div className="cine-block" style={{ top: u(652), left: u(200), right: u(200) }}><Side text={script.next} /></div>
    </>
  )
}

function Orbit({ track, script }: P) {
  const list = useQueueCovers(8, track.cover)
  const root = useRef<HTMLDivElement>(null)
  const playing = useSession((s) => s.playing)
  const spin = useRef(0.4)
  useEffect(() => {
    const els = [...(root.current?.querySelectorAll<HTMLElement>('.cine-orb') ?? [])]
    const paint = (_: number, dt: number) => {
      spin.current += dt / 1000
      const unit = Math.min(window.innerWidth / 1280, window.innerHeight / 800)
      els.forEach((el, i) => {
        const period = 28 + (i * 20) / Math.max(1, els.length - 1)
        const a = (spin.current / period) * Math.PI * 2 + (i / els.length) * Math.PI * 2
        const ring = i % 2 ? 1 : 0.78
        const depth = (Math.sin(a) + 1) / 2
        const s = 0.52 + 0.62 * depth
        el.style.transform = `translate3d(${Math.cos(a) * 480 * ring * unit}px, ${(Math.sin(a) * 96 * ring + 14) * unit}px, 0) scale(${s})`
        el.style.zIndex = depth > 0.5 ? '12' : '2'
        el.style.opacity = String(0.42 + 0.58 * depth)
      })
    }
    paint(0, 0)
    if (!playing || isReduced()) return
    return ticker.add(paint, { decorative: true })
  }, [list, playing])
  return (
    <>
      <Corner track={track} mode="orbit" cover={false} />
      <div ref={root} className="cine-abs" style={{ left: '50%', top: u(294), width: 0, height: 0 }}>
        {list.map((x) => <div key={x.id} className="cine-orb"><img src={coverUrl(x.cover, 192)!} alt="" width={140} height={140} /></div>)}
      </div>
      <CoverSlot name="cinema:orbit" className="cine-abs" style={{ left: u(504), top: u(158), width: u(272), height: u(272), borderRadius: u(24), zIndex: 6 }}><CoverImage track={track} size={768} /></CoverSlot>
      <div className="cine-block" style={{ top: u(560), left: u(140), right: u(140), zIndex: 14 }}><ActiveLine script={script} width={1000} size={58} rows={2} /><Side text={script.next} /></div>
    </>
  )
}

function FlightMode({ track, script }: P) {
  const list = useQueueCovers(10, null)
  const root = useRef<HTMLDivElement>(null)
  const playing = useSession((s) => s.playing)
  useEffect(() => {
    const els = [...(root.current?.children ?? [])] as HTMLElement[]
    const n = els.length
    const golden = 2.399963
    const state = els.map((_, i) => ({ z: 0.16 + (i / n) * 1.5, a: i * golden, r: 150 + ((i * 97) % 130) }))
    const paint = (_: number, dt: number) => {
      const unit = Math.min(window.innerWidth / 1280, window.innerHeight / 800)
      els.forEach((el, i) => {
        const s = state[i]!
        s.z -= (dt / 1000) * 0.085
        if (s.z < 0.14) {
          s.z += 1.5
          s.a += golden * 3
        }
        const k = 0.3 / s.z
        const x = Math.cos(s.a) * s.r * k * 1.5
        const y = Math.sin(s.a) * s.r * k
        const near = clamp((s.z - 0.14) / 0.12)
        const far = clamp((1.64 - s.z) / 0.35)
        // Hinter dem Text tritt das Bild deutlich zurück.
        const text = clamp(1 - Math.hypot(x / 320, y / 130))
        el.style.transform = `translate3d(${x * unit}px, ${y * unit}px, 0) scale(${k * unit})`
        el.style.opacity = String(near * far * (1 - 0.82 * text))
        el.style.zIndex = String(Math.round(100 - s.z * 50))
      })
    }
    paint(0, 0)
    if (!playing || isReduced()) return
    return ticker.add(paint, { decorative: true })
  }, [list, playing])
  return (
    <>
      <div ref={root} className="cine-abs" style={{ left: '50%', top: '50%', width: 0, height: 0 }}>
        {[...list, ...list].slice(0, 14).map((x, i) => <div key={i} className="cine-sprite"><img src={coverUrl(x.cover, 384)!} alt="" width={220} height={220} /></div>)}
      </div>
      <Corner track={track} mode="flight" />
      <div className="cine-block justify-center" style={{ inset: `0 ${u(240)}`, zIndex: 200 }}><ActiveLine script={script} width={760} size={78} rows={2} /></div>
    </>
  )
}

function BigClock({ track, script }: P) {
  const wall = useWall()
  const lit = useRef<HTMLDivElement>(null)
  useProgress((p) => {
    if (lit.current) lit.current.style.clipPath = `inset(${2 + (1 - p) * 84}% -5% -5% -5%)`
  })
  return (
    <>
      <Corner track={track} mode="clock" />
      <div className="cine-abs cine-bigclock" style={{ top: u(196), left: u(40), right: u(40) }}>
        <div ref={lit} className="cine-lit" aria-hidden><FilledDigits value={wall.time} /></div>
        <OutlineDigits value={wall.time} width={1.3} />
      </div>
      <div className="cine-block" style={{ top: u(616), left: u(160), right: u(160) }}><ActiveLine script={script} width={960} size={40} rows={2} /></div>
    </>
  )
}

const FRAMES = 14
function Tunnel({ track, script }: P) {
  const playing = useSession((s) => s.playing)
  return (
    <>
      <div className="cine-tunnel" data-paused={!playing} aria-hidden>{Array.from({ length: FRAMES }, (_, i) => <i key={i} style={{ animationDelay: `${(-8 * i) / FRAMES}s` }} />)}</div>
      <Corner track={track} mode="tunnel" />
      <div className="cine-block justify-center" style={{ inset: `0 ${u(260)}` }}><ActiveLine script={script} width={720} size={82} rows={2} /></div>
    </>
  )
}

function Messages({ track, script }: P) {
  const fx = useSettings((s) => s.cinemaFx)
  const from = Math.max(0, script.index - 2)
  const shown = script.timed ? script.lines.slice(from, script.index + 1).map((line, i) => ({ line, i: from + i })) : [{ line: script.line, i: 0 }]
  const duet = script.lines.some((l) => l.voice === 1)
  const right = (i: number, voice: number) => (duet ? voice === 1 : i % 2 === 1)
  const more = script.timed && !!script.next
  return (
    <>
      <Corner track={track} mode="messages" round />
      <div className="cine-chat">
        {shown.map(({ line, i }) => {
          const now = i === script.index || !script.timed
          return (
            <div key={`${track.id}:${i}`} className="cine-bubble" data-now={now} data-side={right(i, line.voice) ? 'r' : 'l'}>
              {now ? <span style={{ fontSize: u(fit(line.text, 560, 58, 2, 24)) }}><WordLine line={line} active fx={script.timed ? { ...fx, ink: 'white' } : { reveal: 'line', move: 'calm', ink: 'white' }} /></span> : <span style={{ fontSize: u(30) }}>{line.text}</span>}
            </div>
          )
        })}
        {more && <div key={`dots${script.index}`} className="cine-bubble cine-typing" data-side={right(script.index + 1, script.lines[script.index + 1]?.voice ?? 0) ? 'r' : 'l'} aria-hidden><i /><i /><i /></div>}
      </div>
    </>
  )
}

/** Schmale Fenster: Bild über Text, unabhängig vom gewählten Modus. */
export function Stacked({ track, script, mode }: P & { mode: CinemaId }) {
  return (
    <div className="cine-stacked">
      <CoverSlot name={`cinema:${mode}`} className="aspect-square w-[min(74vw,46vh)] rounded-[22px]"><CoverImage track={track} size={768} /></CoverSlot>
      <Name track={track} className="text-center" />
      <div key={script.key} className="cine-line !text-[clamp(1.375rem,7vw,2.25rem)]"><WordLine line={script.line} active fx={{ reveal: script.timed ? 'mask' : 'line', move: 'calm', ink: 'accent' }} /></div>
      <Side text={script.next} />
    </div>
  )
}

export const SCENES: Record<CinemaId, ComponentType<P>> = {
  covers: Covers, magazine: Magazine, video: Video, stage: StageMode, focus: Focus, spotlight: Spotlight, cards: Cards, ambient: Ambient, disc: Disc, orbit: Orbit, flight: FlightMode, clock: BigClock, tunnel: Tunnel, messages: Messages,
}
