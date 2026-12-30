// Bildschirmfotos für den Vergleich mit den Referenzen. Aufruf: node tests/e2e/shots.mjs <Ziel> [Filter]
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { launch } from './app.mjs'

const [, , out = 'test-results/shots', only] = process.argv
mkdirSync(out, { recursive: true })
const app = await launch()
const { page } = app
await app.size(1280, 800)
const want = (n) => !only || new RegExp(only).test(n)
const shot = async (n, wait = 700) => {
  if (!want(n)) return
  await page.waitForTimeout(wait)
  await page.screenshot({ path: join(out, `${n}.png`) })
}
const L = (f, a) => page.evaluate(f, a)
await app.play('Scherbenlicht', 76)
const LOOKS = ['vinyl', 'blackhole', 'galaxy', 'liquid', 'neon', 'fire', 'aurora', 'deepsea', 'rain', 'snow', 'dunes', 'ink', 'silk', 'prism', 'contours', 'glasswork', 'kaleido', 'waveform', 'spectrum', 'magnet', 'storm', 'embers', 'forest', 'city', 'hologram', 'crystal', 'sonar', 'blocks', 'paper', 'lava']
const CINEMA = ['covers', 'magazine', 'video', 'stage', 'focus', 'spotlight', 'cards', 'ambient', 'disc', 'orbit', 'flight', 'clock', 'tunnel', 'messages']
const TRACKS = ['Scherbenlicht', 'Nachtfähre', 'Bokeh', 'Ocker', 'Signalrot', 'Letzte Linie']
const go = (view, id) => L(([v, i]) => window.__remixtify.useUi.getState().go(v, i), [view, id])
const stage = (s) => L((x) => window.__remixtify.useUi.getState().setStage(x), s)

await shot('home', 1200)
if (want('home-classic')) {
  await L(() => window.__remixtify.useSettings.getState().set({ mode: 'classic', autoColor: false, palette: 'petrol' }))
  await shot('home-classic')
  await L(() => window.__remixtify.useSettings.getState().set({ mode: 'glass', autoColor: true, palette: 'violett' }))
}
for (const [v, id] of [['liked'], ['library'], ['history'], ['local'], ['settings', 'klang'], ['settings', 'darstellung'], ['settings', 'texte'], ['settings', 'leistung'], ['search'], ['podcasts'], ['books'], ['profile'], ['spotify'], ['artist', 'Mira West']]) {
  const n = `view-${v}${id ? `-${id.replace(/ /g, '')}` : ''}`
  if (!want(n)) continue
  await go(v, id)
  await shot(n, v === 'settings' ? 2200 : 800)
}
if (want('view-playlist')) { await L(() => { const U = window.__remixtify; U.useUi.getState().go('playlist', String(U.useLibrary.getState().playlists[0].id)) }); await shot('view-playlist') }
if (want('view-album')) { await L(() => { const U = window.__remixtify; U.useUi.getState().go('album', [...U.useLibrary.getState().albums.keys()].find((k) => k.includes('Mosaik'))) }); await shot('view-album') }
if (want('view-track')) { await L(() => { const U = window.__remixtify; U.useUi.getState().go('track', String(U.useSession.getState().trackId)) }); await shot('view-track') }
if (want('view-results')) { await go('search'); await L(() => window.__remixtify.useUi.getState().remember({ q: 'nacht' })); await shot('view-results') }
await go('home')
if (want('queue')) { await L(() => window.__remixtify.useUi.getState().setPanel('queue')); await shot('queue'); await L(() => window.__remixtify.useUi.getState().setPanel(null)) }
if (want('quick')) { await page.keyboard.press('Control+k'); await page.waitForSelector('.quick input'); await page.keyboard.type('sch'); await shot('quick'); await page.keyboard.press('Escape'); await page.waitForTimeout(200) }
if (want('mix')) { await L(() => { const U = window.__remixtify; const m = U.useLibrary.getState().music; const id = (t) => m.find((x) => x.title === t).id; U.useUi.setState({ mixPair: [id('Scherbenlicht'), id('Glashaus')] }); U.useUi.getState().setOverlay('mix') }); await page.waitForFunction(() => window.__remixtify.useLibrary.getState().music.slice(0, 6).every((x) => x.analysed), null, { timeout: 60000 }).catch(() => {}); await shot('mix', 1500); await L(() => window.__remixtify.useUi.getState().setOverlay(null)) }
if (want('recap')) { await L(() => window.__remixtify.useUi.getState().setOverlay('recap')); await shot('recap'); await L(() => window.__remixtify.useUi.getState().setOverlay(null)) }
if (LOOKS.some((l) => want(`look-${l}`))) {
  await stage('player')
  await page.waitForTimeout(700)
  for (const [i, l] of LOOKS.entries()) {
    if (!want(`look-${l}`)) continue
    await app.play(TRACKS[i % TRACKS.length], 60)
    await L((x) => window.__remixtify.useSettings.getState().set({ look: x }), l)
    await shot(`look-${l}`, 1500)
  }
}
if (want('lyrics')) { await app.play('Nachtfähre', 49.2); await stage('lyrics'); await shot('lyrics', 1200) }
if (CINEMA.some((l) => want(`cinema-${l}`))) {
  const T = ['Scherbenlicht', 'Nachtfähre', 'Nachtfähre', 'Kiosk am Kanal', 'Nachtfähre', 'Scherbenlicht', 'Kiosk am Kanal', 'Nachtfähre', 'Ocker', 'Scherbenlicht', 'Nachtfähre', 'Scherbenlicht', 'Kiosk am Kanal', 'Ocker']
  await stage('cinema')
  for (const [i, c] of CINEMA.entries()) {
    if (!want(`cinema-${c}`)) continue
    await app.play(T[i], T[i] === 'Nachtfähre' ? 44.2 : T[i] === 'Scherbenlicht' ? 53.5 : T[i] === 'Ocker' ? 51.5 : 37.8)
    await L((x) => window.__remixtify.useSettings.getState().set({ cinema: x }), c)
    await page.waitForTimeout(2700)
    await L(() => document.querySelector('.cinema')?.setAttribute('data-idle', 'true'))
    await shot(`cinema-${c}`, 100)
  }
}
console.log('Start bis bedienbar:', Math.round(app.ready), 'ms; Fehler:', app.errors.length ? app.errors.slice(0, 10) : 'keine')
await app.close()
