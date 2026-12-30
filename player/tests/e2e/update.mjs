// Prüft gegen den echten Kanal, ob die gebaute App ein Update findet, lädt und anbietet. Installiert nichts.
import { launch } from './app.mjs'

const app = await launch()
const { page } = app
const version = await page.evaluate(() => window.__TAURI_INTERNALS__.invoke('plugin:app|version'))
await page.evaluate(() => window.__remixtify.api.checkUpdate())
const phase = await page.evaluate(() => window.__TAURI_INTERNALS__.invoke('update_phase'))
console.log(`Installiert ${version}:`, phase)
if (phase.phase === 'ready') await page.getByRole('button', { name: 'Update', exact: true }).waitFor()
await app.close()
process.exit(phase.phase === 'ready' || phase.phase === 'current' ? 0 : 1)
