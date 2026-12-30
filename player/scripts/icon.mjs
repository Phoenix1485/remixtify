// Rastert das vorläufige App-Zeichen für `tauri icon`.
import { chromium } from 'playwright-core'
import { fileURLToPath } from 'node:url'

const ring = Array.from({ length: 180 }, (_, i) => {
  const a = (i / 180) * Math.PI * 2
  const r = 300 + 26 * Math.sin(3 * a + 0.7) + 14 * Math.sin(5 * a - 1.1)
  return `${i ? 'L' : 'M'}${(512 + r * Math.cos(a)).toFixed(1)} ${(512 + r * Math.sin(a)).toFixed(1)}`
}).join('') + 'Z'
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8aefff"/><stop offset=".5" stop-color="#b9b4ff"/><stop offset="1" stop-color="#ff9ec4"/></linearGradient>
<radialGradient id="b" cx=".35" cy=".25" r="1"><stop stop-color="#2b2f63"/><stop offset="1" stop-color="#0c0d18"/></radialGradient></defs>
<rect x="32" y="32" width="960" height="960" rx="220" fill="url(#b)"/><path d="${ring}" fill="none" stroke="url(#g)" stroke-width="86" stroke-linejoin="round"/></svg>`
const browser = await chromium.launch({ channel: 'msedge' })
const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } })
await page.setContent(`<style>body{margin:0;background:transparent}</style>${svg}`)
await page.screenshot({ path: fileURLToPath(new URL('../src-tauri/icons/source.png', import.meta.url)), omitBackground: true })
await browser.close()
