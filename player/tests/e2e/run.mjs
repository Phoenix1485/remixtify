// End-to-End-Tests gegen die echte Desktopanwendung. Aufruf: npm run test:e2e [-- Gruppe ...]
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { launch } from './app.mjs'

/** Bilder zur Sichtkontrolle, nur wenn SHOTS einen Ordner nennt. */
const photo = async (page, name) => {
  if (!process.env.SHOTS) return
  await page.waitForTimeout(700)
  await page.screenshot({ path: join(process.env.SHOTS, `${name}.png`) })
}

const results = []
const test = async (name, fn) => {
  const t = performance.now()
  try {
    await fn()
    results.push({ name, ok: true })
    console.log(`  ok    ${name} (${Math.round(performance.now() - t)} ms)`)
  } catch (e) {
    results.push({ name, ok: false })
    console.log(`  FEHLT ${name}\n        ${String(e?.message ?? e).split('\n').slice(0, 6).join('\n        ')}`)
  }
}
const ev = (page, f, a) => page.evaluate(f, a)
const until = (page, f, a, timeout = 8000) => page.waitForFunction(f, a, { timeout })
const stage = (page, s) => ev(page, (x) => window.__remixtify.useUi.getState().setStage(x), s)
const go = (page, view, id) => ev(page, ([v, i]) => window.__remixtify.useUi.getState().go(v, i), [view, id])
const set = (page, patch) => ev(page, (p) => window.__remixtify.useSettings.getState().set(p), patch)
/** Knöpfe der Leiste dürfen sich in keiner Breite überlagern, auch nicht mit breiter Seitenleiste und laufendem Timer. */
const barFits = async (app) => {
  const { page } = app
  await ev(page, () => window.__remixtify.player.timer({ kind: 'until', endsAt: Date.now() + 3600000 }))
  await page.getByRole('button', { name: 'Timer abbrechen' }).first().waitFor()
  const bad = []
  for (const sidebarWidth of [288, 360]) {
    await set(page, { sidebarWidth })
    for (const w of [760, 900, 1024, 1099, 1100, 1180, 1280, 1366, 1440, 1920]) {
      await app.size(w, 800)
      await page.waitForTimeout(150)
      bad.push(...(await ev(page, ([w, side]) => {
        const bar = document.querySelector('.playbar')
        const frame = bar.getBoundingClientRect()
        const all = [...bar.querySelectorAll('button, .seek, .slider')].map((e) => ({ name: e.getAttribute('aria-label') ?? (e.textContent || e.className), r: e.getBoundingClientRect() })).filter((x) => x.r.width && x.r.height)
        const out = all.filter((x) => x.r.right > frame.right || x.r.left < frame.left).map((x) => `${w}/${side}: ${x.name} ragt heraus`)
        all.forEach((a, i) => all.slice(i + 1).forEach((b) => {
          const [x, y] = [Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)]
          if (x > 1 && y > 1) out.push(`${w}/${side}: ${a.name} auf ${b.name}`)
        }))
        const title = bar.querySelector('.font-semibold').getBoundingClientRect().width
        if (title < 40) out.push(`${w}/${side}: Titel nur ${Math.round(title)} px breit`)
        return out
      }, [w, sidebarWidth])))
    }
  }
  await set(page, { sidebarWidth: 288 })
  await app.size(1280, 800)
  await ev(page, () => window.__remixtify.player.timer(null))
  assert.deepEqual(bad, [])
}
/** Fehler, die nicht aus der App stammen, sondern aus dem Testaufbau. */
const clean = (app) => assert.deepEqual(app.errors, [])

const groups = {
  async uebergaenge() {
    const app = await launch()
    const { page } = app
    await app.size(1280, 800)
    await app.play('Nachtfähre', 30)
    await test('Geometrie der Hauptansicht bei 1280 × 800', async () => {
      const box = async (sel) => page.locator(sel).first().boundingBox()
      const near = (b, want, tol = 6) => Object.entries(want).forEach(([k, v]) => assert.ok(Math.abs(b[k] - v) <= tol, `${k}: ${b[k]} statt ${v}`))
      near(await box('.sidebar'), { x: 8, y: 8, width: 288, height: 784 })
      near(await box('.hero'), { x: 316, y: 62, width: 944, height: 144 }, 12)
      near(await box('.playbar'), { x: 306, y: 720, width: 966, height: 72 })
    })
    await test('Player und Text treffen die Referenzmaße', async () => {
      await stage(page, 'player')
      await until(page, () => !window.__remixtify.flight.flying && window.__remixtify.flight.active === 'player')
      const p = await page.locator('[data-slot="player"]').boundingBox()
      assert.ok(Math.abs(p.x - 122) < 8 && Math.abs(p.y - 132) < 8 && Math.abs(p.width - 574) < 3, JSON.stringify(p))
      await stage(page, 'lyrics')
      await until(page, () => !window.__remixtify.flight.flying && window.__remixtify.flight.active === 'lyrics')
      const l = await page.locator('[data-slot="lyrics"]').boundingBox()
      assert.ok(Math.abs(l.x - 20) < 3 && Math.abs(l.y - 96) < 3 && Math.abs(l.width - 380) < 3, JSON.stringify(l))
      await stage(page, 'none')
      await until(page, () => !window.__remixtify.flight.flying)
    })
    await test('Angehaltener Flug zeigt bei 0, 25, 50, 75 und 100 % genau ein Cover', async () => {
      for (const [from, to] of [['none', 'player'], ['player', 'lyrics'], ['lyrics', 'cinema'], ['cinema', 'none']]) {
        for (const u of [0, 0.25, 0.5, 0.75]) {
          const n = await ev(page, async ([from, to, u]) => {
            const L = window.__remixtify
            const ui = L.useUi.getState()
            L.flight.frozen = null
            ui.setStage(from)
            for (let i = 0; i < 120 && (L.flight.flying || i < 3); i++) await new Promise((r) => setTimeout(r, 16))
            L.flight.frozen = u
            ui.setStage(to)
            await new Promise((r) => setTimeout(r, 90))
            const seen = [...document.querySelectorAll('[data-slot]')].filter((e) => getComputedStyle(e).visibility === 'visible').length
            const fly = getComputedStyle(document.querySelector('.flyer')).visibility === 'visible' ? 1 : 0
            L.flight.frozen = null
            return { n: L.flight.visibleCount(), dom: seen + fly }
          }, [from, to, u])
          assert.deepEqual(n, { n: 1, dom: 1 }, `${from} → ${to} bei ${u}`)
        }
      }
    })
    await test('Zehn schnelle Richtungswechsel hinterlassen keine Kopien', async () => {
      const n = await ev(page, async () => {
        const L = window.__remixtify
        const order = ['player', 'lyrics', 'player', 'none', 'player', 'cinema', 'lyrics', 'none', 'cinema', 'player']
        const counts = []
        for (const s of order) {
          L.useUi.getState().setStage(s)
          await new Promise((r) => setTimeout(r, 70))
          counts.push(L.flight.visibleCount())
        }
        await new Promise((r) => setTimeout(r, 900))
        return { counts, end: L.flight.visibleCount(), active: L.flight.active, flying: L.flight.flying }
      })
      assert.ok(n.counts.every((c) => c === 1), JSON.stringify(n))
      assert.deepEqual([n.end, n.active, n.flying], [1, 'player', false])
    })
    await test('Ansichtswechsel setzt die Wiedergabe nicht zurück', async () => {
      const at = () => ev(page, () => [window.__remixtify.clock.now(), performance.now()])
      const [a, t0] = await at()
      for (const s of ['lyrics', 'cinema', 'none', 'player']) { await stage(page, s); await page.waitForTimeout(150) }
      const [b, t1] = await at()
      assert.ok(Math.abs(b - a - (t1 - t0)) < 120, `${Math.round(b - a)} ms Musik in ${Math.round(t1 - t0)} ms`)
    })
    await test('Escape geht vom Kino Schritt für Schritt zurück', async () => {
      await stage(page, 'player'); await stage(page, 'lyrics'); await stage(page, 'cinema')
      await page.waitForTimeout(500)
      const seen = []
      for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(120); seen.push(await ev(page, () => window.__remixtify.useUi.getState().stage)) }
      assert.deepEqual(seen, ['lyrics', 'player', 'none'])
    })
    await test('Reduzierte Bewegung wechselt ohne Flug', async () => {
      await set(page, { reducedMotion: 'on' })
      await page.waitForTimeout(100)
      await stage(page, 'player')
      await page.waitForTimeout(60)
      assert.equal(await ev(page, () => window.__remixtify.flight.flying), false)
      await stage(page, 'none')
      await set(page, { reducedMotion: 'system' })
    })
    await test('Palette folgt schnellen Titelwechseln', async () => {
      await app.play('Signalrot'); await app.play('Bokeh'); await app.play('Ocker')
      await page.waitForTimeout(500)
      const [shown, want] = await ev(page, async () => {
        const L = window.__remixtify
        const x = L.useLibrary.getState().byId.get(L.useSession.getState().trackId)
        return [document.documentElement.style.getPropertyValue('--light'), (await L.api.palette(x.cover)).light]
      })
      assert.equal(shown, want)
    })
    await test('Keine Fehler in der Konsole', () => clean(app))
    await app.close()
  },

  async text() {
    const app = await launch()
    const { page } = app
    await app.size(1280, 800)
    const words = await ev(page, async () => {
      const L = window.__remixtify
      const x = L.useLibrary.getState().music.find((t) => t.title === 'Nachtfähre')
      return (await L.api.lyrics(x.id)).lines
    })
    const line = words[5]
    const w = line.words[2]
    await test('Halbe Wortzeit füllt die halbe Wortbreite', async () => {
      await app.play('Nachtfähre', 5, { paused: true })
      await stage(page, 'lyrics')
      await ev(page, (ms) => window.__remixtify.api.transport('seek', ms), Math.round((w.startMs + w.endMs) / 2))
      await page.waitForTimeout(500)
      const clip = await ev(page, () => [...document.querySelectorAll('.lyric[data-active="true"] .wt')].map((e) => e.style.clipPath))
      const right = parseFloat(/calc\(([\d.]+)%/.exec(clip[2])?.[1])
      assert.ok(Math.abs(right - 50) < 2, clip.join(' | '))
      assert.ok(clip[1].includes('0%') && clip[3].includes('100%'))
    })
    await test('Aktive Zeile steht in der Mitte, Sprünge wirken in beide Richtungen', async () => {
      for (const i of [10, 2, 7]) {
        await ev(page, (ms) => window.__remixtify.api.transport('seek', ms), words[i].startMs + 40)
        await page.waitForTimeout(650)
        const r = await ev(page, () => { const a = document.querySelector('.lyric[data-active="true"]'); const b = document.querySelector('.lyrics').getBoundingClientRect(); const c = a.getBoundingClientRect(); return { text: a.querySelector('.sr').textContent, off: c.top + c.height / 2 - (b.top + b.height / 2) } })
        assert.equal(r.text, words[i].text)
        assert.ok(Math.abs(r.off) < 4, `${r.off}px neben der Mitte`)
      }
    })
    await test('Eigenes Scrollen löst die Zentrierung, die Taste stellt sie wieder her', async () => {
      await page.mouse.move(850, 400)
      await page.mouse.wheel(0, 500)
      await page.waitForSelector('.lyric-back[data-show="true"]')
      await page.click('.lyric-back')
      await page.waitForTimeout(600)
      assert.equal(await page.locator('.lyric-back').getAttribute('data-show'), 'false')
    })
    await test('Klick auf eine Zeile springt an ihren Start', async () => {
      await page.locator('.lyric[data-d="1"]').last().click()
      await page.waitForTimeout(400)
      const [now, text] = await ev(page, () => [window.__remixtify.clock.now(), document.querySelector('.lyric[data-active="true"] .sr').textContent])
      const hit = words.find((l) => l.text === text)
      assert.ok(Math.abs(now - hit.startMs) < 120, `${now} statt ${hit.startMs}`)
    })
    await test('Alle 32 Kombinationen zeichnen ohne Fehler', async () => {
      await ev(page, () => window.__remixtify.api.transport('play'))
      let n = 0
      for (const reveal of ['line', 'jump', 'mask', 'sheen']) for (const move of ['calm', 'lift', 'grow', 'advance']) for (const ink of ['white', 'accent']) {
        await set(page, { lyricsFx: { reveal, move, ink } })
        await until(page, ([r, m, i]) => { const e = document.querySelector('.lyric .wl'); return e.dataset.reveal === r && e.dataset.move === m && e.dataset.ink === i }, [reveal, move, ink], 3000)
        n++
      }
      assert.equal(n, 32)
    })
    await test('Fehlender Text wird erklärt, eigener LRC-Text ersetzt ihn', async () => {
      await app.play('Bokeh', 5)
      await page.getByText('Kein Text zu diesem Titel').waitFor()
      await ev(page, () => { const L = window.__remixtify; return L.api.setLyrics(L.useSession.getState().trackId, { text: '[00:00.50]Eigene Zeile\n[00:00.50]Own line\n[00:40.00]Ende' }) })
      await page.locator('.lyric', { hasText: 'Eigene Zeile' }).waitFor()
      assert.equal(await page.locator('.lyric-tr').first().textContent(), 'Own line')
      await ev(page, () => { const L = window.__remixtify; return L.api.setLyrics(L.useSession.getState().trackId, { text: null }) })
    })
    await stage(page, 'cinema')
    await page.waitForSelector('.cine-scene')
    const MODES = await ev(page, () => ['covers', 'magazine', 'video', 'stage', 'focus', 'spotlight', 'cards', 'ambient', 'disc', 'orbit', 'flight', 'clock', 'tunnel', 'messages'])
    await test('Alle 14 Kinomodi mit Text, ein Cover, kein Überlauf', async () => {
      await app.play('Nachtfähre', 46)
      for (const m of MODES) {
        await set(page, { cinema: m })
        await page.waitForTimeout(620)
        const r = await ev(page, () => ({ n: window.__remixtify.flight.visibleCount(), a: window.__remixtify.flight.active, scenes: document.querySelectorAll('.cine-scene').length, x: document.documentElement.scrollWidth > innerWidth }))
        assert.deepEqual(r, { n: 1, a: `cinema:${m}`, scenes: 1, x: false }, m)
      }
    })
    await test('Moduswechsel während die Kinoansicht lädt lässt das Cover nicht verschwinden', async () => {
      await stage(page, 'player')
      await page.waitForTimeout(900)
      await ev(page, () => { const L = window.__remixtify; L.useSettings.getState().set({ cinema: 'orbit' }); L.useUi.getState().setStage('cinema'); L.useSettings.getState().set({ cinema: 'magazine' }) })
      await page.waitForTimeout(900)
      assert.deepEqual(await ev(page, () => [window.__remixtify.flight.active, window.__remixtify.flight.visibleCount()]), ['cinema:magazine', 1])
    })
    await test('Kinomodi ohne Text zeigen Titel und Interpret', async () => {
      await app.play('Bokeh', 4)
      for (const m of MODES) {
        await set(page, { cinema: m })
        await page.waitForTimeout(180)
        assert.ok((await page.locator('.cine-scene').last().innerText()).toLowerCase().includes('bokeh') || (await page.locator('.cine-scene .sr').last().textContent()).includes('Bokeh'), m)
      }
    })
    await test('Steuerung verschwindet nach Ruhe und kommt bei Bewegung zurück', async () => {
      await page.mouse.move(400, 300)
      await page.mouse.move(420, 310)
      await page.waitForSelector('.cine-chrome[data-show="true"]')
      await page.waitForSelector('.cine-chrome[data-show="false"]', { timeout: 6000, state: 'attached' })
    })
    await test('Schmales Fenster stapelt Bild über Text', async () => {
      await app.size(390, 844)
      await page.waitForSelector('.cine-stacked')
      assert.ok(await ev(page, () => parseFloat(getComputedStyle(document.querySelector('.cine-stacked .cine-line')).fontSize) >= 22))
    })
    await test('Keine Fehler in der Konsole', () => clean(app))
    await app.close()
  },

  async bibliothek() {
    const app = await launch()
    const { page } = app
    await app.size(1280, 800)
    let pid
    await test('Playlist anlegen, sortieren, doppelte Titel verschieben, rückgängig', async () => {
      pid = await ev(page, async () => {
        const L = window.__remixtify
        const m = L.useLibrary.getState().music
        const id = (t) => m.find((x) => x.title === t).id
        return L.api.createPlaylist('E2E', [id('Bokeh'), id('Ocker'), id('Bokeh')])
      })
      await until(page, (id) => window.__remixtify.useLibrary.getState().playlists.some((p) => p.id === id), pid)
      await go(page, 'playlist', String(pid))
      await page.locator('.track-row').nth(2).waitFor()
      const order = () => ev(page, (id) => window.__remixtify.useLibrary.getState().playlists.find((p) => p.id === id).items.map((i) => i.id), pid)
      const before = await order()
      await page.locator('.track-row').nth(2).click({ position: { x: 300, y: 28 } })
      await page.keyboard.press('Alt+ArrowUp')
      await page.waitForTimeout(250)
      assert.deepEqual(await order(), [before[0], before[2], before[1]])
      await page.keyboard.press('Delete')
      await page.waitForTimeout(300)
      assert.equal((await order()).length, 2)
      await page.getByRole('button', { name: 'Rückgängig' }).click()
      await page.waitForTimeout(300)
      assert.deepEqual(await order(), [before[0], before[2], before[1]])
    })
    await test('Ziehen am Griff sortiert um', async () => {
      const order = () => ev(page, (id) => window.__remixtify.useLibrary.getState().playlists.find((p) => p.id === id).items.map((i) => i.id), pid)
      const before = await order()
      await page.locator('.track-row').first().hover()
      const g = await page.locator('.track-row .cursor-grab').first().boundingBox()
      await page.mouse.move(g.x + 6, g.y + 20)
      await page.mouse.down()
      await page.mouse.move(g.x + 6, g.y + 80, { steps: 4 })
      await page.mouse.move(g.x + 6, g.y + 136, { steps: 4 })
      await page.mouse.up()
      await page.waitForTimeout(250)
      assert.deepEqual(await order(), [before[1], before[2], before[0]])
    })
    await test('Kontextmenü per Tastatur, Anheften, Herz überall gleich', async () => {
      await page.locator('.track-row').first().focus()
      await page.keyboard.press('Shift+F10')
      await page.locator('.menu .menu-item').first().waitFor()
      await page.keyboard.press('Escape')
      await ev(page, (id) => window.__remixtify.useLibrary.getState().togglePin({ kind: 'playlist', id: String(id) }), pid)
      const id = await ev(page, () => window.__remixtify.useLibrary.getState().music.find((x) => x.title === 'Halde').id)
      await go(page, 'liked')
      await page.waitForTimeout(400)
      const n = await page.locator('.page:not(.page-out) .track-row').count()
      await ev(page, (i) => window.__remixtify.useLibrary.getState().toggleLike(i), id)
      await until(page, (n) => document.querySelectorAll('.track-row').length === n + 1, n)
    })
    await test('Schnellsuche: öffnen, wählen, einreihen, schließen', async () => {
      await page.keyboard.press('Control+k')
      await page.keyboard.type('nachtfa')
      await page.locator('.quick-row').first().waitFor()
      assert.match(await page.locator('.quick-row').first().innerText(), /Nachtf/)
      await page.keyboard.press('Control+Enter')
      await until(page, () => window.__remixtify.useSession.getState().queue.current || window.__remixtify.useSession.getState().queue.manual.length)
      await page.keyboard.press('Control+k')
      await page.locator('.quick input').waitFor()
      await page.keyboard.type('zzzz')
      await page.getByText('Kein Treffer für „zzzz“').waitFor()
      await page.keyboard.press('Escape')
      await page.locator('.quick').waitFor({ state: 'detached' })
    })
    await test('Filter und Scrollposition kommen beim Zurückgehen wieder', async () => {
      await go(page, 'library')
      await page.locator('main .chip', { hasText: 'Alben' }).click()
      await page.waitForTimeout(350)
      await page.locator('main .lib-row').nth(4).scrollIntoViewIfNeeded()
      const want = await ev(page, () => { const p = document.querySelector('.page:not(.page-out)'); p.scrollTop = 40; return p.scrollTop })
      assert.ok(want > 20)
      await page.waitForTimeout(100)
      await page.locator('main .lib-row').nth(4).click()
      await page.waitForTimeout(450)
      await page.keyboard.press('Alt+ArrowLeft')
      await page.waitForTimeout(500)
      const r = await ev(page, () => [document.querySelector('main .chip[aria-pressed="true"]')?.textContent, document.querySelector('.page:not(.page-out)').scrollTop])
      assert.equal(r[0], 'Alben')
      assert.ok(Math.abs(r[1] - want) < 3, `${r[1]} statt ${want}`)
    })
    await test('Letzte Listenzeile lässt sich ganz über die Leiste scrollen', async () => {
      await go(page, 'liked')
      await page.waitForTimeout(350)
      await ev(page, () => { const p = document.querySelector('.page:not(.page-out)'); p.scrollTop = p.scrollHeight })
      await page.waitForTimeout(200)
      const [row, bar] = [await page.locator('.track-row').last().boundingBox(), await page.locator('.playbar').boundingBox()]
      assert.ok(row.y + row.height <= bar.y, `${row.y + row.height} über ${bar.y}`)
    })
    await test('Warteschlange: gleiche Titel einzeln verschieben, leeren, rückgängig', async () => {
      await app.play('Fuge')
      await ev(page, async () => { const L = window.__remixtify; const id = L.useLibrary.getState().music.find((x) => x.title === 'Ocker').id; await L.api.enqueue([id, id], false); L.useUi.getState().setPanel('queue') })
      await until(page, () => window.__remixtify.useSession.getState().queue.manual.length >= 2)
      const q = () => ev(page, () => window.__remixtify.useSession.getState().queue.manual.map((e) => e.id))
      const a = await q()
      await page.locator('.queue [role="listitem"]').nth(a.length - 1).focus()
      await page.keyboard.press('Alt+ArrowUp')
      await page.waitForTimeout(250)
      const b = await q()
      assert.equal(b[a.length - 2], a[a.length - 1])
      await page.locator('.queue').getByRole('button', { name: 'Leeren' }).click()
      await until(page, () => window.__remixtify.useSession.getState().queue.manual.length === 0)
      await page.getByRole('button', { name: 'Rückgängig' }).last().click()
      await page.waitForTimeout(250)
      assert.deepEqual(await q(), b)
    })
    await test('Neustart behält Playlist, Pins, Warteschlange, Lautstärke und Position', async () => {
      await ev(page, () => window.__remixtify.api.setVolume(0.42, false))
      await ev(page, () => window.__remixtify.api.transport('seek', 40000))
      await page.waitForTimeout(400)
      const before = await ev(page, () => { const L = window.__remixtify; return { p: L.useLibrary.getState().playlists.find((x) => x.name === 'E2E').items, pins: L.useLibrary.getState().pins, m: L.useSession.getState().queue.manual } })
      await app.close({ keep: true })
      const again = await launch({ data: app.data })
      await until(again.page, () => window.__remixtify.clock.now() > 39000)
      const after = await ev(again.page, () => { const L = window.__remixtify; const s = L.useSession.getState(); return { p: L.useLibrary.getState().playlists.find((x) => x.name === 'E2E').items, pins: L.useLibrary.getState().pins, m: s.queue.manual, v: s.volume, playing: s.playing } })
      assert.deepEqual([after.p, after.pins, after.m], [before.p, before.pins, before.m])
      assert.equal(after.playing, false)
      assert.ok(Math.abs(after.v - 0.42) < 0.01)
      clean(again)
      await again.close()
    })
  },

  async dateien() {
    const dir = mkdtempSync(join(tmpdir(), 'remixtify-musik-'))
    const ff = (...a) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...a])
    try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }) } catch { console.log('  übersprungen: ffmpeg fehlt, es erzeugt die Testdateien'); return }
    const album = join(dir, 'Album')
    mkdirSync(album)
    mkdirSync(join(dir, 'Buch'))
    const cover = join(dir, 'c.png')
    ff('-f', 'lavfi', '-i', 'color=c=0x2255cc:s=300x300', '-frames:v', '1', cover)
    const tone = (s, f) => ['-f', 'lavfi', '-i', `sine=frequency=${f}:duration=${s}`]
    ff(...tone(20, 330), '-i', cover, '-map', '0', '-map', '1', '-c:v', 'copy', '-metadata', 'title=Eins', '-metadata', 'artist=Test', '-metadata', 'album=Formate', '-metadata', 'track=1', join(album, '01.mp3'))
    ff(...tone(20, 440), '-metadata', 'title=Zwei', '-metadata', 'artist=Test', '-metadata', 'album=Formate', '-metadata', 'track=2', join(album, '02.flac'))
    ff(...tone(20, 550), '-c:a', 'aac', '-metadata', 'title=Drei', '-metadata', 'artist=Test', '-metadata', 'album=Formate', '-metadata', 'track=3', join(album, '03.m4a'))
    ff(...tone(20, 660), '-c:a', 'libvorbis', '-metadata', 'title=Vier', '-metadata', 'artist=Test', '-metadata', 'album=Formate', '-metadata', 'track=4', join(album, '04.ogg'))
    ff(...tone(20, 770), '-c:a', 'alac', '-metadata', 'title=Fünf', '-metadata', 'artist=Test', '-metadata', 'album=Formate', '-metadata', 'track=5', join(album, '05.m4a'))
    copyFileSync(join(album, '02.flac'), join(album, 'kopie.flac'))
    writeFileSync(join(album, '01.lrc'), '[00:01.00]Aus der Begleitdatei\n[00:05.00]Zweite Zeile')
    const meta = join(dir, 'meta.txt')
    writeFileSync(meta, ';FFMETADATA1\ntitle=Buch\nartist=Autorin\nalbum=Testbuch\n[CHAPTER]\nTIMEBASE=1/1000\nSTART=0\nEND=20000\ntitle=Anfang\n[CHAPTER]\nTIMEBASE=1/1000\nSTART=20000\nEND=60000\ntitle=Mitte\n')
    ff(...tone(60, 220), '-i', meta, '-map_metadata', '1', '-c:a', 'aac', join(dir, 'Buch', 'buch.m4b'))
    ff(...tone(60, 260), '-i', meta, '-map_metadata', '1', '-metadata', 'title=Mitschnitt', '-metadata', 'genre=Podcast', join(dir, 'folge.mp3'))
    const app = await launch()
    const { page } = app
    await app.size(1280, 800)
    await test('Ordner einlesen: alle Formate, Cover, Duplikate, Hörbuchkapitel', async () => {
      const r = await ev(page, (p) => window.__remixtify.api.addFolder(p), dir)
      assert.deepEqual([r.found, r.added, r.failed.length], [8, 8, 0])
      await until(page, () => window.__remixtify.useLibrary.getState().tracks.filter((x) => x.source === 'local').length === 8)
      const t = await ev(page, () => window.__remixtify.useLibrary.getState().tracks.filter((x) => x.source === 'local'))
      assert.ok(t.find((x) => x.title === 'Eins').cover)
      const book = t.find((x) => x.kind === 'chapter')
      assert.deepEqual(book.chapters.map((c) => [c.title, c.startMs]), [['Anfang', 0], ['Mitte', 20000]])
      const cast = t.find((x) => x.kind === 'episode')
      assert.deepEqual(cast.chapters.map((c) => [c.title, c.startMs]), [['Anfang', 0], ['Mitte', 20000]])
      const flac = t.filter((x) => x.title === 'Zwei')
      assert.equal(flac[0].fingerprint, flac[1].fingerprint)
    })
    await test('Jedes Format spielt und springt', async () => {
      for (const title of ['Eins', 'Zwei', 'Drei', 'Vier', 'Fünf']) {
        await app.play(title, 12)
        const a = await ev(page, () => window.__remixtify.clock.now())
        await page.waitForTimeout(400)
        const b = await ev(page, () => window.__remixtify.clock.now())
        assert.ok(a > 11000 && b > a + 200, `${title}: ${a} → ${b}`)
      }
    })
    await test('Begleitende LRC-Datei wird gefunden', async () => {
      const l = await ev(page, () => { const L = window.__remixtify; return L.api.lyrics(L.useLibrary.getState().music.find((x) => x.title === 'Eins').id) })
      assert.equal(l.lines[0].text, 'Aus der Begleitdatei')
    })
    await test('Verschobene Datei wird erkannt und neu zugeordnet', async () => {
      const to = join(dir, 'verschoben.ogg')
      renameSync(join(album, '04.ogg'), join(tmpdir(), 'remixtify-weg.ogg'))
      await ev(page, () => window.__remixtify.api.rescan())
      const id = await ev(page, () => window.__remixtify.useLibrary.getState().tracks.find((x) => x.title === 'Vier').id)
      await until(page, (id) => window.__remixtify.useLibrary.getState().byId.get(id).missing, id)
      renameSync(join(tmpdir(), 'remixtify-weg.ogg'), to)
      await ev(page, ([id, p]) => window.__remixtify.api.relink(id, p), [id, to])
      await until(page, (id) => !window.__remixtify.useLibrary.getState().byId.get(id).missing, id)
    })
    await test('Tags bearbeiten: einzeln, für ein Album, während der Titel läuft', async () => {
      // Die eben verschobene Datei liest der nächste Durchlauf einmal neu ein.
      await ev(page, () => window.__remixtify.api.rescan())
      await app.play('Zwei', 2)
      const own = (title) => ev(page, (t) => window.__remixtify.useLibrary.getState().music.filter((x) => x.title === t).map((x) => ({ id: x.id, artist: x.artist, year: x.year, cover: x.cover, analysed: x.analysed, uri: x.uri })), title)
      const [two] = await own('Zwei')
      await go(page, 'track', String(two.id))
      const here = page.locator('.page:not(.page-out)')
      await here.getByRole('button', { name: 'Mehr' }).click()
      await page.getByRole('menuitem', { name: 'Tags bearbeiten' }).click()
      const dialog = page.getByRole('dialog')
      await dialog.getByLabel('Interpret', { exact: true }).fill('Neue Stimme')
      await dialog.getByLabel('Jahr').fill('2021')
      await photo(page, 'tags')
      await dialog.getByRole('button', { name: 'In die Dateien schreiben' }).click()
      await dialog.waitFor({ state: 'detached' })
      await until(page, (id) => window.__remixtify.useLibrary.getState().byId.get(id).artist === 'Neue Stimme', two.id)
      assert.equal(await ev(page, () => window.__remixtify.useSession.getState().playing), true)
      const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format_tags', '-of', 'json', two.uri]).toString()).format.tags
      assert.equal(Object.entries(probe).find(([k]) => k.toLowerCase() === 'artist')[1], 'Neue Stimme')
      // Mehrere Formate auf einmal, mit Cover.
      const all = [...(await own('Eins')), ...(await own('Drei')), ...(await own('Fünf'))]
      const art = await ev(page, (p) => window.__remixtify.api.coverFromFile(p), cover)
      const failed = await ev(page, ([ids, art]) => window.__remixtify.api.writeTags(ids, { album: 'Zusammen' }, art), [all.map((x) => x.id), art])
      assert.deepEqual(failed, [])
      await until(page, () => window.__remixtify.useLibrary.getState().music.filter((x) => x.album === 'Zusammen' && x.cover).length === 3)
      for (const title of ['Eins', 'Drei', 'Fünf']) await app.play(title, 5)
      const report = await ev(page, () => window.__remixtify.api.rescan().then((r) => r[0].report))
      assert.deepEqual([report.added, report.updated, report.missing], [0, 0, 0])
    })
    await test('Hörbuch merkt die Stelle, Lesezeichen und Tempo greifen', async () => {
      const id = await ev(page, () => { const L = window.__remixtify; const b = L.useLibrary.getState().tracks.find((x) => x.kind === 'chapter'); L.player.play({ kind: 'book', id: 'b', title: 'Buch' }, [b], 0); return b.id })
      await until(page, (id) => window.__remixtify.useSession.getState().trackId === id && window.__remixtify.useSession.getState().playing, id)
      await ev(page, () => window.__remixtify.api.transport('speed', 2))
      await ev(page, () => window.__remixtify.api.transport('seek', 25000))
      await page.waitForTimeout(300)
      const a = await ev(page, () => window.__remixtify.api.playback().then((p) => p.positionMs))
      await page.waitForTimeout(1500)
      const b = await ev(page, () => window.__remixtify.api.playback().then((p) => p.positionMs))
      assert.ok(b - a > 2500 && b - a < 3800, `Tempo 2: ${b - a} ms`)
      await ev(page, (id) => window.__remixtify.api.addBookmark(id, 26000, 'Notiz'), id)
      await ev(page, () => window.__remixtify.api.transport('pause'))
      await page.waitForTimeout(300)
      const pos = await ev(page, (id) => window.__remixtify.api.library().then((l) => l.tracks.find((x) => x.id === id).positionMs), id)
      assert.ok(pos > 24000, String(pos))
      await ev(page, () => window.__remixtify.api.transport('speed', 1))
    })
    await test('Podcast über einen Feed: abonnieren, laden, abspielen, abbestellen', async () => {
      const audio = readFileSync(join(album, '01.mp3'))
      const srv = createServer((q, s) => {
        if (q.url === '/feed') { s.setHeader('content-type', 'application/xml'); s.end(`<rss><channel><title>Testshow</title><description>x</description><item><title>Folge</title><guid>1</guid><enclosure url="http://127.0.0.1:${srv.address().port}/a.mp3"/><itunes:duration xmlns:itunes="i">0:20</itunes:duration></item></channel></rss>`) } else s.end(audio)
      })
      await new Promise((r) => srv.listen(0, '127.0.0.1', r))
      const fid = await ev(page, (u) => window.__remixtify.api.subscribeFeed(u), `http://127.0.0.1:${srv.address().port}/feed`)
      await until(page, (f) => window.__remixtify.useLibrary.getState().episodes.some((e) => e.feedId === f), fid)
      await ev(page, (f) => { const L = window.__remixtify; const e = L.useLibrary.getState().episodes.find((x) => x.feedId === f); L.player.play({ kind: 'podcast', id: String(f), title: 'Testshow' }, [e], 0) }, fid)
      await until(page, () => window.__remixtify.useSession.getState().playing && window.__remixtify.clock.now() > 300)
      await ev(page, (f) => window.__remixtify.api.removeFeed(f), fid)
      await until(page, (f) => !window.__remixtify.useLibrary.getState().feeds.some((x) => x.id === f), fid)
      srv.close()
    })
    await test('Entfernen aus der Bibliothek lässt die Datei liegen', async () => {
      await ev(page, () => { const L = window.__remixtify; return L.api.removeTracks([L.useLibrary.getState().tracks.find((x) => x.title === 'Fünf').id]) })
      assert.ok(existsSync(join(album, '05.m4a')))
    })
    await test('Keine Fehler in der Konsole', () => clean(app))
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  },

  async ansichten() {
    const app = await launch()
    const { page } = app
    const sizes = [[1280, 720], [1280, 800], [1366, 768], [1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160], [1024, 768], [390, 844]]
    await app.play('Scherbenlicht', 20)
    const views = ['home', 'library', 'liked', 'search', 'history', 'local', 'settings', 'podcasts', 'books', 'profile', 'spotify']
    await test('Neun Fenstergrößen: kein Überlauf, Leiste und Wiedergabetaste sichtbar', async () => {
      const bad = []
      for (const [w, h] of sizes) {
        await app.size(w, h)
        for (const v of views) {
          await go(page, v)
          await page.waitForTimeout(170)
          const r = await ev(page, () => {
            const p = document.querySelector('.page:not(.page-out)')
            const b = document.querySelector('.playbar .play-main').getBoundingClientRect()
            return { doc: document.documentElement.scrollWidth - innerWidth, page: p.scrollWidth - p.clientWidth, play: b.width > 0 && b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight }
          })
          if (r.doc > 0 || r.page > 1 || !r.play) bad.push(`${w}×${h} ${v}: ${JSON.stringify(r)}`)
        }
      }
      assert.deepEqual(bad, [])
    })
    await test('Windows-Skalierung 125, 150 und 200 %', async () => {
      for (const s of [1.25, 1.5, 2]) {
        await app.size(Math.round(1920 / s), Math.round(1080 / s), s)
        await go(page, 'home')
        await page.waitForTimeout(200)
        const r = await ev(page, () => [Math.round(devicePixelRatio * 100) / 100, document.documentElement.scrollWidth <= innerWidth])
        assert.deepEqual(r, [s, true])
      }
    })
    await test('Große Schrift läuft nicht aus dem Rahmen', async () => {
      await app.size(1280, 800)
      await set(page, { fontScale: 1.35 })
      for (const v of views) {
        await go(page, v)
        await page.waitForTimeout(200)
        assert.ok(await ev(page, () => { const p = document.querySelector('.page:not(.page-out)'); return p.scrollWidth - p.clientWidth <= 1 }), v)
      }
      await set(page, { fontScale: 1 })
    })
    await test('Warteschlange lässt 680 px frei oder legt sich darüber', async () => {
      for (const w of [1280, 1440, 1920]) {
        await app.size(w, 900)
        await ev(page, () => window.__remixtify.useUi.getState().setPanel('queue'))
        await page.waitForTimeout(350)
        const r = await ev(page, () => ({ float: document.querySelector('.queue').dataset.float === 'true', main: document.querySelector('.main').clientWidth }))
        assert.ok(r.float || r.main >= 680, `${w}: ${JSON.stringify(r)}`)
        await ev(page, () => window.__remixtify.useUi.getState().setPanel(null))
      }
    })
    await test('Leiste: keine Überlagerung, Menü enthält alle Wege', async () => {
      await app.play('Scherbenlicht', 5)
      await barFits(app)
      const more = page.locator('.playbar').getByRole('button', { name: 'Mehr' })
      const item = (name) => page.getByRole('menuitem', { name })
      await more.click()
      await item('DJ-Modus').click()
      assert.equal(await ev(page, () => window.__remixtify.useSettings.getState().dj), true)
      await set(page, { dj: false })
      await more.click()
      await item('Ausgabegerät').hover()
      await item(/^Systemstandard/).waitFor()
      await item('Dieser Titel').hover()
      await item('Zum Album').waitFor()
      const menu = await page.locator('.menu').first().evaluate((e) => ({ over: e.scrollHeight - e.clientHeight, top: e.getBoundingClientRect().top }))
      assert.ok(menu.over <= 1 && menu.top >= 0, JSON.stringify(menu))
      await item('Großer Player').click()
      await until(page, () => window.__remixtify.flight.active === 'player')
      await stage(page, 'none')
      await until(page, () => window.__remixtify.flight.active === 'bar')
      await more.click()
      await item('Player nach rechts').click()
      await page.locator('.side').waitFor()
      await set(page, { playerDock: 'bottom' })
      await page.locator('.playbar').waitFor()
    })
    await test('Berührungsziele auf dem Handy mindestens 44 px', async () => {
      await app.size(390, 844)
      await go(page, 'home')
      await page.waitForTimeout(300)
      const small = await ev(page, () => [...document.querySelectorAll('.mobile-nav button, .topbar button:not(.caption button), .hero .btn, main .chip, .playbar .icon-btn')].filter((e) => e.offsetParent && (e.offsetHeight < 44 && e.offsetHeight > 0)).map((e) => `${e.getAttribute('aria-label') ?? e.textContent}: ${e.offsetWidth}×${e.offsetHeight}`))
      assert.deepEqual(small, [])
    })
    await test('Bedienelemente haben zugängliche Namen', async () => {
      await app.size(1280, 800)
      const bad = []
      for (const v of views) {
        await go(page, v)
        await page.waitForTimeout(220)
        bad.push(...(await ev(page, (v) => [...document.querySelectorAll('button, input, [role="slider"]')].filter((e) => !e.closest('[aria-hidden="true"]') && !(e.getAttribute('aria-label') || e.textContent.trim() || e.title || e.labels?.length)).map((e) => `${v}: ${e.outerHTML.slice(0, 90)}`), v)))
      }
      assert.deepEqual([...new Set(bad)], [])
    })
    await test('Englische Oberfläche', async () => {
      await set(page, { language: 'en' })
      await page.getByRole('button', { name: 'Liked songs' }).first().waitFor()
      await set(page, { language: 'de' })
      await page.getByRole('button', { name: 'Lieblingssongs' }).first().waitFor()
    })
    await test('Alle 30 Player-Designs übersetzen und zeichnen', async () => {
      await go(page, 'settings', 'darstellung')
      await until(page, () => document.querySelectorAll('.look-tile img').length === 30, null, 30000)
      const flat = await ev(page, async () => {
        const out = []
        for (const img of document.querySelectorAll('.look-tile img')) {
          const c = document.createElement('canvas')
          c.width = 48; c.height = 30
          const g = c.getContext('2d')
          await img.decode()
          g.drawImage(img, 0, 0, 48, 30)
          const d = g.getImageData(0, 0, 48, 30).data
          let min = 255, max = 0
          for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; min = Math.min(min, l); max = Math.max(max, l) }
          if (max - min < 12) out.push(img.closest('button').innerText.split('\n')[0])
        }
        return out
      })
      assert.deepEqual(flat, [])
    })
    await test('Keine Fehler in der Konsole', () => clean(app))
    await app.close()
  },

  async spotify() {
    const { mock } = await import('./spotify.mjs')
    // Gleicher Titel wie ein lokales Demostück, er darf nur einmal erscheinen.
    const twin = 'Fenster Nord'
    const server = await mock({ twin })
    const app = await launch({ env: { REMIXTIFY_SPOTIFY: server.url, REMIXTIFY_LYRICS: server.url } })
    const { page } = app
    const sp = (f, a) => ev(page, f, a)
    const bar = page.locator('.playbar')
    await server.fakeSdk(page)
    try {
      await test('Anmelden: Bibliothek erscheint, Token bleibt im Backend', async () => {
        await sp(() => window.__remixtify.useUi.getState().go('spotify'))
        await page.getByLabel('Client-ID').last().fill('a'.repeat(32))
        await page.getByRole('button', { name: 'Im Browser anmelden' }).click()
        await page.getByRole('heading', { name: 'Musik von Mira' }).waitFor()
        await page.locator('.sidebar').getByText('Nachtfahrt', { exact: true }).waitFor()
        assert.ok(server.log.some((x) => x.startsWith('POST /api/token')))
      })
      await test('Playlist lädt seitenweise nach und startet am gewählten Titel', async () => {
        await page.locator('.sidebar').getByText('Nachtfahrt', { exact: true }).click()
        await page.getByRole('heading', { name: 'Nachtfahrt' }).waitFor()
        await page.getByText('Lied 3', { exact: true }).waitFor()
        await until(page, () => {
          const p = document.querySelector('.page:not(.page-out)')
          p.scrollTop = p.scrollHeight
          return p.querySelector('[role="list"] > div')?.offsetHeight === 120 * 56
        })
        await page.evaluate(() => { document.querySelector('.page:not(.page-out)').scrollTop = 0 })
        await page.getByRole('button', { name: 'Lied 3 spielen' }).click()
        await bar.getByText('Lied 3', { exact: true }).waitFor()
        const play = server.calls.findLast((c) => c.path === '/me/player/play')
        assert.deepEqual(play.body, { context_uri: 'spotify:playlist:p1', offset: { uri: 'spotify:track:t3' } })
        assert.equal(play.query.device_id, 'MOCK')
      })
      await test('Leiste, Tasten, Sprung und Herz bedienen Spotify', async () => {
        await bar.getByRole('button', { name: 'Pause' }).click()
        await bar.getByRole('button', { name: 'Wiedergabe', exact: true }).waitFor()
        await page.locator('.brand').click()
        await page.keyboard.press('Space')
        await bar.getByRole('button', { name: 'Pause' }).waitFor()
        const box = await bar.locator('.seek').boundingBox()
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
        const at = await sp(() => window.__sdk.position())
        assert.ok(Math.abs(at - 100000) < 4000, `Position ${at}`)
        await bar.getByRole('button', { name: 'Zu Lieblingssongs' }).click()
        await bar.getByRole('button', { name: 'Aus Lieblingssongs entfernen' }).waitFor()
        assert.ok(server.calls.some((c) => c.method === 'PUT' && c.path === '/me/library' && c.query.uris === 'spotify:track:t3'))
      })
      await test('Eine Bibliothek für beide Quellen, Lieblingssongs nur einmal', async () => {
        const side = page.locator('.sidebar')
        await side.getByText('Küchenradio', { exact: true }).waitFor()
        await side.locator('.lib-row', { hasText: 'Nachtfahrt' }).getByLabel('Von Spotify').first().waitFor()
        await sp(() => window.__remixtify.useUi.getState().go('home'))
        await page.locator('.hero').waitFor()
        await photo(page, 'spotify-start')
        assert.equal(await page.getByText('Lieblingssongs', { exact: true }).count(), 2)
        await side.getByRole('button', { name: 'Lieblingssongs' }).click()
        const here = page.locator('.page:not(.page-out)')
        await here.getByRole('radio', { name: 'Spotify' }).click()
        await here.getByText('Lied 2', { exact: true }).waitFor()
        await here.getByRole('radio', { name: 'Lokal' }).click()
        await here.getByText('Nachtfähre', { exact: true }).waitFor()
        await side.getByRole('radio', { name: 'Spotify' }).click()
        await side.getByText('Küchenradio', { exact: true }).waitFor({ state: 'detached' })
        await side.getByRole('radio', { name: 'Alle' }).click()
        await sp(() => window.__remixtify.useUi.getState().go('library'))
        await here.locator('.lib-row', { hasText: 'Nachtfahrt' }).first().waitFor()
        await photo(page, 'spotify-bibliothek')
      })
      await test('Neue Playlist landet bei Spotify, wenn man das wählt', async () => {
        await page.locator('.sidebar').getByRole('button', { name: 'Hinzufügen' }).click()
        await page.getByRole('menuitem', { name: 'Neue lokale Playlist' }).waitFor()
        await page.getByRole('menuitem', { name: 'Neue Playlist bei Spotify' }).click()
        await page.getByRole('dialog').getByLabel('Name').fill('Vom PC')
        await page.getByRole('dialog').getByRole('button', { name: 'Anlegen' }).click()
        await page.locator('.sidebar').getByText('Vom PC', { exact: true }).waitFor()
        const made = server.calls.find((c) => c.path === '/me/playlists')
        assert.deepEqual([made.method, made.body.name, made.body.public], ['POST', 'Vom PC', false])
        await sp(() => window.__remixtify.useUi.getState().go('spotify', 'playlist:p1'))
        await page.getByRole('heading', { name: 'Nachtfahrt' }).waitFor()
      })
      await test('Infobereich und Handy steuern auch Spotify', async () => {
        await sp(() => window.__remixtify.api.act('toggle'))
        await until(page, () => !window.__sdk.playing())
        const { url } = await sp(() => window.__remixtify.api.setRemote(true))
        const [base, key] = url.split('#')
        const state = async () => (await fetch(`${base}state`, { headers: { 'X-Key': key } })).json()
        const now = await state()
        assert.deepEqual([now.title, now.artist, now.playing], ['Lied 3', 'Nordlicht', false])
        await fetch(`${base}do`, { method: 'POST', headers: { 'X-Key': key }, body: '{"name":"seek","value":120000}' })
        await until(page, () => window.__sdk.position() >= 119000)
        await sp(() => window.__remixtify.api.act('toggle'))
        await until(page, () => window.__sdk.playing())
        for (let i = 0; i < 40 && !(await state()).next.length; i++) await page.waitForTimeout(100)
        assert.ok((await state()).next.length > 0)
        await sp(() => window.__remixtify.api.setRemote(false))
      })
      await test('Leiste mit Spotify: keine Überlagerung, Menü führt zu den Geräten', async () => {
        await barFits(app)
        await bar.getByRole('button', { name: 'Mehr' }).click()
        await page.getByRole('menuitem', { name: 'Andere Geräte' }).click()
        await page.getByRole('heading', { name: 'Andere Geräte' }).waitFor()
        await sp(() => window.__remixtify.useUi.getState().back())
        await page.getByRole('heading', { name: 'Nachtfahrt' }).waitFor()
      })
      await test('Großer Player zeigt Cover und Farben des Spotify-Titels', async () => {
        await until(page, () => window.__remixtify.useSession.getState().foreign?.cover?.startsWith('gast-'))
        await bar.getByRole('button', { name: 'Großen Player öffnen' }).click()
        const stage = page.locator('.stage')
        await stage.locator('h2', { hasText: 'Lied 3' }).first().waitFor()
        await until(page, () => { const i = document.querySelector('.player-cover img'); return i?.complete && i.naturalWidth > 0 })
        await until(page, () => window.__remixtify.flight.active === 'player')
      })
      await test('Songtext läuft mit und springt per Klick', async () => {
        await page.keyboard.press('l')
        const line = page.locator('.lyrics .lyric[data-active="true"]')
        await line.filter({ hasText: 'Dritte Zeile' }).waitFor()
        await page.locator('.lyrics .lyric', { hasText: 'Zweite Zeile' }).click()
        await line.filter({ hasText: 'Zweite Zeile' }).waitFor()
        const at = await sp(() => window.__sdk.position())
        assert.ok(at >= 49900 && at < 52000, `Position ${at}`)
      })
      await test('Alle 14 Kinomodi zeigen den Spotify-Titel', async () => {
        await page.keyboard.press('f')
        await page.locator('.cinema').waitFor()
        for (const mode of ['covers', 'magazine', 'video', 'stage', 'focus', 'spotlight', 'cards', 'ambient', 'disc', 'orbit', 'flight', 'clock', 'tunnel', 'messages']) {
          await sp((cinema) => window.__remixtify.useSettings.getState().set({ cinema }), mode)
          await page.locator(`.cinema[data-mode="${mode}"] .cine-scene`).last().waitFor()
          await page.waitForTimeout(450)
          assert.match(await page.locator('.cinema').innerText(), /Lied 3|Zweite|Dritte/i, mode)
        }
        assert.ok(await sp(() => window.__remixtify.levels.value.bass) > 0)
      })
      await test('Warteschlange von Spotify erscheint, Escape führt zurück', async () => {
        await page.keyboard.press('q')
        await page.locator('.queue').getByText('Lied 10', { exact: true }).waitFor()
        await page.keyboard.press('q')
        for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(450) }
        assert.equal(await sp(() => window.__remixtify.useUi.getState().stage), 'none')
      })
      await test('Ohne Treffer erklärt sich der leere Text, eigener Text wird übernommen', async () => {
        await page.getByRole('button', { name: 'Lied 4 spielen' }).click()
        await bar.getByText('Lied 4', { exact: true }).waitFor()
        await page.keyboard.press('l')
        await page.getByText('Kein Text zu diesem Titel').waitFor()
        await page.getByRole('button', { name: 'Text hinzufügen' }).click()
        await page.getByRole('dialog').getByRole('textbox').fill('[00:00.00]Mein Text')
        await page.getByRole('dialog').getByRole('button', { name: 'Speichern' }).click()
        await page.locator('.lyrics .lyric', { hasText: 'Mein Text' }).waitFor()
        await page.locator('.dialog').waitFor({ state: 'detached' })
      })
      await test('Text ohne Zeitmarken läuft nach dem Mittippen synchron', async () => {
        await sp(() => { const x = window.__remixtify.useSession.getState().foreign; return window.__remixtify.api.setOwnLyrics(x.id, x.uri, 'Eins\nZwei\nDrei') })
        await page.getByRole('button', { name: 'Zum Mitlaufen bringen' }).click()
        await page.locator('.tap p[data-now="true"]', { hasText: 'Eins' }).waitFor()
        for (const next of ['Zwei', 'Drei', null]) {
          await page.waitForTimeout(700)
          await page.keyboard.press('Space')
          if (next) await page.locator('.tap p[data-now="true"]', { hasText: next }).waitFor()
        }
        assert.equal(await sp(() => window.__sdk.playing()), true)
        await page.locator('.tap').getByRole('button', { name: 'Speichern' }).click()
        await page.locator('.lyrics[data-synced="true"]').waitFor()
        await page.locator('.lyrics .lyric', { hasText: 'Zwei' }).click()
        const at = await sp(() => window.__sdk.position())
        assert.ok(at > 900 && at < 2200, `Position ${at}`)
        for (let i = 0; i < 2; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(450) }
        assert.equal(await sp(() => window.__remixtify.useUi.getState().stage), 'none')
      })
      await test('Es spielt immer nur eine Quelle', async () => {
        await app.play('Fuge', 0)
        await until(page, () => !window.__remixtify.useSpotify.getState().active && !window.__sdk.playing())
        assert.equal(await bar.getAttribute('data-source'), null)
        await page.getByRole('button', { name: 'Lied 2 spielen' }).click()
        await page.locator('.playbar[data-source="spotify"]').waitFor()
        assert.equal(await sp(() => window.__remixtify.api.playback().then((p) => p.playing)), false)
      })
      await test('Bricht Spotify mehrfach ab, hält die App an und versucht den gewünschten Titel erneut', async () => {
        await sp(() => window.__sdk.fail())
        await page.getByText('Spotify konnte diesen Titel nicht abspielen').waitFor()
        assert.equal(await sp(() => window.__sdk.playing()), true)
        await sp(() => window.__sdk.fail())
        const dialog = page.getByRole('dialog', { name: 'Spotify bricht auf diesem PC ab' })
        await dialog.waitFor()
        await until(page, () => !window.__sdk.playing())
        // Auch ein von Spotify gestarteter nächster Titel läuft nicht los.
        await sp(() => window.__sdk.start({ uris: ['spotify:track:t40'] }))
        await until(page, () => !window.__sdk.playing())
        await until(page, () => !window.__remixtify.useSession.getState().playing)
        await dialog.getByText(/Kopierschutz ist verfügbar/).waitFor()
        await photo(page, 'spotify-abbruch')
        await dialog.getByRole('button', { name: 'Erneut versuchen' }).click()
        await until(page, () => window.__sdk.playing() && window.__sdk.uri() === 'spotify:track:t2')
        await dialog.waitFor({ state: 'detached' })
      })
      await test('Lautstärke der Leiste gilt auch für Spotify', async () => {
        await sp(() => window.__remixtify.player.volume(0.3))
        await until(page, () => Math.abs(window.__sdk.volume() - 0.3) < 0.001)
      })
      await test('Album, Interpret, Suche, Lieblingssongs und Geräte', async () => {
        const go = (id, state) => sp(([id, state]) => window.__remixtify.useUi.getState().go('spotify', id, state), [id, state])
        for (const [id, name, state] of [['album:a1', 'Tiefdruck'], ['artist:r1', 'Nordlicht'], ['liked', 'Lieblingssongs'], ['devices', 'Andere Geräte']]) {
          await go(id, state)
          await page.locator('.page:not(.page-out)').getByRole('heading', { name, level: 1 }).waitFor()
        }
      })
      const here = page.locator('.page:not(.page-out)')
      await test('Startseite zeigt zuletzt und meistgehörte Musik von Spotify', async () => {
        await sp(() => window.__remixtify.useUi.getState().go('home'))
        const section = (name) => here.locator('section', { has: page.getByRole('heading', { name, exact: true }) })
        await section('Zuletzt gehört').getByText('Lied 5', { exact: true }).waitFor()
        assert.equal(await section('Zuletzt gehört').getByText('Lied 5', { exact: true }).count(), 1)
        assert.match(await section('Meistgehört').locator('.line-row').first().innerText(), /Lied 5/)
        await section('Meistgehört').getByRole('radio', { name: 'Alben' }).click()
        await section('Meistgehört').getByText('Tiefdruck', { exact: true }).waitFor()
        await section('Meistgehört').getByRole('radio', { name: 'Titel' }).click()
        await here.getByRole('button', { name: 'Genauer mit Freigabe von Spotify' }).click()
        await section('Meistgehört').getByText('Dauerbrenner').waitFor()
        assert.equal(await sp(() => window.__remixtify.useSpotify.getState().connected), true)
      })
      await test('Verlauf enthält Spotify, Gelöschtes kommt nicht zurück', async () => {
        await sp(() => window.__remixtify.useUi.getState().go('history'))
        await here.getByRole('option', { name: /^Lied 6,/ }).waitFor()
        assert.equal(await here.getByRole('option', { name: /^Lied 5,/ }).count(), 2)
        await sp(() => window.__remixtify.api.clearPlays())
        await here.getByRole('option', { name: /^Lied 6,/ }).waitFor({ state: 'detached' })
        await sp(() => window.__remixtify.useUi.getState().go('home'))
        await sp(() => window.__remixtify.useUi.getState().go('history'))
        await page.waitForTimeout(700)
        assert.equal(await here.getByRole('option', { name: /^Lied/ }).count(), 0)
      })
      await test('Suche mischt beide Quellen, nur Lokales trägt einen Hinweis', async () => {
        await sp(() => window.__remixtify.useUi.getState().go('search', undefined, { q: 'fuge' }))
        const row = (name) => here.getByRole('option', { name })
        await row(/^Treffer eins,/).waitFor()
        assert.equal(await row(/^Fuge,/).count(), 1)
        assert.equal(await row(/^Fuge,/).locator('.tag').innerText(), 'Lokal')
        assert.equal(await row(/^Treffer eins,/).locator('.tag').count(), 0)
        await row(/^Treffer eins,/).dblclick()
        await page.locator('.playbar[data-source="spotify"]').waitFor()
        await page.keyboard.press('Control+k')
        await page.locator('.quick input').fill('fuge')
        await page.locator('.quick-row', { hasText: 'Treffer eins' }).waitFor()
        assert.equal(await page.locator('.quick-row', { hasText: 'Fuge' }).locator('.tag').first().innerText(), 'Lokal')
        await page.keyboard.press('Escape')
      })
      await test('Player rechts: Reihenfolge ändern gilt ab dem nächsten Titel', async () => {
        await sp(() => window.__remixtify.useSettings.getState().set({ playerDock: 'right' }))
        const side = page.locator('.side')
        await side.getByText('Lied 90', { exact: true }).waitFor()
        assert.equal(await page.locator('.playbar').count(), 0)
        const names = () => side.locator('.queue-row .font-semibold').allInnerTexts()
        await side.getByText('Lied 11', { exact: true }).waitFor()
        assert.deepEqual(await names(), ['Lied 9', 'Lied 10', 'Lied 11'])
        await side.locator('.queue-row', { hasText: 'Lied 11' }).focus()
        await page.keyboard.press('Alt+ArrowUp')
        await until(page, () => [...document.querySelectorAll('.side .queue-row .font-semibold')].map((x) => x.textContent).join() === 'Lied 9,Lied 11,Lied 10')
        await side.locator('.queue-row', { hasText: 'Lied 9' }).focus()
        await page.keyboard.press('Delete')
        await until(page, () => [...document.querySelectorAll('.side .queue-row .font-semibold')].map((x) => x.textContent).join() === 'Lied 11,Lied 10')
        await side.getByRole('button', { name: 'Weiter' }).click()
        await side.locator('.side-card').first().getByText('Lied 11', { exact: true }).waitFor()
        assert.deepEqual(server.calls.findLast((c) => c.path === '/me/player/play').body.uris, ['spotify:track:t11', 'spotify:track:t10'])
        await side.getByRole('radio', { name: 'Verlauf' }).click()
        await side.getByRole('radio', { name: 'Als Nächstes' }).click()
        await side.getByRole('button', { name: 'Großen Player öffnen' }).click()
        await until(page, () => window.__remixtify.flight.active === 'player')
        await page.keyboard.press('Escape')
        await until(page, () => window.__remixtify.flight.active === 'bar')
        await side.getByRole('button', { name: 'Player nach unten' }).click()
        await page.locator('.playbar').waitFor()
      })
      await test('DJ-Modus misst Bass und Schlag des echten Tons der WebView', async () => {
        await sp(() => window.__remixtify.useSettings.getState().set({ dj: true }))
        await page.locator('.dj-backdrop').waitFor()
        // Zwei Schläge pro Sekunde, rund 50 dB unter normaler Lautstärke.
        const seen = await sp(async () => {
          const a = new AudioContext()
          await a.resume()
          const g = a.createGain()
          g.gain.value = 0
          const o = a.createOscillator()
          o.frequency.value = 60
          o.connect(g).connect(a.destination)
          for (let i = 0; i < 10; i++) { g.gain.setValueAtTime(0.003, a.currentTime + 0.3 + i / 2); g.gain.exponentialRampToValueAtTime(0.00001, a.currentTime + 0.5 + i / 2) }
          o.start()
          let beats = 0, bass = 0, up = false
          // Nur der Schlag kann aus der Messung stammen, die Ersatzwelle kennt keinen.
          const end = performance.now() + 5200
          while (performance.now() < end) {
            const v = window.__remixtify.levels.value
            bass = Math.max(bass, v.bass)
            if (v.beat > 0.8 && !up) beats++
            up = v.beat > 0.8
            await new Promise((r) => setTimeout(r, 12))
          }
          await a.close()
          return { beats, bass }
        })
        console.log('        gemessen:', JSON.stringify(seen))
        assert.ok(seen.beats >= 7 && seen.beats <= 11, `${seen.beats} Schläge`)
        await sp(() => window.__remixtify.useSettings.getState().set({ dj: false }))
      })
      await test('Mini-Player zeigt und steuert Spotify', async () => {
        const wait = app.context.waitForEvent('page')
        await sp(() => window.__remixtify.api.miniPlayer(true, false, false))
        const mini = await wait
        await mini.getByText('Lied 11', { exact: true }).waitFor()
        await mini.getByRole('button', { name: 'Pause' }).click()
        await until(page, () => !window.__sdk.playing())
        await mini.getByRole('button', { name: 'Wiedergabe', exact: true }).waitFor()
        await sp(() => window.__remixtify.api.miniPlayer(false, false, false))
        await page.waitForTimeout(400)
      })
      await test('Gesperrte Titelliste erklärt sich, Playlist bleibt abspielbar', async () => {
        await sp(() => window.__remixtify.useUi.getState().go('spotify', 'playlist:p2'))
        await page.getByText('Titelliste nicht verfügbar').waitFor()
        await page.getByRole('button', { name: 'Wiedergeben', exact: true }).click()
        await until(page, () => window.__remixtify.useSpotify.getState().now?.context === 'spotify:playlist:p2')
      })
      await test('Nur Spotify, keine lokale Musik: keine überflüssigen Umschalter und Zeichen', async () => {
        await sp(() => window.__remixtify.api.demo(false))
        await until(page, () => window.__remixtify.useLibrary.getState().tracks.length === 0)
        const side = page.locator('.sidebar')
        await side.getByText('Nachtfahrt', { exact: true }).waitFor()
        assert.equal(await side.getByLabel('Von Spotify').count(), 0)
        assert.equal(await side.getByRole('radio').count(), 0)
        await sp(() => window.__remixtify.useUi.getState().go('home'))
        await here.locator('.hero').waitFor()
        await photo(page, 'nur-spotify')
        await side.getByRole('button', { name: 'Lieblingssongs' }).click()
        await here.getByRole('heading', { name: 'Lieblingssongs', level: 1 }).waitFor()
        assert.equal(await here.getByRole('radio').count(), 0)
        await sp(() => window.__remixtify.useUi.getState().go('settings', 'klang'))
        await here.getByText(/wirken nur auf lokale Musik/).waitFor()
      })
      await test('Abmelden löscht Bibliothek und Wiedergabe', async () => {
        await sp(() => window.__remixtify.useUi.getState().go('spotify'))
        await page.locator('.page:not(.page-out)').getByRole('button', { name: 'Mehr', exact: true }).click()
        await page.getByRole('menuitem', { name: 'Von Spotify abmelden' }).click()
        await page.getByRole('heading', { name: 'Mit Spotify anmelden' }).waitFor()
        const s = await sp(() => { const x = window.__remixtify.useSpotify.getState(); return [x.connected, x.active, x.playlists.length, x.me] })
        assert.deepEqual(s, [false, false, 0, null])
      })
      await test('Keine Fehler in der Konsole', () => clean(app))
    } finally {
      await app.close()
      server.close()
    }
  },

  async funktionen() {
    const heard = []
    const brain = createServer((q, a) => {
      let body = ''
      q.on('data', (d) => (body += d)).on('end', () => { heard.push({ url: q.url, auth: q.headers.authorization, body: body && JSON.parse(body) }); a.setHeader('content-type', 'application/json'); a.end(JSON.stringify(q.url.includes('validate') ? { valid: q.headers.authorization === 'Token gut-123', user_name: 'mira' } : {})) })
    })
    await new Promise((r) => brain.listen(0, '127.0.0.1', r))
    const app = await launch({ env: { REMIXTIFY_LISTENBRAINZ: `http://127.0.0.1:${brain.address().port}` } })
    const { page } = app
    const here = page.locator('.page:not(.page-out)')
    await app.size(1280, 800)
    await until(page, () => window.__remixtify.useLibrary.getState().music.every((x) => x.analysed), null, 90000)
    await test('Endlos: nach dem letzten Titel folgen ähnliche, abschaltbar', async () => {
      await ev(page, () => { const L = window.__remixtify; const x = L.useLibrary.getState().music.find((t) => t.title === 'Ocker'); L.player.play({ kind: 'track', id: 'o', title: 'Ocker' }, [x], 0) })
      await until(page, () => window.__remixtify.useSession.getState().queue.upcoming.some((e) => e.auto))
      await ev(page, () => window.__remixtify.useUi.getState().setPanel('queue'))
      await page.locator('.queue').getByText('Danach ähnliche Titel').waitFor()
      await photo(page, 'endlos')
      await set(page, { autoplay: false })
      await page.getByText('Danach ist Schluss').waitFor()
      await set(page, { autoplay: true })
      await until(page, () => window.__remixtify.useSession.getState().queue.upcoming.length > 0)
      await ev(page, () => window.__remixtify.useUi.getState().setPanel(null))
    })
    await test('Intelligente Playlist: Vorlage, Regel, Inhalt folgt von selbst', async () => {
      await page.locator('.sidebar').getByRole('button', { name: 'Hinzufügen' }).click()
      await page.getByRole('menuitem', { name: 'Intelligente Playlist' }).click()
      const dialog = page.getByRole('dialog')
      await dialog.getByRole('button', { name: 'Neu dabei' }).click()
      await dialog.getByText(/Trifft gerade auf 14 Titel zu/).waitFor()
      await dialog.getByRole('button', { name: 'Regel hinzufügen' }).click()
      const row = dialog.getByRole('group', { name: 'Regel: Tempo' })
      await row.getByRole('combobox', { name: 'Eigenschaft' }).click()
      await page.getByRole('option', { name: 'Lieblingssong', exact: true }).click()
      await dialog.getByLabel('Name').fill('Klug')
      await photo(page, 'regeln')
      const liked = await ev(page, () => window.__remixtify.useLibrary.getState().liked.length)
      await dialog.getByText(new RegExp(`auf ${liked} Titel zu`)).waitFor()
      await dialog.getByRole('button', { name: 'Anlegen' }).click()
      await here.getByRole('heading', { name: 'Klug' }).waitFor()
      const size = () => ev(page, () => window.__remixtify.useLibrary.getState().playlists.find((p) => p.name === 'Klug').items.length)
      assert.equal(await size(), liked)
      await photo(page, 'klug')
      await ev(page, () => { const L = window.__remixtify.useLibrary.getState(); return L.toggleLike(L.music.find((x) => !x.likedAt).id) })
      await until(page, (n) => window.__remixtify.useLibrary.getState().playlists.find((p) => p.name === 'Klug').items.length === n, liked + 1)
      const stored = await ev(page, () => window.__remixtify.api.library().then((l) => l.playlists.find((p) => p.name === 'Klug').items.length))
      assert.equal(stored, 0)
    })
    await test('DJ-Mix ordnet nach Tempo und schaltet Zufall aus', async () => {
      const list = await ev(page, () => { const L = window.__remixtify.useLibrary.getState(); return L.playlists.find((p) => p.name === 'Küchenradio').id })
      await ev(page, () => window.__remixtify.api.setModes({ shuffle: true }))
      await go(page, 'playlist', String(list))
      await here.getByRole('button', { name: 'DJ-Mix' }).click()
      await until(page, () => window.__remixtify.useSession.getState().context?.kind === 'mix' && window.__remixtify.useSession.getState().playing)
      await page.getByText(/DJ-Mix: 5 Titel/).waitFor()
      const s = await ev(page, () => { const L = window.__remixtify; const s = L.useSession.getState(); return { shuffle: s.shuffle, bpm: [s.trackId, ...s.queue.upcoming.filter((e) => !e.auto).map((e) => e.trackId)].map((id) => L.useLibrary.getState().byId.get(id).bpm) } })
      assert.equal(s.shuffle, false)
      assert.equal(s.bpm.length, 5)
      assert.equal(s.bpm[0], Math.min(...s.bpm.filter(Boolean)))
    })
    await test('Startseite: Abschnitte verschieben, ausblenden, zurücksetzen', async () => {
      await go(page, 'home')
      const order = () => ev(page, () => [...document.querySelectorAll('.page:not(.page-out) [data-home]')].map((e) => e.dataset.home))
      const before = await order()
      await here.getByRole('button', { name: 'Startseite anpassen' }).click()
      await page.getByRole('button', { name: 'Interpreten nach oben' }).click()
      await page.getByRole('switch', { name: 'Neu in der Bibliothek zeigen' }).click()
      await photo(page, 'startseite-anpassen')
      const after = await order()
      assert.equal(after.includes('newest'), false)
      assert.equal(after.indexOf('artists'), before.indexOf('artists') - 2)
      await page.getByRole('button', { name: 'Zurücksetzen' }).click()
      assert.deepEqual(await order(), before)
      await page.keyboard.press('Escape')
      await photo(page, 'startseite')
    })
    await test('Einstellungssuche findet einzelne Einstellungen und springt hin', async () => {
      await go(page, 'settings', 'allgemein')
      const field = here.getByLabel('Einstellungen durchsuchen')
      for (const [q, title, section] of [['Player-Pos', 'Player-Position', 'Allgemein'], ['Partikel', 'Partikeldichte', 'Darstellung'], ['Mini-Player', 'Mini-Player im Vordergrund', 'Allgemein']]) {
        await field.fill(q)
        await here.locator('.settings-nav [data-hit]', { hasText: title }).click()
        await here.getByRole('heading', { name: section, level: 2 }).waitFor()
        await here.locator(`[data-setting="${title}"][data-found="true"]`).waitFor()
      }
      await field.fill('')
      await page.keyboard.press('Control+k')
      await page.keyboard.type('fernbed')
      await page.locator('.quick-row', { hasText: 'Handy als Fernbedienung' }).click()
      await here.locator('[data-setting="Handy als Fernbedienung"]').waitFor()
    })
    await test('Globale Tasten: aufnehmen, doppelte melden, speichern', async () => {
      await go(page, 'settings', 'tastatur')
      await here.getByRole('switch', { name: 'Globale Tasten' }).click()
      await here.getByRole('button', { name: 'Lauter, Taste ändern' }).click()
      await page.keyboard.press('Control+Alt+ArrowRight')
      await here.getByText('Schon für einen anderen Befehl vergeben').waitFor()
      await photo(page, 'tasten')
      await here.getByRole('button', { name: 'Lauter, Taste ändern' }).click()
      await page.keyboard.press('Control+Shift+F9')
      await here.getByText('Schon für einen anderen Befehl vergeben').waitFor({ state: 'detached' })
      assert.equal(await ev(page, () => window.__remixtify.useSettings.getState().shortcuts.volumeUp), 'Control+Shift+F9')
      const v = await ev(page, async () => { const L = window.__remixtify; await L.api.setVolume(0.5, false); await L.api.act('volumeUp'); return (await L.api.playback()).volume })
      assert.ok(Math.abs(v - 0.55) < 0.001, String(v))
      await set(page, { globalKeys: false })
    })
    await test('Fernbedienung: nur mit Schlüssel, steuert, sucht, spielt', async () => {
      await go(page, 'settings', 'verbindungen')
      await here.getByRole('switch', { name: 'Handy als Fernbedienung' }).click()
      await here.getByAltText('QR-Code zur Fernbedienung').waitFor()
      await photo(page, 'verbindungen')
      const { url } = await ev(page, () => window.__remixtify.api.remoteStatus())
      const base = url.split('#')[0]
      assert.equal((await fetch(`${base}state`)).status, 401)
      assert.equal((await fetch(`${base}state`, { headers: { 'X-Key': 'falsch' } })).status, 401)
      assert.equal((await fetch(`${base}do`, { method: 'POST', headers: { 'X-Key': url.split('#')[1] }, body: '{"name":"quit"}' })).status, 400)
      const phone = await chromium.launch({ channel: 'msedge', headless: true })
      try {
        const m = await phone.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'de-DE' })
        const errors = []
        m.on('pageerror', (e) => errors.push(String(e)))
        m.on('console', (x) => x.type() === 'error' && errors.push(x.text()))
        await app.play('Nachtfähre', 30)
        await m.goto(url)
        await m.getByRole('heading', { name: 'Nachtfähre' }).waitFor()
        await m.waitForFunction(() => document.getElementById('cover').naturalWidth > 0)
        await photo(m, 'handy')
        await m.getByRole('button', { name: 'Wiedergabe oder Pause' }).click()
        await until(page, () => !window.__remixtify.useSession.getState().playing)
        await m.getByRole('button', { name: 'Lieblingssong' }).click()
        await until(page, () => !window.__remixtify.useLibrary.getState().music.find((x) => x.title === 'Nachtfähre').likedAt)
        await m.getByRole('searchbox').fill('scherb')
        await m.locator('#found').getByRole('button', { name: /Scherbenlicht/ }).click()
        await until(page, () => { const L = window.__remixtify; const s = L.useSession.getState(); return s.playing && L.useLibrary.getState().byId.get(s.trackId)?.title === 'Scherbenlicht' })
        await m.getByRole('heading', { name: 'Scherbenlicht' }).waitFor()
        assert.ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        assert.deepEqual(errors, [])
        const next = await ev(page, () => window.__remixtify.api.setRemote(true, true))
        assert.notEqual(next.url, url)
        await m.getByText('Dieser Zugang gilt nicht mehr').waitFor()
      } finally {
        await phone.close()
      }
      await here.getByRole('switch', { name: 'Handy als Fernbedienung' }).click()
      await until(page, () => window.__remixtify.api.remoteStatus().then((s) => !s.on))
      await assert.rejects(fetch(`${base}state`))
    })
    await test('ListenBrainz: falscher Zugang wird abgelehnt, richtiger meldet den Titel', async () => {
      await go(page, 'settings', 'verbindungen')
      const field = here.getByLabel('User Token von ListenBrainz')
      await field.fill('falsch')
      await here.getByRole('button', { name: 'Verbinden', exact: true }).click()
      await page.getByText('ListenBrainz kennt diesen Zugang nicht.').waitFor()
      await field.fill('gut-123')
      await here.getByRole('button', { name: 'Verbinden', exact: true }).click()
      await here.getByText('Verbunden als mira.').waitFor()
      await app.play('Halde')
      for (let i = 0; i < 40 && !heard.some((x) => x.body?.listen_type === 'playing_now'); i++) await page.waitForTimeout(100)
      const now = heard.find((x) => x.body?.listen_type === 'playing_now')
      assert.equal(now.body.payload[0].track_metadata.track_name, 'Halde')
      assert.equal(now.auth, 'Token gut-123')
      assert.equal(JSON.stringify(await ev(page, () => window.__remixtify.api.boot())).includes('gut-123'), false)
      await here.getByRole('button', { name: 'Trennen' }).click()
      await here.getByRole('button', { name: 'Wirklich trennen' }).click()
      await field.waitFor()
    })
    await test('Sicherung: speichern, verlieren, einlesen', async () => {
      const file = join(app.data, 'sicherung.json')
      await ev(page, (f) => window.__remixtify.api.exportBackup(f), file)
      const text = readFileSync(file, 'utf8')
      assert.ok(text.includes('Klug') && !text.includes('gut-123') && !/"key":"[\w-]{22}/.test(text))
      const before = await ev(page, async () => { const L = window.__remixtify; const l = L.useLibrary.getState(); for (const p of l.playlists) await L.api.deletePlaylist(p.id); for (const x of l.liked) await L.api.setLiked(x.id, false); L.useSettings.getState().set({ glow: 0.11 }); return { lists: l.playlists.map((p) => p.name).sort(), liked: l.liked.length } })
      await until(page, () => window.__remixtify.useLibrary.getState().playlists.length === 0)
      await page.waitForTimeout(150)
      const r = await ev(page, (f) => window.__remixtify.api.importBackup(f), file)
      assert.deepEqual([r.report.playlists, r.report.liked, r.report.missing, r.problems], [before.lists.length, before.liked, 0, []])
      await until(page, (n) => window.__remixtify.useLibrary.getState().playlists.length === n, before.lists.length)
      const after = await ev(page, () => { const L = window.__remixtify; return { lists: L.useLibrary.getState().playlists.map((p) => p.name).sort(), glow: L.useSettings.getState().glow } })
      assert.deepEqual(after, { lists: before.lists, glow: 0.5 })
      assert.match(await ev(page, async (f) => { const L = window.__remixtify; await L.api.writeFile(f, '{"format":"x"}'); return L.api.importBackup(f).then(() => '', (e) => e) }, join(app.data, 'fremd.json')), /keine Sicherung/)
    })
    await test('Rückblick als Bild: volle Größe, alles gezeichnet', async () => {
      const file = join(app.data, 'bild.png')
      await ev(page, async (file) => {
        const L = window.__remixtify
        const m = L.useLibrary.getState().music
        const { drawRecap } = await L.share()
        const c = await drawRecap({ from: 0, to: Date.now(), minutes: 1234, seconds: 74040, plays: 321, days: 40, peakHour: 21, artists: [...L.useLibrary.getState().artists.values()].slice(0, 5).map((a) => ({ name: a.name, ms: 1, cover: a.cover })), tracks: m.slice(0, 5).map((track) => ({ track, count: 1, ms: 1 })) }, '2026', 'Mira')
        await L.api.writeImage(file, c.toDataURL('image/png').split(',')[1])
      }, file)
      const png = readFileSync(file)
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1350])
      if (process.env.SHOTS) copyFileSync(file, join(process.env.SHOTS, 'rueckblick-bild.png'))
      assert.match(await ev(page, () => window.__remixtify.api.writeImage('C:/x.exe', 'aaaa').then(() => '', (e) => e)), /PNG/)
    })
    await test('Schließen mit Musik: fragen, im Hintergrund weiter, beenden', async () => {
      const close = () => ev(page, () => window.__TAURI_INTERNALS__.invoke('plugin:window|close', { label: 'main' }))
      const seen = () => ev(page, () => window.__TAURI_INTERNALS__.invoke('plugin:window|is_visible', { label: 'main' }))
      await app.play('Fuge', 5)
      await close()
      const dialog = page.getByRole('dialog', { name: 'Soll die Musik weiterlaufen?' })
      await dialog.waitFor()
      await photo(page, 'schliessen')
      await dialog.getByRole('button', { name: 'Weiterspielen' }).click()
      for (let i = 0; i < 30 && (await seen()); i++) await page.waitForTimeout(50)
      assert.equal(await seen(), false)
      const a = await ev(page, () => window.__remixtify.api.playback().then((p) => p.positionMs))
      await page.waitForTimeout(500)
      assert.ok((await ev(page, () => window.__remixtify.api.playback().then((p) => p.positionMs))) > a + 300)
      await ev(page, () => window.__remixtify.api.act('show'))
      assert.equal(await seen(), true)
      assert.equal(await ev(page, () => window.__remixtify.useSettings.getState().background), 'stay')
      await clean(app)
      const gone = new Promise((r) => app.child.once('exit', r))
      await ev(page, () => window.__remixtify.api.transport('pause'))
      await until(page, () => !window.__remixtify.useSession.getState().playing)
      await close().catch(() => {})
      assert.equal(await Promise.race([gone.then(() => 'beendet'), new Promise((r) => setTimeout(() => r('läuft'), 5000))]), 'beendet')
    })
    brain.close()
    await app.close()
  },

  async system() {
    const data = mkdtempSync(join(tmpdir(), 'remixtify-'))
    const app = await launch({ data, env: { REMIXTIFY_APO: join(data, 'apo') } })
    const { page, context } = app
    await app.size(1280, 800)
    await test('Tastatur: Leertaste, L, Q, F, M, Pfeile nur im Player, nicht beim Tippen', async () => {
      await app.play('Glashaus', 30)
      await page.mouse.click(700, 330)
      await page.keyboard.press('Space')
      await until(page, () => !window.__remixtify.useSession.getState().playing)
      await page.keyboard.press('q')
      assert.equal(await ev(page, () => window.__remixtify.useUi.getState().panel), 'queue')
      await page.keyboard.press('Escape')
      const t0 = await ev(page, () => window.__remixtify.clock.now())
      await page.keyboard.press('ArrowRight')
      assert.equal(await ev(page, () => window.__remixtify.clock.now()), t0)
      await page.keyboard.press('l')
      assert.equal(await ev(page, () => window.__remixtify.useUi.getState().stage), 'lyrics')
      await page.waitForTimeout(600)
      await page.keyboard.press('ArrowRight')
      await page.waitForTimeout(150)
      assert.ok((await ev(page, () => window.__remixtify.clock.now())) > t0 + 4000)
      await page.keyboard.press('Escape'); await page.keyboard.press('Escape')
      await page.keyboard.press('Control+f')
      await page.keyboard.type('lqfm')
      assert.deepEqual(await ev(page, () => [window.__remixtify.useUi.getState().stage, window.__remixtify.useSession.getState().muted]), ['none', false])
    })
    await test('Zeitspur: Sprung erst beim Loslassen, Escape verwirft', async () => {
      await go(page, 'home')
      const b = await page.locator('.playbar .seek').boundingBox()
      const t0 = await ev(page, () => window.__remixtify.clock.now())
      await page.mouse.move(b.x + 20, b.y + 8); await page.mouse.down()
      await page.mouse.move(b.x + b.width * 0.8, b.y + 8, { steps: 4 })
      assert.ok(Math.abs((await ev(page, () => window.__remixtify.clock.now())) - t0) < 300)
      await page.keyboard.press('Escape'); await page.mouse.up()
      await page.waitForTimeout(150)
      assert.ok(Math.abs((await ev(page, () => window.__remixtify.clock.now())) - t0) < 300)
      await page.mouse.move(b.x + 20, b.y + 8); await page.mouse.down()
      await page.mouse.move(b.x + b.width * 0.5, b.y + 8, { steps: 4 }); await page.mouse.up()
      await page.waitForTimeout(250)
      assert.ok(Math.abs((await ev(page, () => window.__remixtify.clock.progress())) - 0.5) < 0.02)
    })
    await test('Equalizer: Preset, Regler, Rückgängig, Engine übernimmt', async () => {
      await go(page, 'settings', 'klang')
      await page.getByRole('combobox', { name: 'Preset' }).click()
      await page.getByRole('option', { name: 'Mehr Bass' }).click()
      await page.waitForTimeout(450)
      const g = () => ev(page, () => window.__remixtify.useSession.getState().audio.bands.map((b) => Math.round(b.gain * 10) / 10))
      assert.deepEqual(await g(), [5, 4, 3, 1, 0, 0])
      const k = page.locator('.eq-knob').nth(4)
      await k.focus()
      await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp')
      assert.equal((await g())[4], 1)
      await k.dblclick()
      assert.equal((await g())[4], 0)
      await page.waitForTimeout(400)
      const saved = await ev(page, () => window.__remixtify.api.boot().then((b) => b.audio))
      assert.deepEqual([saved.eqEnabled, saved.bands.map((b) => Math.round(b.gain))], [true, [5, 4, 3, 1, 0, 0]])
      await page.getByRole('combobox', { name: 'Preset' }).click()
      await photo(page, 'presets')
      await page.getByRole('option', { name: 'Rawstyle' }).click()
      await page.waitForTimeout(450)
      assert.deepEqual(await g(), [5, 2, -4, 2, 4, 2])
      await page.getByRole('combobox', { name: 'Effekt', exact: true }).click()
      await page.getByRole('option', { name: 'Festival' }).click()
      await until(page, () => window.__remixtify.api.boot().then((b) => b.audio.effect === 'festival'))
      await page.getByRole('radio', { name: 'Pro' }).click()
      await page.waitForTimeout(400)
      await page.getByRole('combobox', { name: 'Preset' }).click()
      await page.getByRole('option', { name: 'Uptempo' }).click()
      await page.waitForTimeout(450)
      assert.deepEqual(await g(), [2, 5, 3.5, -4.5, 3, 4, 1.5, 2])
      await photo(page, 'uptempo')
      assert.equal(await page.locator('.eq-knob').count(), 8)
    })
    await test('Equalizer für den ganzen PC: Kurve landet bei Equalizer APO und lässt sich zurücknehmen', async () => {
      const apo = join(app.data, 'apo')
      const own = 'Preamp: -3 dB\r\nInclude: example.txt\r\n'
      await page.getByRole('button', { name: 'Equalizer APO holen' }).waitFor()
      mkdirSync(apo)
      writeFileSync(join(apo, 'config.txt'), own)
      await ev(page, () => window.dispatchEvent(new CustomEvent('app-focus', { detail: true })))
      await page.getByRole('switch', { name: 'Für den ganzen PC' }).click()
      await page.getByText(/Jede Änderung gilt sofort/).waitFor()
      const file = () => readFileSync(join(apo, 'remixtify.txt'), 'utf8')
      assert.equal(readFileSync(join(apo, 'config.txt'), 'utf8'), `Include: remixtify.txt\r\n${own}`)
      assert.match(file(), /ON PK Fc 82 Hz Gain 5\.0 dB Q 1\.10/)
      await photo(page, 'ganzer-pc')
      await page.getByRole('combobox', { name: 'Preset' }).click()
      await page.getByRole('option', { name: 'Schranz' }).click()
      for (let i = 0; i < 40 && !file().includes('Fc 85 Hz Gain 4.0'); i++) await page.waitForTimeout(100)
      assert.match(file(), /ON PK Fc 85 Hz Gain 4\.0 dB/)
      await page.getByRole('switch', { name: 'Für den ganzen PC' }).click()
      await until(page, () => !window.__remixtify.useSession.getState().audio.external)
      assert.deepEqual([readFileSync(join(apo, 'config.txt'), 'utf8'), existsSync(join(apo, 'remixtify.txt'))], [own, false])
    })
    await test('Übergangseditor: Takte, Preset, Speichern, Vorschau', async () => {
      await until(page, () => ['Scherbenlicht', 'Glashaus'].every((t) => window.__remixtify.useLibrary.getState().music.find((x) => x.title === t).analysed), null, 90000)
      await ev(page, () => { const L = window.__remixtify; const id = (t) => L.useLibrary.getState().music.find((x) => x.title === t).id; L.useUi.setState({ mixPair: [id('Scherbenlicht'), id('Glashaus')] }); L.useUi.getState().setOverlay('mix') })
      await page.getByRole('radio', { name: 'Welle' }).click()
      await page.getByRole('combobox', { name: 'Länge in Takten' }).click()
      await page.getByRole('option', { name: '4 Takte' }).click()
      await page.getByRole('button', { name: 'Speichern', exact: true }).click()
      const s = await page.waitForFunction(async () => { const L = window.__remixtify; const [a, b] = L.useUi.getState().mixPair; return (await L.api.transition(a, b, 8)).saved }, null, { timeout: 4000 }).then((h) => h.jsonValue())
      assert.equal(s.preset, 'wave')
      assert.ok(Math.abs(s.duration - (4 * 240) / 124) < 0.05, String(s.duration))
      await page.getByRole('button', { name: 'Übergang anhören' }).click()
      await page.waitForFunction(async () => (await window.__remixtify.api.previewPosition()) > 0, null, { timeout: 5000 })
      await page.keyboard.press('Escape')
      await page.waitForTimeout(400)
      assert.equal(await ev(page, () => window.__remixtify.api.previewPosition()), null)
    })
    await test('Rückblick zeigt nur echte Daten', async () => {
      await ev(page, () => window.__remixtify.api.clearPlays())
      await ev(page, () => window.__remixtify.useUi.getState().setOverlay('recap'))
      await page.getByText('Noch keine eigenen Daten').waitFor()
      await page.keyboard.press('Escape')
      await app.play('Halde', 0)
      await page.waitForTimeout(6300)
      await ev(page, () => window.__remixtify.api.transport('next'))
      await page.waitForTimeout(400)
      const n = await ev(page, () => window.__remixtify.api.plays(0, Date.now() + 1000).then((p) => p.map((x) => x.ms)))
      assert.equal(n.length, 1)
      assert.ok(n[0] >= 5000 && n[0] < 9000, String(n))
      await ev(page, () => window.__remixtify.useUi.getState().setOverlay('recap'))
      await page.locator('.recap-panel').waitFor()
      await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight')
      await page.getByText('Deine Interpreten').waitFor()
      await page.getByText('Ida Sandmann').first().waitFor()
      await page.keyboard.press('Escape')
    })
    await test('Theme: Änderung wirkt sofort, bleibt gespeichert, Export und Import', async () => {
      await set(page, { accent: '#ff8800', blur: 40, mode: 'oled', autoColor: false })
      await page.waitForTimeout(500)
      const css = await ev(page, () => { const s = document.documentElement; return [s.style.getPropertyValue('--action'), s.dataset.mode, s.style.getPropertyValue('--ground')] })
      assert.deepEqual(css, ['#ff8800', 'oled', '#000000'])
      const f = join(app.data, 'theme.json')
      await ev(page, async (f) => { const L = window.__remixtify; await L.api.writeFile(f, JSON.stringify({ format: 'remixtify-theme', theme: { accent: '#00ccff', blur: 9999, name: 'X' } })) }, f)
      assert.equal(JSON.parse(await ev(page, (f) => window.__remixtify.api.readFile(f), f)).theme.accent, '#00ccff')
      const bad = await ev(page, () => window.__remixtify.api.writeFile('C:/x.exe', 'x').then(() => 'ok', (e) => e))
      assert.match(bad, /Nur JSON/)
      const saved = await ev(page, () => window.__remixtify.api.boot().then((b) => b.settings))
      assert.deepEqual([saved.accent, saved.mode], ['#ff8800', 'oled'])
      await set(page, { accent: null, mode: 'glass', autoColor: true, blur: 24 })
    })
    await test('Minimiertes Fenster hält Bildschleife und Pegel an, Ton läuft weiter', async () => {
      await app.play('Fuge', 10)
      await ev(page, () => window.__TAURI_INTERNALS__.invoke('plugin:window|minimize', { label: 'main' }))
      await until(page, () => window.__remixtify.ticker.paused)
      const a = await ev(page, () => window.__remixtify.api.playback().then((p) => p.positionMs))
      await page.waitForTimeout(700)
      assert.ok((await ev(page, () => window.__remixtify.api.playback().then((p) => p.positionMs))) > a + 400)
      await ev(page, () => window.__remixtify.api.miniPlayer(false, false, false))
      await until(page, () => !window.__remixtify.ticker.paused)
    })
    await test('Mini-Player zeigt dieselbe Zeit und steuert dieselbe Sitzung', async () => {
      const wait = context.waitForEvent('page')
      await ev(page, () => window.__remixtify.api.miniPlayer(true, true, false))
      const mini = await wait
      await mini.waitForFunction(() => window.__remixtify?.useSession.getState().trackId)
      const [a, b] = await Promise.all([ev(page, () => window.__remixtify.api.playback().then((p) => p.positionMs)), ev(mini, () => window.__remixtify.clock.now())])
      assert.ok(Math.abs(a - b) < 250, `${a} gegen ${b}`)
      await mini.getByRole('button', { name: 'Pause' }).click()
      await until(page, () => !window.__remixtify.useSession.getState().playing)
      await ev(page, () => window.__remixtify.api.miniPlayer(false, false, false))
      await page.waitForTimeout(400)
      assert.equal(context.pages().length, 1)
    })
    await test('Sleep-Timer pausiert und meldet sich', async () => {
      await app.play('Fuge', 10)
      await ev(page, () => window.__remixtify.api.setTimer({ kind: 'until', endsAt: Date.now() + 1500 }))
      await until(page, () => !window.__remixtify.useSession.getState().playing)
      await page.getByText('Der Timer hat die Wiedergabe angehalten').waitFor()
    })
    await test('Geräteliste, ungültiges Gerät behält das bisherige', async () => {
      const d = await ev(page, () => window.__remixtify.api.devices())
      assert.ok(Array.isArray(d))
      assert.ok(await ev(page, () => window.__remixtify.api.setDevice(null)))
    })
    await test('Update: Knopf erscheint, Installation nur mit geladenem Paket', async () => {
      const send = (payload) => ev(page, (payload) => window.__TAURI_INTERNALS__.invoke('plugin:event|emit', { event: 'update', payload }), payload)
      assert.equal(await page.getByRole('button', { name: 'Update', exact: true }).count(), 0)
      await send({ phase: 'ready', version: '9.9.9' })
      await page.getByRole('button', { name: 'Update', exact: true }).click()
      const dialog = page.getByRole('dialog')
      await dialog.getByText(/Version 9\.9\.9 ist geladen/).waitFor()
      await dialog.getByRole('button', { name: 'Installieren' }).click()
      await dialog.getByText('Es liegt kein Update bereit').waitFor()
      await page.keyboard.press('Escape')
      await send({ phase: 'idle' })
    })
    await test('Discord verlangt eine ID, schnelle Eingaben bleiben auch nach dem Neustart', async () => {
      const id = '123456789012345678'
      const first = await launch()
      const { page } = first
      await ev(page, () => window.__remixtify.useUi.getState().go('settings', 'verbindungen'))
      await page.getByRole('switch', { name: 'Discord-Status' }).click()
      await page.getByText('Trage zuerst die Anwendungs-ID von Discord ein.').waitFor()
      assert.equal(await ev(page, () => window.__remixtify.useSettings.getState().discord), false)
      await page.getByLabel('Discord-Anwendungs-ID').pressSequentially(id, { delay: 45 })
      await ev(page, () => window.__remixtify.useSettings.getState().set({ spotifyId: 'b'.repeat(32), look: 'forest' }))
      await page.waitForTimeout(400)
      assert.equal(await page.getByLabel('Discord-Anwendungs-ID').inputValue(), id)
      await first.close({ keep: true })
      const second = await launch({ data: first.data, onboard: false })
      const s = await ev(second.page, () => { const x = window.__remixtify.useSettings.getState(); return [x.discordId, x.spotifyId, x.look, x.onboarded] })
      assert.deepEqual(s, [id, 'b'.repeat(32), 'forest', true])
      await second.close()
    })
    await test('Spotify und Discord lehnen falsche IDs verständlich ab', async () => {
      assert.match(await ev(page, () => window.__remixtify.api.spotifyConnect('kurz').then(() => '', (e) => e)), /32 Zeichen/)
      assert.match(await ev(page, () => window.__remixtify.api.configureDiscord('abc').then(() => '', (e) => e)), /17 bis 20/)
    })
    await test('Keine Fehler in der Konsole', () => clean(app))
    await app.close()
  },
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(groups)
  for (const n of names) {
    console.log(`\n${n}`)
    try {
      await groups[n]()
    } catch (e) {
      results.push({ name: n, ok: false })
      console.log(`  FEHLT ${n}: ${e.message}`)
    }
  }
  const bad = results.filter((r) => !r.ok).length
  console.log(`\n${results.length - bad} bestanden, ${bad} fehlgeschlagen`)
  process.exit(bad ? 1 : 0)
}
