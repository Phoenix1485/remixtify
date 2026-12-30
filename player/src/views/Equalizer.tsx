import { MonitorSpeaker, Plus, Trash2, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { IconButton, Segment, Select, Slider, Switch } from '@/components/ui'
import { api, message } from '@/lib/api'
import { basic, EQ_PRESETS, freqAt, mixBands, preamp, presetBands, PRO_DEFAULT, response, xOf } from '@/lib/eq'
import { number } from '@/lib/format'
import { t } from '@/lib/i18n'
import { levels, useLevels } from '@/lib/levels'
import { clamp, isReduced } from '@/lib/motion'
import { ticker } from '@/lib/ticker'
import type { AudioSettings, Band, Effect } from '@/lib/types'
import { saveText } from '@/shell/import'
import { useLibrary } from '@/state/library'
import { audioBusy, useSession } from '@/state/session'
import { useSettings } from '@/state/settings'
import { toast } from '@/state/toast'

const hz = (f: number) => (f >= 1000 ? `${number(f / 1000, 1)}k` : String(Math.round(f)))
const db = (g: number) => `${g > 0 ? '+' : g < 0 ? '−' : ''}${number(Math.abs(g), 1)}`

let later: ReturnType<typeof setTimeout> | undefined
/** Equalizer APO liest die Datei bei jeder Änderung neu ein. Beim Ziehen genügt deshalb der Stand danach. */
function shareSoon() {
  clearTimeout(later)
  later = setTimeout(() => {
    queue = queue.then(() => api.setApo(true).catch((e) => void toast({ text: t(message(e)), tone: 'error' })))
  }, 300)
}

let queue: Promise<void> = Promise.resolve()
let pending: AudioSettings | null = null
/** Beim Ziehen geht immer nur der neueste Stand an die Engine. */
function push(a: AudioSettings) {
  const idle = pending === null
  pending = a
  audioBusy.current = true
  if (!idle) return
  queue = queue.then(async () => {
    while (pending) {
      const next = pending
      await api.setAudio(next).catch((e) => toast({ text: message(e), tone: 'error' }))
      if (pending === next) pending = null
    }
    audioBusy.current = false
  })
  if (a.external) shareSoon()
}

export function setAudio(patch: Partial<AudioSettings>) {
  const a = useSession.getState().audio
  if (!a) return
  const next = { ...a, ...patch }
  useSession.setState({ audio: next })
  push(next)
}

/** Schalter für Equalizer APO. Ohne das Programm bleibt der Weg über eine Datei. */
function WholePc({ on }: { on: boolean }) {
  const [found, setFound] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const look = () => void api.apoStatus().then((s) => setFound(s.found), () => setFound(false))
    look()
    // Nach der Installation kommt der Nutzer hierher zurück.
    window.addEventListener('app-focus', look)
    return () => window.removeEventListener('app-focus', look)
  }, [])
  const oops = (e: unknown) => void toast({ text: t(message(e)), tone: 'error' })
  const change = async (next: boolean) => {
    setBusy(true)
    clearTimeout(later)
    try {
      await queue
      await api.setApo(next)
    } catch (e) {
      oops(e)
    } finally {
      setBusy(false)
    }
  }
  const store = async () => {
    await queue
    if (await saveText(await api.apoText(), 'remixtify-equalizer.txt', 'txt')) toast({ text: t('Kurve gespeichert') })
  }
  const text = on ? t('Aktiv. Jede Änderung gilt sofort für den ganzen PC, auch für Spotify. Der Equalizer in Remixtify pausiert so lange, Effekte bleiben bei lokaler Musik.')
    : found ? t('Übergibt die Kurve an Equalizer APO. Sie wirkt dann auf jeden Ton des PCs, auch auf Spotify.')
    : t('Mit dem kostenlosen Programm Equalizer APO wirkt deine Kurve auch auf Spotify. Installiere es und wähle dabei dein Ausgabegerät aus.')
  return (
    <div className="setting" data-setting={t('Für den ganzen PC')}>
      <span><span className="block font-semibold">{t('Für den ganzen PC')}</span><span className="sub block max-w-[52ch]">{text}</span></span>
      <span className="flex flex-wrap items-center justify-end gap-2">
        <button type="button" className="btn btn-small press" onClick={() => void store().catch(oops)}>{t('Als Datei speichern')}</button>
        {found || on ? <Switch label={t('Für den ganzen PC')} checked={on} disabled={busy} onChange={(v) => void change(v)} /> : <button type="button" className="btn btn-small press" onClick={() => void api.openLink('https://sourceforge.net/projects/equalizerapo/').catch(oops)}>{t('Equalizer APO holen')}</button>}
      </span>
    </div>
  )
}

export function Equalizer() {
  const audio = useSession((s) => s.audio)
  const device = useSession((s) => s.deviceName)
  const playing = useSession((s) => s.playing)
  const { bandMode, eqPreset, eqCustom, set } = useSettings()
  const foreign = useSession((s) => s.foreign !== null)
  const local = useLibrary((s) => s.tracks.length > 0)
  const [view, setView] = useState<'response' | 'spectrum'>('spectrum')
  const [active, setActive] = useState<number | null>(null)
  const [undo, setUndo] = useState<{ bands: Band[]; preset: string; mode: 'basic' | 'pro' }[]>([])
  const [naming, setNaming] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ i: number; y: number; gain: number; x: number; freq: number } | null>(null)
  const tween = useRef<(() => void) | null>(null)
  const pro = bandMode === 'pro'
  const range = pro ? 12 : 6
  const bands = useMemo(() => (audio?.bands.length ? audio.bands : pro ? PRO_DEFAULT : basic([])), [audio?.bands, pro])
  const spectrum = view === 'spectrum'
  useLevels(spectrum && playing)

  useEffect(() => () => tween.current?.(), [])
  useEffect(() => {
    const el = canvas.current
    if (!el || view !== 'spectrum') return
    const g = el.getContext('2d')!
    const paint = () => {
      const [w, h] = [el.clientWidth, el.clientHeight]
      const d = Math.min(2, devicePixelRatio)
      if (el.width !== Math.round(w * d)) {
        el.width = Math.round(w * d)
        el.height = Math.round(h * d)
      }
      g.setTransform(d, 0, 0, d, 0, 0)
      g.clearRect(0, 0, w, h)
      g.fillStyle = 'rgb(255 255 255 / .17)'
      const n = 48
      for (let i = 0; i < n; i++) {
        const v = levels.value.bands[i]!
        const x = xOf(32 * 500 ** ((i + 0.5) / n)) * w
        const bar = Math.max(1, v * (h - 6))
        g.beginPath()
        g.roundRect(x - w / n / 3.4, h - bar, w / n / 1.7, bar, 3)
        g.fill()
      }
    }
    paint()
    // Ohne laufenden Ton bleibt die Anzeige still.
    if (!playing) return
    return ticker.add(paint, { fps: 60, decorative: true })
  }, [view, playing])

  const remember = useCallback(() => setUndo((u) => [...u.slice(-19), { bands, preset: eqPreset, mode: bandMode }]), [bands, eqPreset, bandMode])
  if (!audio) return null

  const apply = (next: Band[], preset: string) => {
    set({ eqPreset: preset })
    setAudio({ bands: next })
  }
  const glide = (to: Band[], preset: string) => {
    tween.current?.()
    const from = bands
    set({ eqPreset: preset })
    if (isReduced()) return setAudio({ bands: to, eqEnabled: true })
    let start = -1
    tween.current = ticker.add((now) => {
      if (start < 0) start = now
      const u = clamp((now - start) / 200)
      setAudio({ bands: mixBands(from, to, 1 - (1 - u) ** 3), eqEnabled: true })
      if (u >= 1) {
        tween.current?.()
        tween.current = null
      }
    })
  }
  const choose = (id: string) => {
    remember()
    const own = eqCustom.find((p) => `c:${p.name}` === id)
    if (own) {
      set({ bandMode: own.pro ? 'pro' : 'basic' })
      glide(own.bands, id)
    } else glide(presetBands(id, bandMode), id)
  }
  const change = (i: number, patch: Partial<Band>) => apply(bands.map((b, k) => (k === i ? { ...b, ...patch, gain: clamp(patch.gain ?? b.gain, -range, range) } : b)), 'own')
  const start = (e: PointerEvent, i: number) => {
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    ;(e.currentTarget as HTMLElement).focus()
    remember()
    tween.current?.()
    drag.current = { i, y: e.clientY, gain: bands[i]!.gain, x: e.clientX, freq: bands[i]!.freq }
    setActive(i)
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    const el = box.current
    if (!d || !el) return
    const gain = d.gain - ((e.clientY - d.y) / el.clientHeight) * range * 2
    const freq = pro ? clamp(freqAt(xOf(d.freq) + (e.clientX - d.x) / el.clientWidth), 20, 18000) : d.freq
    change(d.i, { gain: Math.round(gain * 10) / 10, freq: Math.round(freq) })
  }
  const keys = (e: KeyboardEvent, i: number) => {
    const b = bands[i]!
    const step = { ArrowUp: 0.5, ArrowDown: -0.5 }[e.key]
    if (step) {
      e.preventDefault()
      change(i, { gain: b.gain + step })
    } else if (pro && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault()
      change(i, { freq: Math.round(clamp(b.freq * (e.key === 'ArrowRight' ? 1.06 : 1 / 1.06), 20, 18000)) })
    } else if (e.key === 'Delete' || e.key === '0') change(i, { gain: 0 })
  }

  const y = (g: number) => 50 - (clamp(g, -range, range) / range) * 50
  const line = Array.from({ length: 121 }, (_, i) => {
    const x = i / 120
    return `${i ? 'L' : 'M'}${(x * 100).toFixed(2)} ${y(audio.eqEnabled ? response(bands, freqAt(x)) : 0).toFixed(2)}`
  }).join('')
  const pre = audio.autoPreamp && audio.eqEnabled ? preamp(bands) : 0
  const sel = active !== null ? bands[active] : null
  const names = [...EQ_PRESETS.map((p) => ({ value: p.id, label: t(p.name), group: p.hard ? t('Techno, Hard und House') : t('Allgemein') })), ...eqCustom.map((p) => ({ value: `c:${p.name}`, label: p.name, group: t('Eigene') })), ...(eqPreset === 'own' ? [{ value: 'own', label: t('Eigene Einstellung') }] : [])]

  return (
    <>
    {(foreign || !local) && !audio.external && <p className="sheet !py-3" role="note">{t('Equalizer und Effekte wirken nur auf lokale Musik. Den Ton von Spotify erreicht die Kurve nur über „Für den ganzen PC“ weiter unten.')}</p>}
    <div className="sheet !py-5">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="h2">{t('Equalizer')}</h3>
        <span className="sub flex items-center gap-1.5"><MonitorSpeaker size={14} aria-hidden /> {device || t('Systemstandard')}</span>
        <span className="ml-auto flex items-center gap-3">
          <Segment label={t('Modus')} value={bandMode} onChange={(m) => { remember(); set({ bandMode: m }); glide(m === 'pro' ? PRO_DEFAULT.map((b) => ({ ...b, gain: Math.round(response(bands, b.freq) * 2) / 2 })) : basic([60, 150, 400, 1000, 2400, 15000].map((f) => clamp(Math.round(response(bands, f) * 2) / 2, -6, 6))), 'own') }} options={[{ value: 'basic', label: 'Basic' }, { value: 'pro', label: 'Pro' }]} />
          <Switch label={t('Equalizer einschalten')} checked={audio.eqEnabled} onChange={(v) => setAudio({ eqEnabled: v, bands })} />
        </span>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Select className="!w-[230px]" label={t('Preset')} value={eqPreset} onChange={choose} options={names} />
        <IconButton label={t('Als Preset sichern')} onClick={() => setNaming('')}><Plus size={18} /></IconButton>
        {eqPreset.startsWith('c:') && <IconButton label={t('Preset löschen')} onClick={() => set({ eqCustom: eqCustom.filter((p) => `c:${p.name}` !== eqPreset), eqPreset: 'own' })}><Trash2 size={16} /></IconButton>}
        <span className="ml-auto flex items-center gap-1.5">
          <IconButton label={t('Rückgängig')} disabled={!undo.length} onClick={() => { const u = undo.at(-1)!; setUndo(undo.slice(0, -1)); set({ bandMode: u.mode }); glide(u.bands, u.preset) }}><Undo2 size={18} /></IconButton>
          <button type="button" className="btn btn-small press" onClick={() => choose('flat')}>{t('Zurücksetzen')}</button>
        </span>
      </div>
      {naming !== null && (
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); const name = naming.trim(); if (!name) return; set({ eqCustom: [...eqCustom.filter((p) => p.name !== name), { name, pro, bands }], eqPreset: `c:${name}` }); setNaming(null) }}>
          <input autoFocus className="field" aria-label={t('Name des Presets')} placeholder={t('Name des Presets')} value={naming} maxLength={32} onChange={(e) => setNaming(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setNaming(null) } }} />
          <button type="submit" className="btn press" disabled={!naming.trim()}>{t('Sichern')}</button>
        </form>
      )}
      <div className="mt-4 flex h-5 text-[0.75rem] text-soft tnum">
        <span className="w-9">dB</span>
        <span className="relative flex-1">{bands.map((b, i) => <span key={i} className="absolute -translate-x-1/2 font-semibold text-ink" style={{ left: `${xOf(b.freq) * 100}%`, opacity: pro && active !== i ? 0 : 1 }}>{db(b.gain)}</span>)}</span>
      </div>
      <div className="flex">
        <span className="flex w-9 flex-col justify-between py-1.5 text-[0.75rem] text-faint tnum"><span>+{range}</span><span>0</span><span>−{range}</span></span>
        <div ref={box} className="eq flex-1" style={{ opacity: audio.eqEnabled ? 1 : 0.5 }}>
          {view === 'spectrum' && <canvas ref={canvas} aria-hidden />}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            {[0, 50, 100].map((v) => <path key={v} d={`M0 ${v}H100`} stroke="#fff" strokeOpacity=".14" vectorEffect="non-scaling-stroke" />)}
            <path d={`${line}L100 100L0 100Z`} fill="var(--action)" fillOpacity={view === 'response' ? 0.24 : 0.14} />
            <path d={line} fill="none" stroke="color-mix(in srgb, var(--action) 80%, white)" strokeWidth="2.2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          </svg>
          {bands.map((b, i) => (
            <button
              key={i}
              type="button"
              className="eq-knob"
              data-active={active === i}
              style={{ left: `${xOf(b.freq) * 100}%`, top: `${y(b.gain)}%`, cursor: 'ns-resize' }}
              role="slider"
              aria-label={t('{x} Hertz', { x: Math.round(b.freq) })}
              aria-valuemin={-range}
              aria-valuemax={range}
              aria-valuenow={b.gain}
              aria-valuetext={`${db(b.gain)} dB`}
              onPointerDown={(e) => start(e, i)}
              onPointerMove={move}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
              onFocus={() => setActive(i)}
              onKeyDown={(e) => keys(e, i)}
              onDoubleClick={() => change(i, { gain: 0 })}
            />
          ))}
        </div>
      </div>
      <div className="flex pt-1.5 text-[0.75rem] text-soft tnum"><span className="w-9">Hz</span><span className="relative h-4 flex-1">{(pro ? [30, 100, 300, 1000, 3000, 10000] : bands.map((b) => b.freq)).map((f) => <span key={f} className="absolute -translate-x-1/2" style={{ left: `${xOf(f) * 100}%` }}>{hz(f)}</span>)}</span></div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="sub">{t('Ziehen zum Einstellen, Doppelklick setzt auf 0 dB')}</p>
        <Segment label={t('Anzeige')} value={view} onChange={setView} options={[{ value: 'response', label: t('Frequenzgang') }, { value: 'spectrum', label: t('Spektrum') }]} />
      </div>
      {pro && sel && active !== null && (
        <div className="mt-4 grid grid-cols-3 gap-4 rounded-2xl bg-black/20 p-4">
          {([[t('Frequenz'), `${hz(sel.freq)} Hz`, xOf(sel.freq), 0, 1, 0.002, (v: number) => ({ freq: Math.round(freqAt(v)) })], [t('Verstärkung'), `${db(sel.gain)} dB`, sel.gain, -12, 12, 0.1, (v: number) => ({ gain: v })], [t('Filtergüte'), number(sel.q, 2), sel.q, 0.3, 8, 0.05, (v: number) => ({ q: v })]] as const).map(([label, text, value, min, max, step, to]) => (
            <div key={label}><p className="mb-1 flex justify-between text-[0.75rem]"><span className="text-soft">{label}</span><span className="font-semibold tnum">{text}</span></p><Slider label={label} text={text} value={value} min={min} max={max} step={step} onChange={(v) => change(active, to(v))} /></div>
          ))}
        </div>
      )}
      <div className="mt-2">
        <div className="setting"><span className="flex items-center gap-3"><span className="font-semibold">{t('Automatischer Vorverstärker')}</span><span className="text-soft tnum">{db(Math.round(pre * 10) / 10)} dB</span></span><Switch label={t('Automatischer Vorverstärker')} checked={audio.autoPreamp} onChange={(v) => setAudio({ autoPreamp: v })} /></div>
        <div className="setting"><span><span className="block font-semibold">{t('Limiter')}</span><span className="sub">{t('Fängt Spitzen ab, bevor sie verzerren.')}</span></span><Switch label={t('Limiter')} checked={audio.limiter} onChange={(v) => setAudio({ limiter: v })} /></div>
        <WholePc on={audio.external} />
        <div className="setting">
          <span><span className="block font-semibold">{t('Effekt')}</span><span className="sub">{t({ none: 'Kein Effekt aktiv', hall: 'Weicher Raum mit Nachklang', wide: 'Breitere Stereobasis', tape: 'Begrenzter Frequenzgang, leichte Sättigung', night: 'Leises lauter, Lautes leiser', festival: 'Druck im Bass, harter Kick, breite Anlage' }[audio.effect])}</span></span>
          <Select<Effect> className="!w-[170px]" label={t('Effekt')} value={audio.effect} onChange={(effect) => setAudio({ effect })} options={[{ value: 'none', label: t('Ohne') }, { value: 'festival', label: t('Festival') }, { value: 'hall', label: t('Raum') }, { value: 'wide', label: t('Weite') }, { value: 'tape', label: t('Kassette') }, { value: 'night', label: t('Nachtmodus') }]} />
        </div>
        {audio.effect !== 'none' && <div className="setting"><span className="font-semibold">{t('Stärke')}</span><span className="w-[170px]"><Slider label={t('Stärke des Effekts')} value={audio.effectAmount} min={0} max={1} step={0.01} text={`${Math.round(audio.effectAmount * 100)} %`} onChange={(v) => setAudio({ effectAmount: v })} /></span></div>}
      </div>
    </div>
    </>
  )
}
