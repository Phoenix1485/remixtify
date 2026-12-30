import { ImagePlus, Plus, Trash2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Cover } from '@/components/Cover'
import { openSpotify } from '@/components/SpotifyParts'
import { Field, IconButton, Segment, Select } from '@/components/ui'
import { api } from '@/lib/api'
import { count } from '@/lib/format'
import { t } from '@/lib/i18n'
import { cleanRules, evaluate, FIELDS, fieldOf, newRule, OPS, SORTS, TEMPLATES, type Rule, type Rules } from '@/lib/smart'
import type { Playlist, TagPatch, Track } from '@/lib/types'
import { pickFile } from '@/shell/import'
import { useLibrary } from '@/state/library'
import { plain, useSettings } from '@/state/settings'
import { createSpotifyPlaylist } from '@/state/spotify'
import { toast } from '@/state/toast'
import { useUi } from '@/state/ui'
import { Buttons, Problem, useSubmit } from './form'

export function RemoteForm({ tracks, close }: { tracks: Track[]; close: () => void }) {
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const { error, busy, submit } = useSubmit(async () => {
    const made = await createSpotifyPlaylist(name.trim(), text.trim(), tracks)
    const open = () => openSpotify(`playlist:${made.id}`)
    if (tracks.length) toast({ text: t('„{x}“ angelegt', { x: name.trim() }), action: { label: t('Öffnen'), run: open } })
    else open()
  }, close)
  return (
    <form onSubmit={(e) => void submit(e)}>
      <Field label={t('Name')}>{(id) => <input id={id} className="field" autoFocus value={name} maxLength={100} placeholder={t('Zum Beispiel: Heimweg')} onChange={(e) => setName(e.target.value)} />}</Field>
      <Field label={t('Beschreibung')}>{(id) => <textarea id={id} className="field" rows={2} value={text} maxLength={300} onChange={(e) => setText(e.target.value)} />}</Field>
      <Problem text={error && t(error)} />
      <Buttons close={close} busy={busy} disabled={!name.trim()} label={t('Anlegen')} />
    </form>
  )
}

function RuleRow({ rule, onChange, onRemove }: { rule: Rule; onChange: (r: Rule) => void; onRemove: () => void }) {
  const f = fieldOf(rule.field)
  const ops = OPS[f.kind]
  const unit = 'unit' in f ? f.unit : undefined
  const input = (key: 'value' | 'to', label: string, wide?: boolean) => (
    <input className={`field ${wide ? 'min-w-0 flex-1' : '!w-[84px]'}`} aria-label={`${t(f.name)}: ${label}`} placeholder={label} value={rule[key]} maxLength={80} inputMode={wide ? undefined : 'decimal'} list={rule.field === 'genre' ? 'genres' : undefined} onChange={(e) => onChange({ ...rule, [key]: e.target.value })} />
  )
  return (
    <div className="flex flex-wrap items-center gap-2 py-1.5" role="group" aria-label={t('Regel: {x}', { x: t(f.name) })}>
      <Select className="!w-[158px]" label={t('Eigenschaft')} value={rule.field} onChange={(id) => onChange(newRule(id))} options={FIELDS.map((x) => ({ value: x.id, label: t(x.name) }))} />
      {ops.length > 1 ? <Select className="!w-[196px]" label={t('Bedingung')} value={rule.op} onChange={(op) => onChange({ ...rule, op })} options={ops.map((o) => ({ value: o.id, label: t(o.name) }))} /> : <span className="text-soft">{t(ops[0]!.name)}</span>}
      {f.kind === 'text' && input('value', t('Text'), true)}
      {f.kind === 'key' && input('value', t('Zum Beispiel 8A'), true)}
      {f.kind === 'days' && input('value', t('Tage'))}
      {f.kind === 'range' && <>{input('value', t('von'))}<span className="text-soft">{t('und')}</span>{input('to', t('bis'))}{unit && <span className="sub">{t(unit)}</span>}</>}
      <IconButton label={t('Regel entfernen')} className="ml-auto" onClick={onRemove}><X size={16} aria-hidden /></IconButton>
    </div>
  )
}

export function SmartForm({ playlist, close }: { playlist: Playlist | null; close: () => void }) {
  const { music, heard } = useLibrary()
  const [name, setName] = useState(playlist?.name ?? '')
  const [rules, setRules] = useState<Rules>(() => (playlist ? cleanRules(playlist.rules) : { match: 'all', rules: [newRule('genre')], sort: 'added', limit: 100 }))
  const [limit, setLimit] = useState(String(rules.limit || ''))
  const genres = useMemo(() => [...new Set(music.flatMap((x) => x.genre ?? []))].sort(), [music])
  const hits = useMemo(() => evaluate(rules, music, heard), [rules, music, heard])
  const patch = (p: Partial<Rules>) => setRules((r) => ({ ...r, ...p }))
  const { error, busy, submit } = useSubmit(async () => {
    if (playlist) {
      await api.setPlaylistRules(playlist.id, rules)
      if (name.trim() !== playlist.name) await api.updatePlaylist({ ...playlist, name })
    } else useUi.getState().go('playlist', String(await api.createPlaylist(name, [], null, rules)))
  }, close)
  return (
    <form onSubmit={(e) => void submit(e)}>
      {!playlist && (
        <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label={t('Vorlagen')}>
          {TEMPLATES.map((x) => <button key={x.name} type="button" className="chip press" onClick={() => { setName(t(x.name)); setRules(x.rules); setLimit(String(x.rules.limit)) }}>{t(x.name)}</button>)}
        </div>
      )}
      <Field label={t('Name')}>{(id) => <input id={id} className="field" autoFocus value={name} maxLength={80} placeholder={t('Zum Beispiel: Heimweg')} onChange={(e) => setName(e.target.value)} />}</Field>
      <div className="mb-1 flex flex-wrap items-center gap-3"><span className="text-[0.8125rem] font-semibold">{t('Titel aufnehmen, wenn')}</span><Segment label={t('Verknüpfung')} value={rules.match} onChange={(match) => patch({ match })} options={[{ value: 'all', label: t('alles zutrifft') }, { value: 'any', label: t('eines zutrifft') }]} /></div>
      <div className="mb-2">
        {rules.rules.map((r, i) => <RuleRow key={i} rule={r} onChange={(x) => patch({ rules: rules.rules.map((y, j) => (i === j ? x : y)) })} onRemove={() => patch({ rules: rules.rules.filter((_, j) => i !== j) })} />)}
        <button type="button" className="btn btn-small press mt-1.5" disabled={rules.rules.length >= 20} onClick={() => patch({ rules: [...rules.rules, newRule('bpm')] })}><Plus size={15} aria-hidden /> {t('Regel hinzufügen')}</button>
      </div>
      <datalist id="genres">{genres.map((g) => <option key={g} value={g} />)}</datalist>
      <div className="flex flex-wrap items-end gap-4 pt-2">
        <div><span className="mb-1.5 block text-[0.8125rem] font-semibold">{t('Reihenfolge')}</span><Select className="!w-[230px]" label={t('Reihenfolge')} value={rules.sort} onChange={(sort) => patch({ sort })} options={SORTS.map((s) => ({ value: s.id, label: t(s.name) }))} /></div>
        <label className="block"><span className="mb-1.5 block text-[0.8125rem] font-semibold">{t('Höchstens')}</span><input className="field !w-[110px]" inputMode="numeric" value={limit} placeholder={t('Alle')} onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 4); setLimit(v); patch({ limit: Math.min(1000, Number(v)) }) }} /></label>
        <p className="ml-auto pb-2.5 text-soft" role="status">{hits.length ? t('Trifft gerade auf {n} zu.', { n: count(hits.length, 'Titel', 'Titel') }) : t('Trifft gerade auf nichts zu.')}</p>
      </div>
      <Problem text={error} />
      <Buttons close={close} busy={busy} disabled={!name.trim()} label={playlist ? t('Speichern') : t('Anlegen')} />
    </form>
  )
}

const TAGS = [
  { key: 'title', name: 'Titel', one: true }, { key: 'artist', name: 'Interpret' }, { key: 'album', name: 'Album' }, { key: 'albumArtist', name: 'Album-Interpret' },
  { key: 'genre', name: 'Genre' }, { key: 'year', name: 'Jahr', short: true }, { key: 'trackNo', name: 'Titelnummer', short: true, one: true }, { key: 'discNo', name: 'CD-Nummer', short: true },
] as const satisfies readonly { key: keyof TagPatch; name: string; one?: boolean; short?: boolean }[]

export function TagForm({ tracks, close }: { tracks: Track[]; close: () => void }) {
  const single = tracks.length === 1
  const fields = TAGS.filter((x) => single || !('one' in x))
  // Unterschiede bleiben sichtbar und unangetastet, solange niemand etwas einträgt.
  const [start] = useState(() => Object.fromEntries(fields.map(({ key }) => {
    const all = new Set(tracks.map((x) => String(x[key] ?? '')))
    return [key, all.size === 1 ? [...all][0]! : null]
  })) as Partial<Record<keyof TagPatch, string | null>>)
  const [form, setForm] = useState<TagPatch>({})
  const [cover, setCover] = useState<string | null>(null)
  const covers = new Set(tracks.map((x) => x.cover))
  const shown = cover === null ? (covers.size === 1 ? tracks[0]!.cover : null) : cover || null
  const { error, busy, submit } = useSubmit(async () => {
    const failed = await api.writeTags(tracks.map((x) => x.id), form, cover)
    if (failed.length) throw new Error(failed.length === 1 ? failed[0]! : t('{n} nicht geändert. {x}', { n: count(failed.length, 'Titel', 'Titel'), x: failed[0]! }))
    toast({ text: t('Tags gespeichert') })
  }, close)
  const pick = async () => {
    const path = await pickFile(['jpg', 'jpeg', 'png', 'webp'], 'Cover')
    if (path) setCover(await api.coverFromFile(path))
  }
  const oops = (e: unknown) => void toast({ text: String(e), tone: 'error' })
  return (
    <form onSubmit={(e) => void submit(e)}>
      <div className="mb-4 flex items-center gap-4">
        <Cover id={shown} name={tracks[0]!.album} size={192} className="h-24 w-24 shrink-0" />
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-small press" onClick={() => void pick().catch(oops)}><ImagePlus size={15} aria-hidden /> {t('Cover wählen')}</button>
          {(shown || covers.size > 1) && <button type="button" className="btn btn-small press" onClick={() => setCover('')}><Trash2 size={15} aria-hidden /> {t('Cover entfernen')}</button>}
        </div>
      </div>
      <div className="grid grid-cols-6 gap-x-3">
        {fields.map((f) => (
          <div key={f.key} className={'short' in f ? 'col-span-2' : single && f.key === 'title' ? 'col-span-6' : 'col-span-3'}>
            <Field label={t(f.name)}>{(id) => <input id={id} className="field" value={form[f.key] ?? start[f.key] ?? ''} placeholder={start[f.key] === null ? t('Verschieden') : ''} maxLength={300} inputMode={'short' in f ? 'numeric' : undefined} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />}</Field>
          </div>
        ))}
      </div>
      <Problem text={error} />
      <Buttons close={close} busy={busy} disabled={!Object.keys(form).length && cover === null} label={t('In die Dateien schreiben')} />
    </form>
  )
}

export function CloseForm({ close }: { close: () => void }) {
  const [keep, setKeep] = useState(true)
  const choose = async (background: 'stay' | 'quit') => {
    if (keep) {
      useSettings.getState().set({ background })
      // Beim Beenden bliebe für das verzögerte Speichern keine Zeit mehr.
      await api.saveSettings(plain(useSettings.getState())).catch(() => {})
    }
    close()
    await (background === 'stay' ? api.hideWindow() : api.quit())
  }
  return (
    <>
      <label className="flex items-center gap-2.5 text-soft"><input type="checkbox" className="h-4 w-4" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> {t('Nicht mehr fragen')}</label>
      <div className="mt-5 flex justify-end gap-2.5"><button type="button" className="btn press" onClick={() => void choose('quit')}>{t('Beenden')}</button><button type="button" className="btn btn-primary press" autoFocus onClick={() => void choose('stay')}>{t('Weiterspielen')}</button></div>
    </>
  )
}
