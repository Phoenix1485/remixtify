// Wechselt wiederholt Ansichten, Designs und Kinomodi und prüft, ob JS-Heap, DOM oder Listener wachsen.
import { launch } from '../tests/e2e/app.mjs'
const app = await launch()
const { page, context } = app
await app.size(1280, 800)
await app.play('Nachtfähre', 5)
const cdp = await context.newCDPSession(page)
await cdp.send('Performance.enable')
const read = async () => {
  await cdp.send('HeapProfiler.collectGarbage')
  await page.waitForTimeout(400)
  await cdp.send('HeapProfiler.collectGarbage')
  const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]))
  const u = await page.evaluate(() => window.__remixtify.api.usage())
  return { heapMB: +(m.JSHeapUsedSize / 1e6).toFixed(1), nodes: m.Nodes, listeners: m.JSEventListeners, webviewMB: Math.round(u.webviewBytes / 1e6), rustMB: Math.round(u.appBytes / 1e6) }
}
const round = () =>
  page.evaluate(async () => {
    const L = window.__remixtify
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    for (const v of ['library', 'liked', 'settings', 'search', 'home']) { L.useUi.getState().go(v); await wait(130) }
    for (const s of ['player', 'lyrics', 'cinema']) { L.useUi.getState().setStage(s); await wait(200) }
    for (const c of ['orbit', 'video', 'covers']) { L.useSettings.getState().set({ cinema: c }); await wait(260) }
    for (const k of ['fire', 'vinyl', 'galaxy']) { L.useSettings.getState().set({ look: k }); await wait(60) }
    L.useUi.getState().setStage('none')
    await wait(480)
  })
for (let i = 0; i < 6; i++) await round()
console.log('nach  6 Runden', await read())
for (let i = 0; i < 9; i++) await round()
console.log('nach 15 Runden', await read())
for (let i = 0; i < 9; i++) await round()
console.log('nach 24 Runden', await read())
await app.close()
