// Schreibt die Versionsdatei, die installierte Apps über GitHub Pages abfragen.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const [version, sig, url, out] = process.argv.slice(2)
if (!out) throw new Error('Aufruf: node scripts/latest.mjs <Version> <Signaturdatei> <Download-URL> <Ziel>')
const notes = execFileSync('git', ['log', '-1', '--format=%s'], { encoding: 'utf8' }).trim()
const signature = readFileSync(sig, 'utf8').trim()
writeFileSync(out, `${JSON.stringify({ version, notes, pub_date: new Date().toISOString(), platforms: { 'windows-x86_64': { signature, url } } }, null, 2)}\n`)
