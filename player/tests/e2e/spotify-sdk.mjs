// Lädt das echte Web Playback SDK in die gebaute App. Mit dem erfundenen Zugang muss Spotify den Player ablehnen:
// Das belegt, dass Skript, Rahmen und Kopierschutz in der WebView laufen. Mit einem echten Konto prüft es nichts.
import { launch } from './app.mjs'
import { mock } from './spotify.mjs'

const server = await mock()
const app = await launch({ env: { REMIXTIFY_SPOTIFY: server.url } })
const { page } = app
await page.evaluate(() => window.__remixtify.useUi.getState().go('spotify'))
await page.getByLabel('Client-ID').last().fill('a'.repeat(32))
await page.getByRole('button', { name: 'Im Browser anmelden' }).click()
const problem = await page.waitForFunction(() => window.__remixtify.useSpotify.getState().problem, null, { timeout: 25000 }).then((h) => h.jsonValue(), () => null)
const frames = page.frames().map((f) => f.url())
console.log({ sdk: await page.evaluate(() => typeof window.Spotify?.Player), problem, frames, errors: app.errors })
await app.close()
server.close()
process.exit(problem?.includes('Anmeldung des Players abgelehnt') ? 0 : 1)
