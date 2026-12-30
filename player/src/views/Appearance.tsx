import { Download, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Segment, Select, Switch } from '@/components/ui'
import { CINEMA } from '@/cinema/modes'
import { api, message } from '@/lib/api'
import { contrast, isHex, PRESETS } from '@/lib/color'
import { SceneRenderer } from '@/lib/gl'
import { t } from '@/lib/i18n'
import { resolvePalette } from '@/lib/theme'
import { LOOKS, lookName } from '@/looks'
import { pickFile, saveText } from '@/shell/import'
import { useCurrentTrack } from '@/state/session'
import { DEFAULTS, exportTheme, importTheme, plain, THEME_KEYS, useSettings, type Settings } from '@/state/settings'
import { toast } from '@/state/toast'
import { useUi } from '@/state/ui'
import { FxEditor, Range, Setting } from './Settings'

const pct = (v: number) => `${Math.round(v * 100)} %`

const THEMES: { id: string; name: string; note: string; patch: Partial<Settings> }[] = [
  { id: 'glass', name: 'Liquid Glass', note: 'Durchgehende Farbfläche, schwebende Leiste', patch: { mode: 'glass', opacity: 0.65, blur: 24, glow: 0.5, radius: 1, performance: 'auto', autoColor: true } },
  { id: 'classic', name: 'Classic', note: 'Fast schwarz, engere Ecken, feste Leiste', patch: { mode: 'classic', glow: 0, radius: 1, performance: 'auto', autoColor: false, palette: 'petrol' } },
  { id: 'oled', name: 'OLED Schwarz', note: 'Reines Schwarz, deckende Flächen', patch: { mode: 'oled', glow: 0.35, performance: 'auto', autoColor: true } },
  { id: 'performance', name: 'Performance', note: 'Ohne Unschärfe, reduzierte Szenen', patch: { mode: 'glass', blur: 0, glow: 0.2, particles: 0.2, opacity: 0.92, performance: 'on' } },
]

function Preview({ s }: { s: Partial<Settings> }) {
  const p = resolvePalette({ ...DEFAULTS, ...s, accent: null, ground: null }, null)
  const flat = s.mode !== 'glass'
  return (
    <span style={{ background: flat ? p.ground : `radial-gradient(90% 100% at 20% 15%, ${p.light}, transparent 70%), radial-gradient(80% 90% at 85% 10%, ${p.second}, transparent), ${p.ground}` }}>
      <i className="absolute top-[6%] bottom-[6%] left-[4%] w-[22%]" style={{ background: 'rgb(12 13 23 / .55)', borderRadius: flat ? 3 : 8 }} />
      <i className="absolute top-[12%] right-[5%] left-[31%] h-[30%]" style={{ background: 'rgb(0 0 0 / .4)', borderRadius: flat ? 3 : 8 }} />
      <i className="absolute h-[15%]" style={{ background: 'rgb(8 9 16 / .85)', left: flat ? 0 : '31%', right: flat ? 0 : '5%', bottom: flat ? 0 : '6%', borderRadius: flat ? 0 : 99 }} />
      <i className="absolute h-[6%] w-[6%] rounded-full" style={{ background: p.action, left: flat ? '47%' : '65%', bottom: flat ? '5%' : '10.5%' }} />
    </span>
  )
}

/** Eine gemeinsame Zeichenfläche rendert die Vorschaubilder nacheinander, nur ein GPU-Kontext nötig. */
function useLookThumbs() {
  const [urls, setUrls] = useState<Record<string, string>>({})
  const palette = useSettings((s) => s.palette)
  useEffect(() => {
    let gone = false
    const c = document.createElement('canvas')
    Object.assign(c.style, { position: 'fixed', left: '-999px', width: '240px', height: '150px' })
    document.body.append(c)
    const r = new SceneRenderer(c)
    r.still = true
    const run = async () => {
      for (const l of LOOKS) {
        if (gone || !r.supported) break
        r.setCover({ x: 84, y: 78, size: l.shape === 'vinyl' ? 90 : 88 })
        r.show(l.id, l.glsl)
        // Ohne Überblendung aus der vorherigen Szene.
        r.draw(1000)
        r.draw(1000)
        const url = c.toDataURL('image/webp', 0.8)
        setUrls((u) => ({ ...u, [l.id]: url }))
        await new Promise((f) => setTimeout(f, 12))
      }
      r.dispose()
      c.remove()
    }
    const id = setTimeout(() => void run(), 60)
    return () => {
      gone = true
      clearTimeout(id)
      if (c.isConnected) {
        r.dispose()
        c.remove()
      }
    }
  }, [palette])
  return urls
}

function ColorField({ label, value, fallback, onChange, against }: { label: string; value: string | null; fallback: string; onChange: (v: string | null) => void; against?: string }) {
  const [text, setText] = useState(value ?? '')
  const last = useRef(value)
  if (last.current !== value) {
    last.current = value
    if (text.toLowerCase() !== (value ?? '')) setText(value ?? '')
  }
  const low = value && against ? contrast(value, against) < 3 : false
  return (
    <Setting title={label} text={low ? t('Wenig Abstand zum Hintergrund. Für Text wird die Farbe automatisch aufgehellt.') : undefined}>
      <span className="flex items-center gap-2">
        <input type="color" aria-label={label} value={value ?? fallback} onChange={(e) => onChange(e.target.value)} className="h-10 w-12 cursor-pointer rounded-lg border-0 bg-transparent p-0" />
        <input className="field !w-[110px] tnum" aria-label={t('{x} als Hexwert', { x: label })} value={text} placeholder={fallback} maxLength={7} onChange={(e) => { const v = e.target.value; setText(v); if (isHex(v)) onChange(v.toLowerCase()) }} />
        <button type="button" className="btn btn-small press" disabled={value === null} onClick={() => onChange(null)}>{t('Aus Palette')}</button>
      </span>
    </Setting>
  )
}

export function Appearance() {
  const s = useSettings()
  const { set } = s
  const thumbs = useLookThumbs()
  const track = useCurrentTrack()
  const { setStage } = useUi.getState()
  const base = PRESETS[s.palette] ?? PRESETS.violett!
  const active = s.performance === 'on' ? 'performance' : s.mode
  const undoable = (patch: Partial<Settings>, text: string) => {
    const old = Object.fromEntries((Object.keys(patch) as (keyof Settings)[]).map((k) => [k, s[k]])) as Partial<Settings>
    set(patch)
    toast({ text, action: { label: t('Rückgängig'), run: () => set(old) } })
  }
  const load = async () => {
    const path = await pickFile(['json'], 'Theme')
    if (!path) return
    try {
      const next = importTheme(await api.readFile(path), plain(useSettings.getState()))
      undoable(Object.fromEntries(THEME_KEYS.map((k) => [k, next[k]])) as Partial<Settings>, t('Theme übernommen'))
    } catch (e) {
      toast({ text: t(message(e)), tone: 'error' })
    }
  }
  return (
    <>
      <div className="look-grid mb-5 !grid-cols-[repeat(auto-fill,minmax(140px,1fr))]" role="radiogroup" aria-label={t('Darstellungsmodus')}>
        {THEMES.map((x) => <button key={x.id} type="button" className="look-tile press" role="radio" aria-checked={active === x.id} onClick={() => undoable(x.patch, t('„{x}“ aktiv', { x: t(x.name) }))}><Preview s={{ palette: s.palette, ...x.patch }} /><span className="mt-2 block font-semibold">{t(x.name)}</span><span className="sub block">{t(x.note)}</span></button>)}
      </div>

      <div className="sheet">
        <h3 className="h2 pt-3">{t('Farben')}</h3>
        <Setting title={t('Palette')} stack>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('Palette')}>
            {Object.entries(PRESETS).map(([id, p]) => <button key={id} type="button" role="radio" aria-checked={s.palette === id} className="press flex h-11 items-center gap-2.5 rounded-full bg-tile pr-4 pl-2 text-[0.8125rem] font-semibold" style={{ boxShadow: s.palette === id ? `0 0 0 2px ${p.action}` : undefined }} onClick={() => set({ palette: id, accent: null, ground: null })}><i className="h-7 w-7 rounded-full" style={{ background: `conic-gradient(${p.light} 0 40%, ${p.second} 0 72%, ${p.action} 0)` }} />{t(p.name)}</button>)}
          </div>
        </Setting>
        <Setting title={t('Farben aus dem Cover')} text={t('Beim Titelwechsel blendet die Lichtstimmung über. Bei Graustufen bleibt deine Palette. Eigene Farben haben Vorrang.')}><Switch label={t('Farben aus dem Cover')} checked={s.autoColor} onChange={(autoColor) => set({ autoColor })} /></Setting>
        <ColorField label={t('Akzentfarbe')} value={s.accent} fallback={base.action} against={s.ground ?? base.ground} onChange={(accent) => set({ accent })} />
        <ColorField label={t('Hintergrundfarbe')} value={s.ground} fallback={base.ground} onChange={(ground) => set({ ground })} />
      </div>

      <div className="sheet">
        <h3 className="h2 pt-3">{t('Material')}</h3>
        <Range title={t('Deckkraft der Flächen')} value={s.opacity} min={0.2} max={1} step={0.01} show={pct} onChange={(opacity) => set({ opacity })} />
        <Range title={t('Unschärfe')} value={s.blur} min={0} max={48} step={1} show={(v) => `${v} px`} onChange={(blur) => set({ blur })} />
        <Range title={t('Leuchten')} value={s.glow} min={0} max={1} step={0.01} show={pct} onChange={(glow) => set({ glow })} />
        <Range title={t('Rundungen')} value={s.radius} min={0} max={1.5} step={0.05} show={pct} onChange={(radius) => set({ radius })} />
        <Range title={t('Breite der Seitenleiste')} value={s.sidebarWidth} min={232} max={360} step={4} show={(v) => `${v} px`} onChange={(sidebarWidth) => set({ sidebarWidth })} />
      </div>

      <div className="sheet">
        <h3 className="h2 pt-3">{t('Schrift')}</h3>
        <Setting title={t('Schriftart')}><Select className="!w-[230px]" label={t('Schriftart')} value={s.font} onChange={(font) => set({ font })} options={[{ value: 'inter', label: 'Inter' }, { value: 'system', label: t('Systemschrift') }, { value: 'serif', label: 'Source Serif 4' }, { value: 'legible', label: 'Atkinson Hyperlegible' }]} /></Setting>
        <Range title={t('Schriftgröße')} value={s.fontScale} min={0.85} max={1.35} step={0.05} show={pct} onChange={(fontScale) => set({ fontScale })} />
      </div>

      <div className="sheet">
        <h3 className="h2 pt-3">{t('Bewegung')}</h3>
        <Range title={t('Tempo der Animationen')} value={s.motionSpeed} min={0.5} max={2} step={0.05} show={(v) => `${v.toFixed(2).replace('.', ',')}×`} onChange={(motionSpeed) => set({ motionSpeed })} />
        <Range title={t('Partikeldichte')} value={s.particles} min={0} max={1} step={0.01} show={pct} onChange={(particles) => set({ particles })} />
      </div>

      <div className="mt-7 mb-3 flex items-center justify-between gap-3"><h3 className="h2">{t('Player-Design')}</h3><button type="button" className="btn btn-small press" disabled={!track} onClick={() => setStage('player')}>{t('Im Player ansehen')}</button></div>
      <div className="look-grid" role="radiogroup" aria-label={t('Player-Design')}>
        {LOOKS.map((l) => (
          <button key={l.id} type="button" className="look-tile press" role="radio" aria-checked={s.look === l.id} onClick={() => set({ look: l.id })}>
            <span>{thumbs[l.id] ? <img src={thumbs[l.id]} alt="" width={240} height={150} className="h-full w-full object-cover" /> : <i className="skeleton absolute inset-0" />}<i className="absolute top-[24%] left-[17%] aspect-square h-[56%] bg-white/85" style={{ borderRadius: l.shape === 'square' ? 6 : '50%', boxShadow: l.shape === 'vinyl' ? '0 0 0 13px #111' : undefined, transform: l.shape === 'vinyl' ? 'scale(.52)' : undefined }} /></span>
            <span className="mt-2 block font-semibold">{lookName(l)}</span><span className="sub line-clamp-2 block">{t(l.note)}</span>
          </button>
        ))}
      </div>

      <div className="mt-7 mb-3 flex items-center justify-between gap-3"><h3 className="h2">{t('Kinomodus')}</h3><button type="button" className="btn btn-small press" disabled={!track} onClick={() => setStage('cinema')}>{t('Im Kino ansehen')}</button></div>
      <div className="grid gap-2 min-[700px]:grid-cols-2" role="radiogroup" aria-label={t('Kinomodus')}>
        {CINEMA.map((m, i) => <button key={m.id} type="button" role="radio" aria-checked={s.cinema === m.id} className="press grid grid-cols-[34px_1fr] items-center rounded-2xl bg-tile px-4 py-2.5 text-left hover:bg-tile-hover" style={{ boxShadow: s.cinema === m.id ? '0 0 0 2px var(--action)' : undefined }} onClick={() => set({ cinema: m.id })}><span className="text-faint tnum">{i + 1}</span><span><span className="block font-semibold">{t(m.name)}</span><span className="sub block">{t(m.note)}</span></span></button>)}
      </div>

      <div className="sheet mt-7"><h3 className="h2 pt-3">{t('Textanimation')}</h3><FxEditor field="lyricsFx" /></div>

      <div className="sheet">
        <Setting title={t('Theme als Datei')} text={t('Enthält Farben, Material, Schrift, Bewegung, Design und Texteffekte. Persönliche Daten sind nicht dabei.')}>
          <span className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-small press" onClick={() => void saveText(exportTheme(plain(useSettings.getState()), 'Mein Theme'), 'remixtify-theme.json', 'json').then((ok) => ok && toast({ text: t('Theme gespeichert') }), (e) => toast({ text: message(e), tone: 'error' }))}><Download size={15} aria-hidden /> {t('Exportieren')}</button>
            <button type="button" className="btn btn-small press" onClick={() => void load()}><Upload size={15} aria-hidden /> {t('Importieren')}</button>
          </span>
        </Setting>
        <Setting title={t('Auslieferungszustand')}><button type="button" className="btn btn-small press" onClick={() => undoable(Object.fromEntries(THEME_KEYS.map((k) => [k, DEFAULTS[k]])) as Partial<Settings>, t('Darstellung zurückgesetzt'))}>{t('Zurücksetzen')}</button></Setting>
        <Setting title={t('Transparenz und Unschärfe abschalten')}><Segment label={t('Transparenz')} value={s.reduceTransparency ? 'off' : 'on'} onChange={(v) => set({ reduceTransparency: v === 'off' })} options={[{ value: 'on', label: t('Transparent') }, { value: 'off', label: t('Deckend') }]} /></Setting>
      </div>
    </>
  )
}
