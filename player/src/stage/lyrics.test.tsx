import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { breakRows, fit } from '@/cinema/parts'
import type { LyricLine } from '@/lib/types'
import { activeLine, fill, gapBefore, wordsOf } from './lyrics'
import { WordLine } from './WordLine'

const line = (startMs: number, endMs: number, text = 'Wir fahren'): LyricLine => ({ startMs, endMs, text, words: [], translation: null, voice: 0 })

describe('Textuhr', () => {
  it('füllt bei halber Wortzeit die halbe Breite', () => {
    expect(fill({ startMs: 1000, endMs: 2000 }, 1500)).toBe(0.5)
    expect(fill({ startMs: 1000, endMs: 1000 }, 1000)).toBe(0)
    expect(fill({ startMs: 1000, endMs: 1000 }, 1001)).toBe(1)
  })
  it('findet die aktive Zeile in beide Richtungen', () => {
    const l = [line(1000, 2000), line(3000, 4000), line(9000, 9500)]
    expect([0, 1000, 2999, 3000, 99999].map((t) => activeLine(l, t))).toEqual([-1, 0, 0, 1, 2])
    expect(gapBefore(l, 2)).toEqual({ from: 4000, to: 9000 })
    expect(gapBefore(l, 1)).toBeNull()
    expect(gapBefore(l, 3)).toBeNull()
  })
})

describe('WordLine', () => {
  const timed: LyricLine = { ...line(0, 1000, 'Halbes Wort'), words: [{ text: 'Halbes', startMs: 0, endMs: 1000 }, { text: 'Wort', startMs: 1000, endMs: 2000 }] }
  it('deckt das laufende Wort zur Hälfte auf und hält die Kopie aus dem Zugänglichkeitsbaum', () => {
    const { container } = render(<WordLine line={timed} active fx={{ reveal: 'mask', move: 'lift', ink: 'white' }} time={() => 500} />)
    const [a, b] = [...container.querySelectorAll<HTMLElement>('.w')]
    expect((a!.lastElementChild as HTMLElement).style.clipPath).toContain('50%')
    expect(a!.dataset.s).toBe('1')
    expect(b!.dataset.s).toBe('0')
    expect(container.querySelector('.sr')!.textContent).toBe('Halbes Wort')
    expect(container.querySelectorAll('[aria-hidden]')).toHaveLength(1)
  })
  it('markiert ohne Wortzeiten die ganze Zeile', () => {
    const { container } = render(<WordLine line={line(100, 900)} active fx={{ reveal: 'mask', move: 'calm', ink: 'white' }} time={() => 200} />)
    expect([...container.querySelectorAll<HTMLElement>('.w')].every((w) => w.dataset.s === '2')).toBe(true)
  })
})

describe('Umbruch im Kino', () => {
  const words = (s: string) => wordsOf(line(0, 1, s))
  it('verteilt auf zwei bis vier ausgewogene Zeilen, ohne Wörter zu verlieren', () => {
    const text = 'Der Fluss wird mit der Stadt vertraut'
    const rows = breakRows(words(text))
    expect(rows.length).toBeGreaterThanOrEqual(2)
    expect(rows.length).toBeLessThanOrEqual(4)
    expect(rows.flat().map((w) => w.text).join(' ')).toBe(text)
    expect(breakRows(words('Bokeh'))).toHaveLength(1)
  })
  it('verkleinert lange Zeilen und unterschreitet nie das Minimum', () => {
    expect(fit('kurz', 1000, 60, 2)).toBe(60)
    expect(fit('x'.repeat(30), 300, 60, 2)).toBe(22)
    expect(fit('eine wirklich ziemlich lange Zeile mit sehr vielen Wörtern darin', 600, 80, 2)).toBeLessThan(40)
  })
})
