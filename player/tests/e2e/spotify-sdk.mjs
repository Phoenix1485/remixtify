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
await page.waitForTimeout(1500)
const loaded = () => page.evaluate(() => typeof window.Spotify?.Player)
const frames = () => page.frames().filter((f) => f.url().includes('scdn.co')).length
const before = [await loaded(), frames()]
/** Lädt den Player und wartet auf Spotifys Absage. */
const attempt = async () => {
  await page.evaluate(() => { window.__remixtify.useSpotify.setState({ problem: null }); return window.__remixtify.sdk.start() })
  return page.waitForFunction(() => window.__remixtify.useSpotify.getState().problem, null, { timeout: 25000 }).then((h) => h.jsonValue(), () => null)
}
const first = await attempt()
const during = [await loaded(), frames()]
await page.evaluate(() => window.__remixtify.sdk.unload())
await page.waitForTimeout(500)
const after = [await loaded(), frames()]
const second = await attempt()
console.log({ before, first, during, after, second })
await app.close()
server.close()
const refused = (x) => x?.includes('Anmeldung des Players abgelehnt')
process.exit(before[0] === 'undefined' && refused(first) && after[0] === 'undefined' && after[1] === 0 && refused(second) ? 0 : 1)
