// Sammelt alle Textschlüssel aus dem Quellcode. Ohne Argument prüft das Skript, ob Englisch vollständig ist.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const src = fileURLToPath(new URL('../src/', import.meta.url))
const files = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(d, e.name)) : /\.tsx?$/.test(e.name) && !/test|en\.ts/.test(e.name) ? [join(d, e.name)] : []))

export function keys() {
  const out = new Set()
  for (const f of files(src)) {
    const s = readFileSync(f, 'utf8')
    for (const m of s.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)) out.add(m[1])
    for (const m of s.matchAll(/\bcount\([^']*?'([^']+)', '([^']+)'\)/g)) out.add(m[1]).add(m[2])
    // Texte in Tabellen, die erst beim Zeichnen übersetzt werden.
    if (/looks[\\/]index|cinema[\\/]modes|lib[\\/](mix|eq|color|smart)|state[\\/]shortcuts|overlays[\\/]ListDialogs|views[\\/](Settings|Appearance|home-sections)/.test(f)) {
      for (const m of s.matchAll(/\b(?:name|note|label): '([^']+)'/g)) out.add(m[1])
      for (const m of s.matchAll(/look\('[^']+', '([^']+)', '([^']+)'/g)) out.add(m[1]).add(m[2])
    }
    if (/Settings\.tsx/.test(f)) {
      for (const m of s.matchAll(/\['([^']+)', '([^']+)'\]/g)) out.add(m[1]).add(m[2])
      for (const m of s.matchAll(/names: \{([^}]+)\}/g)) for (const x of m[1].matchAll(/: '([^']+)'/g)) out.add(x[1])
    }
    if (/Equalizer\.tsx/.test(f)) for (const m of s.matchAll(/t\(\{([^}]+)\}/g)) for (const x of m[1].matchAll(/: '([^']+)'/g)) out.add(x[1])
    if (/QuickSearch\.tsx/.test(f)) for (const m of s.matchAll(/\['\w+', '([^']+)'\]/g)) out.add(m[1])
    if (/Dialogs\.tsx/.test(f)) for (const m of s.matchAll(/TITLES = \{([^}]+)\}/g)) for (const x of m[1].matchAll(/: '([^']+)'/g)) out.add(x[1])
    if (/Details\.tsx/.test(f)) for (const m of s.matchAll(/SOURCES = \{([^}]+)\}/g)) for (const x of m[1].matchAll(/: '([^']+)'/g)) out.add(x[1])
    if (/smart\.ts/.test(f)) for (const m of s.matchAll(/unit: '([^']+)'/g)) out.add(m[1])
    if (/shortcuts\.ts/.test(f)) for (const m of s.matchAll(/NAMES[^{]*\{([^}]+)\}/g)) for (const x of m[1].matchAll(/: '([^']+)'/g)) out.add(x[1])
    if (/settings-index\.ts/.test(f)) for (const m of s.matchAll(/\['\w+', '([^']+)', \[([^\]]+)\]\]/g)) for (const x of [m[1], ...[...m[2].matchAll(/'([^']+)'/g)].map((y) => y[1])]) out.add(x)
    if (/Stuck\.tsx/.test(f)) for (const m of s.matchAll(/hint: '([^']+)'/g)) out.add(m[1])
    if (/Home\.tsx/.test(f)) for (const m of s.matchAll(/return '(Gut[^']+)'/g)) out.add(m[1])
  }
  for (const r of ['Komposition', 'Text', 'Produktion', 'Mitwirkung', 'Mischung', 'Remix', 'Leitung', 'Label', 'Klangerzeugung']) out.add(r)
  // Meldungen aus update.rs, die die Oberfläche übersetzt.
  const rust = readFileSync(join(src, '../src-tauri/src/update.rs'), 'utf8')
  for (const m of rust.matchAll(/(?:explain|Err)\("([^"]+)"/g)) out.add(m[1])
  // Gründe, warum sich eine globale Taste nicht belegen ließ.
  for (const m of readFileSync(join(src, '../src-tauri/src/shortcuts.rs'), 'utf8').matchAll(/fail\("([^"]+)"/g)) out.add(m[1])
  const CODE = /^(audioEffects|bandMode|basic|eqPreset|error|fps|localPlayback|lyrics|mixing|performance|statistics|syncedVisuals)$/
  return [...out].filter((k) => /\p{L}/u.test(k) && !CODE.test(k)).sort((a, b) => a.localeCompare(b, 'de'))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const have = new Set([...readFileSync(join(src, 'lib/en.ts'), 'utf8').matchAll(/^ {2}(?:'((?:[^'\\]|\\.)*)'|"([^"]*)"|([\p{L}\d_]+)):/gmu)].map((m) => m[1] ?? m[2] ?? m[3]))
  const missing = keys().filter((k) => !have.has(k))
  if (process.argv[2] === '--list') console.log(missing.join('\n'))
  else {
    console.log(missing.length ? `${missing.length} Texte ohne Englisch:\n${missing.join('\n')}` : `Alle ${keys().length} Texte haben eine englische Fassung.`)
    process.exitCode = missing.length ? 1 : 0
  }
}
