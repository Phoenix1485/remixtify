// Zeichnet die Covermotive des Demo Providers und legt sie als WebP ab.
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const S = 900
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const f = (n) => n.toFixed(1)

function wave(y, amp, freq, phase, extra = 0) {
  let d = `M0 ${S}L0 ${f(y)}`
  for (let x = 0; x <= S; x += 15) d += `L${x} ${f(y + amp * Math.sin((x / S) * freq + phase) + extra * Math.sin((x / S) * freq * 2.3 + phase * 2))}`
  return d + `L${S} ${S}Z`
}

const art = {
  nachtfahrten() {
    const r = rng(71)
    let stars = '', water = ''
    for (let i = 0; i < 150; i++) stars += `<circle cx="${f(S * r())}" cy="${f(330 * r())}" r="${f(0.6 + r() * 1.6)}" opacity="${f(r() * 0.9)}"/>`
    for (let i = 0; i < 46; i++) {
      const y = 566 + i * 7.2, x = 530 + 80 * (r() - 0.5), l = (0.35 + r() * 0.7) * (175 - i * 2.6)
      water += `<path d="M${f(x - l)} ${f(y)}h${f(2 * l)}" stroke-width="${f(2 + r() * 4)}" opacity="${f(0.9 - i / 58)}"/>`
    }
    return `<defs><linearGradient id="a" x2=".12" y2="1"><stop stop-color="#15143c"/><stop offset=".34" stop-color="#8b5bb8"/><stop offset=".58" stop-color="#ff9a7e"/><stop offset=".62" stop-color="#3a377a"/><stop offset="1" stop-color="#0d0e28"/></linearGradient>
    <linearGradient id="b" x2="0" y2="1"><stop stop-color="#fff3c0"/><stop offset="1" stop-color="#ff8e69"/></linearGradient></defs>
    <rect width="${S}" height="${S}" fill="url(#a)"/><g fill="#fff6d8">${stars}</g><circle cx="530" cy="392" r="188" fill="url(#b)"/>
    <path d="M0 375Q130 322 250 420T540 455T900 372V560H0" fill="#7d4a89"/><path d="M0 402Q160 410 290 478T640 470T900 420V566H0" fill="#47306d"/><path d="M0 440Q120 440 210 500T570 512T900 462V566H0" fill="#211f46"/>
    <rect y="556" width="${S}" height="344" fill="#1a1b45" opacity=".55"/><g stroke="#ffb089" stroke-linecap="round">${water}</g>
    <path d="M0 640Q70 620 120 655L215 690L320 730L410 790L540 818L900 880V900H0" fill="#0b0c22"/>
    <path d="M108 660L122 500H152L164 690Z M114 494L137 474L160 494Z" fill="#0b0c22"/><rect x="117" y="494" width="40" height="22" fill="#ffe2b0"/><path d="M157 503L760 418L774 488L157 512Z" fill="#fff1c8" opacity=".22"/>`
  },
  linie() {
    let bars = ''
    const h = [250, 330, 420, 520, 600, 660, 600, 520, 430, 340, 260]
    h.forEach((v, i) => (bars += `<rect x="${118 + i * 62}" y="${S - 60 - v}" width="36" height="${v + 60}" rx="18" fill="url(#b)"/>`))
    return `<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#241052"/><stop offset="1" stop-color="#5a1fae"/></linearGradient><linearGradient id="b" x2="0" y2="1"><stop stop-color="#f3dcff"/><stop offset="1" stop-color="#9a63e8" stop-opacity=".25"/></linearGradient></defs>
    <rect width="${S}" height="${S}" fill="url(#a)"/><circle cx="700" cy="190" r="70" fill="#ff8fd0" opacity=".85"/>${bars}`
  },
  mosaik() {
    const r = rng(5), n = 7, p = []
    for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) {
      const edge = (v) => v === 0 || v === n
      p.push([(x + (edge(x) ? 0 : (r() - 0.5) * 0.78)) * S / n, (y + (edge(y) ? 0 : (r() - 0.5) * 0.78)) * S / n])
    }
    const c = ['#3d53c9', '#8e5bd6', '#c08bff', '#e6e0cd', '#1f8f8a', '#35c3b0', '#c9355c', '#ff5a78', '#c98a35', '#2b3a8f', '#6d3f9f', '#f0b45a']
    let t = ''
    const tri = (a, b, d) => (t += `<path d="M${a.map(f)}L${b.map(f)}L${d.map(f)}Z" fill="${c[Math.floor(r() * c.length)]}"/>`)
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * (n + 1) + x, [a, b, d, e] = [p[i], p[i + 1], p[i + n + 1], p[i + n + 2]]
      if (r() > 0.5) { tri(a, b, d); tri(b, d, e) } else { tri(a, b, e); tri(a, d, e) }
    }
    return `<defs><radialGradient id="a" cx=".3" cy=".25" r="1"><stop stop-color="#fff" stop-opacity=".22"/><stop offset=".6" stop-opacity="0"/></radialGradient></defs><g stroke="#0c0b1c" stroke-width="11" stroke-linejoin="round">${t}</g><rect width="${S}" height="${S}" fill="url(#a)"/>`
  },
  duene() {
    const c = ['#e6b164', '#d08c40', '#a9612a', '#7a3f1d', '#4a2514', '#24120b']
    const l = c.map((v, i) => `<path d="${wave(395 + i * 88, 34 - i * 2, 6.2 + i * 0.25, 0.4 + i * 0.5, 9)}" fill="${v}"/>`).join('')
    return `<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#f4dfb4"/><stop offset=".6" stop-color="#eebf7c"/></linearGradient></defs><rect width="${S}" height="${S}" fill="url(#a)"/><circle cx="655" cy="215" r="78" fill="#fff6e0"/>${l}`
  },
  signalrot() {
    return `<defs><radialGradient id="a" cx=".5" cy=".82" r=".95"><stop stop-color="#ff6a3c"/><stop offset=".42" stop-color="#b8132a"/><stop offset="1" stop-color="#1f0210"/></radialGradient><filter id="s" x="-1" y="-.3" width="3" height="1.6"><feGaussianBlur stdDeviation="16"/></filter><filter id="t" x="-3" y="-.6" width="7" height="2.2"><feGaussianBlur stdDeviation="60"/></filter></defs>
    <rect width="${S}" height="${S}" fill="url(#a)"/><rect x="392" y="330" width="116" height="440" rx="40" fill="#ff9d6a" opacity=".6" filter="url(#t)"/><rect x="404" y="340" width="92" height="420" rx="36" fill="#ffe3cf" filter="url(#s)"/>`
  },
  wetterkarte() {
    let lines = ''
    for (let i = 0; i < 25; i++) {
      let d = ''
      for (let a = 0; a <= 72; a++) {
        const t = (a / 72) * Math.PI * 2, r = 40 + i * 30
        const k = r * (1 + 0.16 * Math.sin(2 * t + i * 0.09) + 0.09 * Math.sin(3 * t - i * 0.13) + 0.04 * Math.sin(5 * t + i * 0.2))
        d += `${a ? 'L' : 'M'}${f(360 + k * 1.15 * Math.cos(t))} ${f(520 + k * 0.92 * Math.sin(t))}`
      }
      lines += `<path d="${d}Z" stroke-width="${i % 5 === 0 ? 7 : 3}" opacity="${f(1 - i * 0.018)}"/>`
    }
    return `<rect width="${S}" height="${S}" fill="#dfe4d6"/><g fill="none" stroke="#17474a">${lines}</g><circle cx="360" cy="520" r="24" fill="#e2572f"/>`
  },
  bokeh() {
    const r = rng(63), c = ['#53d3bd', '#ffb066', '#ff8a5c', '#f4e3c3', '#2f9c94', '#7fe0d0']
    let b = ''
    for (let i = 0; i < 58; i++) {
      const u = (r() + r() + r()) / 3, v = (r() + r()) / 2
      b += `<circle cx="${f(S * (u * 1.5 - 0.25))}" cy="${f(210 + 430 * v)}" r="${f(16 + 60 * r() * r())}" fill="${c[Math.floor(r() * c.length)]}" opacity="${f(0.2 + 0.6 * r())}"/>`
    }
    return `<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#04161b"/><stop offset=".6" stop-color="#0a3238"/><stop offset=".64" stop-color="#062026"/><stop offset="1" stop-color="#020b0e"/></linearGradient></defs><rect width="${S}" height="${S}" fill="url(#a)"/>${b}`
  },
  formen() {
    return `<rect width="${S}" height="${S}" fill="#eadfc6"/><path d="M90 90H440V265H265V440H90Z" fill="#1d2b5e"/><circle cx="640" cy="265" r="175" fill="#e0482b"/><path d="M90 810L440 460V810Z" fill="#eeb12c"/><rect x="465" y="460" width="345" height="350" fill="#2a8c85"/><circle cx="640" cy="635" r="92" fill="#eadfc6"/><path d="M640 543a92 92 0 0 1 0 184z" fill="#1d2b5e"/>`
  },
}

const out = fileURLToPath(new URL('../src-tauri/assets/covers/', import.meta.url))
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'msedge' })
const page = await browser.newPage()
for (const [name, draw] of Object.entries(art)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">${draw()}</svg>`
  const data = await page.evaluate(async ([svg, S]) => {
    const img = new Image()
    img.src = 'data:image/svg+xml,' + encodeURIComponent(svg)
    await img.decode()
    const c = Object.assign(document.createElement('canvas'), { width: S, height: S })
    c.getContext('2d').drawImage(img, 0, 0)
    return c.toDataURL('image/webp', 0.9).split(',')[1]
  }, [svg, S])
  writeFileSync(out + name + '.webp', Buffer.from(data, 'base64'))
}
await browser.close()
