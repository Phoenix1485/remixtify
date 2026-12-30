// Startet die echte Desktopanwendung und steuert sie über das DevTools-Protokoll der WebView.
// Ton läuft in eine stumme Senke, das Fenster liegt außerhalb des sichtbaren Bereichs.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { constants, setPriority, tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const root = fileURLToPath(new URL('../../', import.meta.url))
const exe = process.platform === 'win32' ? 'remixtify.exe' : 'remixtify'

export function binary() {
  const list = [process.env.REMIXTIFY_EXE, join(root, 'src-tauri/target/release', exe), join(root, 'src-tauri/target/debug', exe)]
  const hit = list.find((p) => p && existsSync(p))
  if (!hit) throw new Error('Keine gebaute App gefunden. Zuerst `npm run app:build` ausführen.')
  return hit
}

const freePort = () =>
  new Promise((resolve) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address()
      s.close(() => resolve(port))
    })
  })

export async function launch({ data = mkdtempSync(join(tmpdir(), 'remixtify-')), args = '', audio = 'null', onboard = true, env = {} } = {}) {
  const port = await freePort()
  const started = performance.now()
  const child = spawn(binary(), [], {
    env: {
      ...process.env,
      ...env,
      REMIXTIFY_DATA: data,
      REMIXTIFY_AUDIO: audio,
      REMIXTIFY_TEST: '1',
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port} --disable-features=CalculateNativeWinOcclusion ${args}`,
    },
    stdio: 'ignore',
  })
  try { setPriority(child.pid, constants.priority.PRIORITY_BELOW_NORMAL) } catch { /* Prozess schon beendet */ }
  let browser
  for (let i = 0; i < 150; i++) {
    try {
      browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`)
      break
    } catch {
      if (child.exitCode !== null) throw new Error(`App beendet mit ${child.exitCode}`)
      await new Promise((r) => setTimeout(r, 100))
    }
  }
  if (!browser) throw new Error('Keine Verbindung zur WebView')
  const context = browser.contexts()[0]
  const page = context.pages()[0] ?? (await context.waitForEvent('page'))
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.waitForFunction(() => window.__remixtify?.useLibrary.getState().loaded, null, { timeout: 20000 })
  await page.waitForSelector('.app')
  const ready = performance.now() - started
  // Ein Testfenster darf nie auf einem echten Bildschirm liegen.
  const at = await page.evaluate(() => window.__TAURI_INTERNALS__.invoke('plugin:window|outer_position', { label: 'main' }))
  if (at.x > -9000) {
    child.kill()
    throw new Error(`Testfenster liegt sichtbar bei ${at.x}, ${at.y}`)
  }
  if (onboard) {
    await page.evaluate(async () => {
      const L = window.__remixtify
      if (L.useSettings.getState().onboarded) return
      await L.api.demo(true)
      L.useSettings.getState().set({ onboarded: true, name: 'Testname' })
    })
    await page.waitForFunction(() => window.__remixtify.useLibrary.getState().tracks.length > 0)
  }
  const close = async ({ keep = false } = {}) => {
    const done = new Promise((r) => child.once('exit', r))
    await page.evaluate(() => window.__TAURI_INTERNALS__.invoke('plugin:window|close', { label: 'main' })).catch(() => {})
    await Promise.race([done, new Promise((r) => setTimeout(r, 4000))])
    if (child.exitCode === null) child.kill()
    await browser.close().catch(() => {})
    if (!keep) for (let i = 0; i < 10; i++) try { rmSync(data, { recursive: true, force: true }); break } catch { await new Promise((r) => setTimeout(r, 300)) }
  }
  /** Setzt die Größe der Zeichenfläche unabhängig vom Monitor. */
  const size = async (width, height, scale = 1) => {
    const cdp = await context.newCDPSession(page)
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false })
    await page.waitForTimeout(120)
  }
  /** Startet einen Demotitel an einer Stelle und wartet, bis er läuft. */
  const play = async (title, at = 0, { paused = false } = {}) => {
    await page.evaluate(([title]) => {
      const L = window.__remixtify
      const lib = L.useLibrary.getState()
      const i = lib.music.findIndex((x) => x.title === title)
      L.player.play({ kind: 'album', id: 'test', title: lib.music[i].album }, lib.music, i)
    }, [title])
    await page.waitForFunction((t) => { const L = window.__remixtify; const s = L.useSession.getState(); return s.playing && L.useLibrary.getState().byId.get(s.trackId)?.title === t }, title)
    if (at) {
      await page.evaluate((ms) => window.__remixtify.api.transport('seek', ms), at * 1000)
      await page.waitForFunction((ms) => Math.abs(window.__remixtify.clock.now() - ms) < 1500, at * 1000)
    }
    if (paused) {
      await page.evaluate(() => window.__remixtify.api.transport('pause'))
      await page.waitForFunction(() => !window.__remixtify.useSession.getState().playing)
    }
  }
  return { page, context, errors, close, size, play, data, ready, pid: child.pid, child }
}
