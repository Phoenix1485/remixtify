// Misst die gebaute App: Start, Arbeitsspeicher, Prozessor, Grafikeinheit, Bildzeiten.
// Aufruf: npm run bench [-- --json datei] [-- --real]   (--real nutzt das echte Audiogerät, Lautstärke 0)
import { execFile } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { cpus, release, totalmem } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { basename, join } from 'node:path'
import { binary, launch } from '../tests/e2e/app.mjs'

const real = process.argv.includes('--real')
const file = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null
const mb = (n) => Math.round(n / 1e6)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

/** Auslastung der 3D-Einheit durch die Prozesse der App, in Prozent. */
const gpu = (seconds) =>
  new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve(null)
    const ps = `$ids=@(Get-CimInstance Win32_Process | ? {$_.ProcessId -eq ${app.pid} -or $_.ParentProcessId -eq ${app.pid}} | % ProcessId);$ids+=@(Get-CimInstance Win32_Process | ? {$ids -contains $_.ParentProcessId} | % ProcessId);$c=(Get-Counter '\\GPU Engine(*engtype_3D)\\Utilization Percentage' -SampleInterval 1 -MaxSamples ${seconds} -ErrorAction SilentlyContinue).CounterSamples | ? {$n=$_.InstanceName; ($ids | ? {$n -like "pid_$($_)_*"}).Count -gt 0};if($c){[math]::Round((($c | Measure-Object CookedValue -Sum).Sum)/${seconds},2)}else{0}`
    execFile('powershell', ['-NoProfile', '-Command', ps], { timeout: 25000 }, (e, out) => resolve(e ? null : Number(String(out).trim().replace(',', '.'))))
  })

const frames = (page, ms) =>
  page.evaluate(
    (ms) =>
      new Promise((done) => {
        const f = []
        let last = 0
        const end = performance.now() + ms
        const step = (now) => {
          if (last) f.push(now - last)
          last = now
          if (now < end) requestAnimationFrame(step)
          else {
            f.sort((a, b) => a - b)
            const at = (p) => f[Math.min(f.length - 1, Math.floor(f.length * p))]
            done({ fps: Math.round(1000 / (f.reduce((a, b) => a + b, 0) / f.length)), p50: +at(0.5).toFixed(1), p95: +at(0.95).toFixed(1), p99: +at(0.99).toFixed(1) })
          }
        }
        requestAnimationFrame(step)
      }),
    ms,
  )

const starts = []
for (let i = 0; i < 3; i++) {
  const a = await launch({ audio: real ? 'device' : 'null' })
  const inner = await a.page.evaluate(() => window.__remixtify.api.boot().then(() => performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd))
  starts.push({ ready: Math.round(a.ready), dom: Math.round(inner) })
  if (i < 2) await a.close()
  else globalThis.app = a
}
const app = globalThis.app
const { page } = app
await app.size(1280, 800)
await page.evaluate(() => window.__remixtify.api.setVolume(0, false))
const rows = []
const L = (f, a) => page.evaluate(f, a)
async function sample(name, { fps = true, seconds = 4 } = {}) {
  await wait(1200)
  await L(() => window.__remixtify.api.usage())
  const [g, f] = await Promise.all([gpu(seconds), fps ? frames(page, seconds * 1000) : wait(seconds * 1000).then(() => null)])
  const u = await L(() => window.__remixtify.api.usage())
  const row = { name, app: mb(u.appBytes), webview: mb(u.webviewBytes), cpu: +u.cpu.toFixed(2), gpu: g, ...(f ?? {}) }
  rows.push(row)
  console.log(row)
}
// Die Titelanalyse soll nicht in die Leerlaufwerte laufen.
await page.waitForFunction(() => window.__remixtify.useLibrary.getState().music.every((x) => x.analysed), null, { timeout: 120000 })
await sample('Start, nichts läuft')
await app.play('Nachtfähre', 20)
await sample('Startseite, Musik läuft')
await L(() => window.__remixtify.useUi.getState().setStage('player'))
for (const look of ['vinyl', 'galaxy', 'liquid', 'fire']) {
  await L((x) => window.__remixtify.useSettings.getState().set({ look: x }), look)
  await sample(`Player ${look}`, { seconds: 3 })
}
await L(() => window.__remixtify.useSettings.getState().set({ performance: 'on', look: 'galaxy' }))
await sample('Player galaxy, Performance-Modus', { seconds: 3 })
await L(() => window.__remixtify.useSettings.getState().set({ performance: 'off' }))
await L(() => window.__remixtify.useUi.getState().setStage('lyrics'))
await sample('Textansicht', { seconds: 3 })
await L(() => { window.__remixtify.useSettings.getState().set({ cinema: 'flight' }); window.__remixtify.useUi.getState().setStage('cinema') })
await sample('Kino Flug', { seconds: 3 })
await L(() => window.__remixtify.useUi.getState().setStage('none'))
await L(() => window.__TAURI_INTERNALS__.invoke('plugin:window|minimize', { label: 'main' }))
await wait(4000)
await sample('Minimiert, Musik läuft', { fps: false })
await app.close({ keep: true })

const N = 10000
const db = new DatabaseSync(join(app.data, 'remixtify.db'))
db.exec('BEGIN')
const q = db.prepare("INSERT INTO tracks(uri,source,kind,title,artist,album,album_artist,genre,year,track_no,duration_ms,added_at,analysed,missing) VALUES(?, 'local','music',?,?,?,?,?,?,?,200000,?,1,0)")
for (let i = 0; i < N; i++) q.run(`C:/bench/${i}.mp3`, `Titel ${i}`, `Interpret ${i % 400}`, `Album ${i % 900}`, `Interpret ${i % 400}`, ['House', 'Jazz', 'Folk', 'Pop'][i % 4], 1980 + (i % 45), i % 12, i)
db.exec('COMMIT')
db.close()
const big = await launch({ data: app.data })
await big.size(1280, 800)
const search = await big.page.evaluate(async () => {
  const L = window.__remixtify
  L.useUi.getState().go('search')
  await new Promise((r) => setTimeout(r, 300))
  const t = performance.now()
  L.useUi.getState().remember({ q: 'titel 99' })
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  return Math.round(performance.now() - t)
})
await big.page.evaluate(() => window.__remixtify.useUi.getState().go('local'))
await wait(600)
await big.page.evaluate(() => { const p = document.querySelector('.page:not(.page-out)'); let y = 0; const id = setInterval(() => { y += 160; p.scrollTop = y; if (y > 60000) clearInterval(id) }, 16) })
const scroll = await frames(big.page, 3000)
const u = await big.page.evaluate(() => window.__remixtify.api.usage())
const large = { tracks: N, ready: Math.round(big.ready), search, scroll, app: mb(u.appBytes), webview: mb(u.webviewBytes), dom: await big.page.evaluate(() => document.querySelectorAll('.track-row').length) }
console.log(large)
await big.close()
const out = { date: new Date().toISOString(), binary: basename(binary()), cpu: cpus()[0].model, cores: cpus().length, ram: mb(totalmem()), os: release(), audio: real ? 'Gerät' : 'stumme Senke', starts, rows, large }
console.log('Start:', starts)
if (file) writeFileSync(file, JSON.stringify(out, null, 2))
