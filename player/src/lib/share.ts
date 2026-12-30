import { api, coverUrl } from './api'
import { count, number } from './format'
import { t } from './i18n'
import type { Recap } from './recap'

const W = 1080
const H = 1350

/** Spotify-Bilder gehen über das Backend, sonst sperrt der Browser das fertige Bild. */
async function load(cover: string | null): Promise<HTMLImageElement | null> {
  const id = cover?.startsWith('https://') ? await api.spotifyCover(cover).catch(() => null) : cover
  const url = coverUrl(id, 384)
  if (!url) return null
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = url
  return img.decode().then(() => img, () => null)
}

/** Kürzt so, dass der Text in die Breite passt. */
export function fitText(measure: (s: string) => number, text: string, width: number): string {
  if (measure(text) <= width) return text
  const letters = [...text]
  while (letters.length && measure(`${letters.join('').trimEnd()}…`) > width) letters.pop()
  return `${letters.join('').trimEnd()}…`
}

/** Zeichnet den Rückblick als Hochformat für Chats und Storys. */
export async function drawRecap(data: Recap, title: string, name: string): Promise<HTMLCanvasElement> {
  const css = getComputedStyle(document.documentElement)
  const color = (v: string, d: string) => css.getPropertyValue(v).trim() || d
  const [ground, light, second, action] = [color('--ground', '#19162e'), color('--light', '#353d75'), color('--second', '#573682'), color('--action', '#c6b4ff')]
  const font = (weight: number, size: number) => `${weight} ${size}px ${css.fontFamily || 'system-ui'}`
  await document.fonts.ready
  const [artists, tracks] = await Promise.all([Promise.all(data.artists.map((a) => load(a.cover))), Promise.all(data.tracks.map((x) => load(x.track.cover)))])
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  g.fillStyle = ground
  g.fillRect(0, 0, W, H)
  for (const [x, y, r, tone] of [[120, 100, 900, light], [1000, 260, 800, second], [560, 1400, 700, light]] as const) {
    const glow = g.createRadialGradient(x, y, 0, x, y, r)
    glow.addColorStop(0, tone)
    glow.addColorStop(1, 'transparent')
    g.fillStyle = glow
    g.fillRect(0, 0, W, H)
  }
  const write = (s: string, x: number, y: number, weight: number, size: number, tone = '#faf9ff', width = W - x - 80) => {
    g.font = font(weight, size)
    g.fillStyle = tone
    g.fillText(fitText((v) => g.measureText(v).width, s, width), x, y)
  }
  const soft = 'rgb(250 249 255 / .74)'
  write(name ? t('Rückblick von {x}', { x: name }) : t('Rückblick'), 80, 128, 600, 36, soft)
  write(title, 80, 236, 800, 96)
  write(data.minutes ? number(data.minutes) : number(data.seconds), 80, 420, 800, 150, action)
  write(`${data.minutes ? t('Minuten Musik') : t('Sekunden Musik')}, ${count(data.plays, 'Wiedergabe', 'Wiedergaben')}`, 80, 482, 600, 38, soft)
  const list = (head: string, x: number, rows: { title: string; sub?: string; img: HTMLImageElement | null; round?: boolean }[]) => {
    write(head, x, 590, 700, 38, '#faf9ff', 430)
    rows.forEach((r, i) => {
      const y = 630 + i * 122
      g.save()
      g.beginPath()
      if (r.round) g.arc(x + 48, y + 48, 48, 0, 7)
      else g.roundRect(x, y, 96, 96, 18)
      g.clip()
      g.fillStyle = second
      g.fillRect(x, y, 96, 96)
      if (r.img) {
        const s = Math.min(r.img.naturalWidth, r.img.naturalHeight)
        g.drawImage(r.img, (r.img.naturalWidth - s) / 2, (r.img.naturalHeight - s) / 2, s, s, x, y, 96, 96)
      }
      g.restore()
      write(r.title, x + 118, y + (r.sub ? 44 : 60), 700, 32, '#faf9ff', 312)
      if (r.sub) write(r.sub, x + 118, y + 84, 500, 27, soft, 312)
    })
  }
  list(t('Deine Interpreten'), 80, data.artists.map((a, i) => ({ title: a.name, img: artists[i]!, round: true })))
  list(t('Deine Titel'), 560, data.tracks.map((x, i) => ({ title: x.track.title, sub: x.track.artist, img: tracks[i]! })))
  write('Remixtify', 80, H - 62, 700, 32, soft)
  return c
}

export const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error(t('Das Bild ließ sich nicht erzeugen')))), 'image/png'))
