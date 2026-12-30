import { Redo2, Square, Undo2, X } from 'lucide-react'
import { Dialog as D } from 'radix-ui'
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { Cover } from '@/components/Cover'
import { PlayGlyph } from '@/components/glyphs'
import { IconButton, Select, Slider, Switch } from '@/components/ui'
import { api, message, on } from '@/lib/api'
import { clockTime, number } from '@/lib/format'
import { t } from '@/lib/i18n'
import { barSeconds, bassGains, gains, PRESETS, reliable, snap, syncRatio } from '@/lib/mix'
import { clamp } from '@/lib/motion'
import { ticker } from '@/lib/ticker'
import type { Track, Transition } from '@/lib/types'
import { KeyTag } from '@/shell/PlayBar'
import { useLibrary } from '@/state/library'
import { toast } from '@/state/toast'
import { useUi } from '@/state/ui'

const PEAKS = 50
const BARS = [1, 2, 4, 8, 16, 32]

export function Mix() {
  const open = useUi((s) => s.overlay === 'mix')
  const pair = useUi((s) => s.mixPair)
  const byId = useLibrary((s) => s.byId)
  const a = pair ? byId.get(pair[0]) : undefined
  const b = pair ? byId.get(pair[1]) : undefined
  return (
    <D.Root open={open && !!a && !!b} onOpenChange={(o) => !o && useUi.getState().setOverlay(null)} modal={false}>
      <D.Portal>
        <D.Content className="mix" aria-describedby={undefined} onInteractOutside={(e) => e.preventDefault()}>
          {a && b && <Editor key={`${a.id}:${b.id}`} a={a} b={b} />}
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}

/** Startwert ohne Taktraster: freie Sekundenwahl, sechs Sekunden vor dem Ende. */
const plain = (a: Track): Transition => ({ preset: 'fade', startOut: Math.max(0, a.durationMs / 1000 - 7), startIn: 0, duration: 6, volume: 'smooth', eq: 'none', filter: 'none', beatmatch: false })

function Editor({ a, b }: { a: Track; b: Track }) {
  const [spec, setSpec] = useState<Transition | null>(null)
  const [saved, setSaved] = useState<string>('')
  const [past, setPast] = useState<Transition[]>([])
  const [future, setFuture] = useState<Transition[]>([])
  const [peaks, setPeaks] = useState<[Uint8Array, Uint8Array] | null>(null)
  const [playing, setPlaying] = useState(false)
  const main = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const overview = useRef<HTMLCanvasElement>(null)
  const head = useRef<HTMLDivElement>(null)
  const drag = useRef<{ kind: 'start' | 'end' | 'move'; x: number; spec: Transition } | null>(null)
  const bpm = reliable(a)
  const ratio = syncRatio(a, b)
  const close = () => useUi.getState().setOverlay(null)

  useEffect(() => {
    let gone = false
    const load = async () => {
      try {
        const [tr, pa, pb] = await Promise.all([api.transition(a.id, b.id, bpm ? barSeconds(8, bpm) : 6), api.peaks(a.id), api.peaks(b.id)])
        if (gone) return
        const s = tr.saved ?? tr.suggested ?? plain(a)
        setSpec(s)
        setSaved(tr.saved ? JSON.stringify(s) : '')
        setPeaks([pa, pb])
      } catch (e) {
        toast({ text: message(e), tone: 'error' })
        close()
      }
    }
    void load()
    return () => {
      gone = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- lädt einmal je Titelpaar
  }, [a.id, b.id, a.analysed, b.analysed])

  useEffect(() => on('preview', (p) => setPlaying(p.active)), [])
  useEffect(() => () => void api.previewTransition(a.id, b.id, null).catch(() => {}), [a.id, b.id])

  const view = useMemo(() => {
    if (!spec) return null
    const pad = Math.max(1.5, spec.duration * 0.14)
    return { from: spec.startOut - pad, span: spec.duration + pad * 2, pad }
  }, [spec])

  const paint = useCallback(() => {
    const c = canvas.current
    const o = overview.current
    if (!c || !o || !spec || !view || !peaks) return
    const d = Math.min(2, devicePixelRatio)
    const setup = (el: HTMLCanvasElement) => {
      const [w, h] = [el.clientWidth, el.clientHeight]
      el.width = Math.round(w * d)
      el.height = Math.round(h * d)
      const g = el.getContext('2d')!
      g.setTransform(d, 0, 0, d, 0, 0)
      g.clearRect(0, 0, w, h)
      return { g, w, h }
    }
    const wave = (g: CanvasRenderingContext2D, p: Uint8Array, x0: number, w: number, y: number, h: number, from: number, span: number, alpha: (x: number) => number) => {
      const step = 2
      const layers = [['#3f63e8', 0, 1], ['#e2934a', 1, 0.82], ['#f6ead2', 2, 0.62]] as const
      for (const [color, band, scale] of layers) {
        g.fillStyle = color
        for (let x = 0; x < w; x += step) {
          const t0 = from + (x / w) * span
          const t1 = from + ((x + step) / w) * span
          if (t1 < 0) continue
          let v = 0
          for (let i = Math.max(0, Math.floor(t0 * PEAKS)); i <= Math.floor(t1 * PEAKS); i++) v = Math.max(v, p[i * 3 + band] ?? 0)
          if (!v) continue
          g.globalAlpha = alpha(x) * 0.95
          const bar = Math.max(1, (v / 255) ** 0.8 * h * scale)
          g.fillRect(x0 + x, y - bar / 2, step - 0.6, bar)
        }
      }
      g.globalAlpha = 1
    }
    const { g, w, h } = setup(c)
    const xs = (view.pad / view.span) * w
    const xe = w - xs
    const inside = (x: number) => (x < xs || x > xe ? 0.35 : 1)
    const rate = spec.beatmatch && ratio ? ratio : 1
    if (bpm) {
      const beat = 60 / bpm
      const first = a.firstBeat ?? 0
      for (let i = Math.ceil((view.from - first) / beat); first + i * beat < view.from + view.span; i++) {
        const x = ((first + i * beat - view.from) / view.span) * w
        g.fillStyle = `rgb(255 255 255 / ${i % 4 === 0 ? 0.16 : 0.055})`
        g.fillRect(x, 0, 1, h)
      }
    }
    wave(g, peaks[0], 0, w, h * 0.27, h * 0.36, view.from, view.span, inside)
    wave(g, peaks[1], 0, w, h * 0.73, h * 0.36, spec.startIn - view.pad * rate, view.span * rate, inside)
    const curve = (color: string, f: (u: number) => [number, number] | null) => {
      for (const which of [0, 1] as const) {
        const [top, bottom] = which === 0 ? [h * 0.07, h * 0.46] : [h * 0.54, h * 0.93]
        g.beginPath()
        for (let i = 0; i <= 120; i++) {
          const v = f(i / 120)
          if (!v) return
          const x = xs + (i / 120) * (xe - xs)
          const y = bottom - v[which] * (bottom - top)
          if (i) g.lineTo(x, y)
          else g.moveTo(x, y)
        }
        g.strokeStyle = color
        g.lineWidth = 2.2
        g.stroke()
      }
    }
    if (spec.preset !== 'none') {
      curve('#ffd24a', (u) => bassGains(spec.eq, u))
      curve('#46c8f0', (u) => gains(spec.volume, u))
    }
    g.fillStyle = 'rgb(210 205 255 / .9)'
    g.fillRect(xs - 1, 0, 2, h)
    g.fillRect(xe - 1, 0, 2, h)

    const ov = setup(o)
    const lenA = a.durationMs / 1000
    const lenB = b.durationMs / 1000
    const total = spec.startOut + lenB - spec.startIn
    const all = Math.max(total, lenA)
    wave(ov.g, peaks[0], 0, (lenA / all) * ov.w, ov.h * 0.27, ov.h * 0.42, 0, lenA, () => 0.8)
    wave(ov.g, peaks[1], ((spec.startOut - spec.startIn) / all) * ov.w, (lenB / all) * ov.w, ov.h * 0.75, ov.h * 0.42, 0, lenB, () => 0.8)
    ov.g.fillStyle = 'rgb(255 255 255 / .16)'
    ov.g.fillRect((spec.startOut / all) * ov.w, 0, Math.max(3, (spec.duration / all) * ov.w), ov.h)
  }, [spec, view, peaks, a, b, bpm, ratio])

  useEffect(() => {
    paint()
    const o = new ResizeObserver(paint)
    if (main.current) o.observe(main.current)
    return () => o.disconnect()
  }, [paint])

  useEffect(() => {
    if (!playing || !view) return
    let pos = view.from
    let gone = false
    const poll = setInterval(() => void api.previewPosition().then((p) => {
      if (p !== null && !gone) pos = Math.abs(p - pos) > 0.12 ? p : pos
    }), 200)
    const off = ticker.add((_, dt) => {
      pos += dt / 1000
      const u = (pos - view.from) / view.span
      if (head.current) {
        head.current.style.transform = `translateX(${u * (main.current?.clientWidth ?? 0)}px)`
        head.current.style.opacity = u >= 0 && u <= 1 ? '1' : '0'
      }
    })
    return () => {
      gone = true
      clearInterval(poll)
      off()
    }
  }, [playing, view])

  if (!spec || !view || !peaks) return <><D.Title className="h2">{t('Übergang bearbeiten')}</D.Title><div className="skeleton flex-1" /></>

  const commit = (next: Transition) => {
    setPast([...past.slice(-39), spec])
    setFuture([])
    setSpec(next)
  }
  const limit = (s: Transition): Transition => {
    const end = a.durationMs / 1000
    const duration = clamp(s.duration, 0.5, Math.min(60, end * 0.6, (b.durationMs / 1000 - s.startIn) * 0.8))
    return { ...s, duration, startOut: clamp(s.startOut, 0, end - duration - 0.05), startIn: clamp(s.startIn, 0, (b.durationMs / 1000) * 0.6) }
  }
  const step = (list: Transition[], other: Transition[], back: boolean) => {
    const s = list.at(-1)
    if (!s) return
    if (back) {
      setPast(list.slice(0, -1))
      setFuture([...other, spec])
    } else {
      setFuture(list.slice(0, -1))
      setPast([...other, spec])
    }
    setSpec(s)
  }
  const down = (e: PointerEvent, kind: 'start' | 'end' | 'move') => {
    e.preventDefault()
    e.stopPropagation()
    main.current!.setPointerCapture(e.pointerId)
    drag.current = { kind, x: e.clientX, spec }
  }
  const move = (e: PointerEvent) => {
    const g = drag.current
    if (!g) return
    const pad = Math.max(1.5, g.spec.duration * 0.14)
    const dt = ((e.clientX - g.x) / main.current!.clientWidth) * (g.spec.duration + pad * 2)
    const free = e.shiftKey || !bpm
    if (g.kind === 'move') {
      const at = g.spec.startOut - dt
      setSpec(limit({ ...g.spec, startOut: free ? at : snap(at, a) }))
    } else if (g.kind === 'start') {
      const at = free ? g.spec.startOut + dt : snap(g.spec.startOut + dt, a)
      setSpec(limit({ ...g.spec, startOut: at, duration: g.spec.duration + g.spec.startOut - at }))
    } else {
      const raw = g.spec.duration + dt
      setSpec(limit({ ...g.spec, duration: free ? raw : Math.max(1, Math.round(raw / barSeconds(1, bpm))) * barSeconds(1, bpm) }))
    }
  }
  const up = () => {
    const g = drag.current
    drag.current = null
    if (g && JSON.stringify(g.spec) !== JSON.stringify(spec)) {
      setPast([...past.slice(-39), g.spec])
      setFuture([])
    }
  }
  const save = async () => {
    try {
      await api.saveTransition(a.id, b.id, spec)
      setSaved(JSON.stringify(spec))
      toast({ text: t('Übergang gespeichert. Er gilt, wenn {b} auf {a} folgt.', { a: a.title, b: b.title }) })
    } catch (e) {
      toast({ text: message(e), tone: 'error' })
    }
  }
  const dirty = JSON.stringify(spec) !== saved
  const bars = bpm ? spec.duration / barSeconds(1, bpm) : null
  const Head = ({ x }: { x: Track }) => (
    <div className="flex min-w-0 items-center gap-2.5"><Cover id={x.cover} name={x.title} className="h-6 w-6 !rounded-md" /><span className="clip"><b>{x.title}</b> <span className="text-soft">{x.artist}</span></span><span className="ml-auto flex shrink-0 items-center gap-2 text-soft tnum">{reliable(x) ? `${number(x.bpm!, 1)} BPM` : t('Kein verlässliches Taktraster')}{x.key && <KeyTag value={x.key} />}</span></div>
  )

  return (
    <>
      <div className="flex items-center gap-1.5">
        <D.Title className="h2 mr-auto">{t('Übergang bearbeiten')}</D.Title>
        <IconButton label={t('Rückgängig')} disabled={!past.length} onClick={() => step(past, future, true)}><Undo2 size={18} /></IconButton>
        <IconButton label={t('Wiederholen')} disabled={!future.length} onClick={() => step(future, past, false)}><Redo2 size={18} /></IconButton>
        {saved && <button type="button" className="btn btn-small btn-quiet press" onClick={() => void api.saveTransition(a.id, b.id, null).then(() => { setSaved(''); toast({ text: t('Gespeicherter Übergang entfernt') }) })}>{t('Entfernen')}</button>}
        <button type="button" className="btn btn-small btn-primary press" disabled={!dirty} onClick={() => void save()}>{t('Speichern')}</button>
        <IconButton label={t('Schließen')} keys="Esc" onClick={close}><X size={19} /></IconButton>
      </div>
      <canvas ref={overview} className="!h-[46px] shrink-0 rounded-xl bg-[#0c0d15]" aria-label={t('Übersicht beider Titel')} role="img" />
      <Head x={a} />
      <div ref={main} className="mix-main" onPointerDown={(e) => down(e, 'move')} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ cursor: 'grab' }}>
        <canvas ref={canvas} className="absolute inset-0 !h-full" aria-hidden />
        {(['start', 'end'] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="slider"
            aria-label={k === 'start' ? t('Beginn des Übergangs') : t('Ende des Übergangs')}
            aria-valuenow={Math.round((k === 'start' ? spec.startOut : spec.startOut + spec.duration) * 10) / 10}
            aria-valuetext={clockTime((k === 'start' ? spec.startOut : spec.startOut + spec.duration) * 1000)}
            className="absolute top-0 bottom-0 w-5 -translate-x-1/2 cursor-ew-resize"
            style={{ left: `${(k === 'start' ? view.pad / view.span : 1 - view.pad / view.span) * 100}%` }}
            onPointerDown={(e) => down(e, k)}
            onKeyDown={(e) => {
              const dir = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
              if (!dir) return
              e.preventDefault()
              const unit = bpm && !e.shiftKey ? barSeconds(1, bpm) : 0.1
              commit(limit(k === 'start' ? { ...spec, startOut: spec.startOut + dir * unit, duration: spec.duration - dir * unit } : { ...spec, duration: spec.duration + dir * unit }))
            }}
          ><span className="absolute top-1/2 left-1/2 h-9 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" /></button>
        ))}
        <div ref={head} className="pointer-events-none absolute top-0 bottom-0 left-0 w-0.5 bg-white opacity-0" />
        <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2" onPointerDown={(e) => e.stopPropagation()}>
          <button type="button" className="icon-btn press !h-11 !w-11 !bg-[#23253a] !text-white" aria-label={playing ? t('Vorschau stoppen') : t('Übergang anhören')} onClick={() => void api.previewTransition(a.id, b.id, playing ? null : spec).catch((e) => toast({ text: message(e), tone: 'error' }))}>{playing ? <Square size={15} fill="currentColor" /> : <PlayGlyph size={20} />}</button>
          {bpm ? (
            <Select className="!w-[116px] !rounded-full !bg-[#23253a]" label={t('Länge in Takten')} value={String(BARS.find((n) => Math.abs(n - bars!) < 0.06) ?? 'x')} onChange={(v) => v !== 'x' && commit(limit({ ...spec, duration: barSeconds(Number(v), bpm) }))} options={[...BARS.map((n) => ({ value: String(n), label: n === 1 ? t('1 Takt') : t('{n} Takte', { n }) })), ...(BARS.some((n) => Math.abs(n - bars!) < 0.06) ? [] : [{ value: 'x', label: `${number(bars!, 1)} ${t('Takte')}` }])]} />
          ) : (
            <span className="flex w-52 items-center gap-2 rounded-full bg-[#23253a] px-4"><Slider label={t('Länge in Sekunden')} value={spec.duration} min={0.5} max={30} step={0.5} onChange={(duration) => setSpec(limit({ ...spec, duration }))} /><span className="w-10 text-right tnum">{number(spec.duration, 1)} s</span></span>
          )}
        </div>
      </div>
      <Head x={b} />
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('Voreinstellungen')}>
        {PRESETS.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={spec.preset === p.id} className="chip press flex-1 !bg-[#1d1f30] aria-checked:!bg-white" style={{ color: spec.preset === p.id ? '#14131f' : undefined }} onClick={async () => {
            if (p.id !== 'auto') return commit({ ...spec, preset: p.id, volume: p.volume, eq: p.eq, filter: p.filter })
            const s = (await api.transition(a.id, b.id, spec.duration)).suggested
            commit(limit(s ?? { ...spec, preset: 'auto', volume: p.volume, eq: bpm ? p.eq : 'none', filter: p.filter }))
          }}>{t(p.name)}</button>
        ))}
      </div>
      <div className="grid gap-2.5 min-[860px]:grid-cols-4">
        <Select label={t('Lautstärke')} value={spec.volume} onChange={(volume) => commit({ ...spec, volume, preset: 'eigen' })} options={[{ value: 'smooth', label: t('Lautstärke: weich') }, { value: 'linear', label: t('Lautstärke: linear') }, { value: 'overlap', label: t('Lautstärke: überlappend') }, { value: 'rise', label: t('Lautstärke: spät') }, { value: 'cut', label: t('Lautstärke: Schnitt') }]} />
        <Select label="EQ" value={spec.eq} onChange={(eq) => commit({ ...spec, eq, preset: 'eigen' })} options={[{ value: 'none', label: t('EQ: unverändert') }, { value: 'bassSwap', label: t('EQ: Basswechsel') }, { value: 'bassGlide', label: t('EQ: Bass gleitet') }]} />
        <Select label={t('Filter')} value={spec.filter} onChange={(filter) => commit({ ...spec, filter, preset: 'eigen' })} options={[{ value: 'none', label: t('Filter: keiner') }, { value: 'lowpassOut', label: t('Filter: dumpf ausblenden') }, { value: 'highpassOut', label: t('Filter: dünn ausblenden') }, { value: 'highpassIn', label: t('Filter: dünn einblenden') }, { value: 'echoOut', label: t('Filter: Echo') }]} />
        <span className="flex min-h-[40px] items-center justify-between gap-3 rounded-[var(--r-m)] bg-[#1d1f30] px-4"><span><b className="font-semibold">{t('Beatmatching')}</b>{ratio && spec.beatmatch && <span className="sub ml-2 tnum">{number((ratio - 1) * 100, 1)} %</span>}{!ratio && <span className="sub ml-2">{t('nicht möglich')}</span>}</span><Switch label={t('Beatmatching')} checked={spec.beatmatch && !!ratio} disabled={!ratio} onChange={(beatmatch) => commit({ ...spec, beatmatch })} /></span>
      </div>
      <p className="sub shrink-0">{t('Beginn {a}, Dauer {b}. Ziehen verschiebt, Anfasser ändern die Länge, Umschalt löst das Taktraster.', { a: clockTime(spec.startOut * 1000), b: `${number(spec.duration, 1)} s` })}</p>
    </>
  )
}
