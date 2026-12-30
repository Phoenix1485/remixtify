import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CoverFlight, type Box } from './flight'
import { setMotion } from './motion'

const box = (x: number, w: number): Box => ({ x, y: 0, w, h: w, r: 10, a: 0 })

describe('CoverFlight', () => {
  let frames: FrameRequestCallback[] = []
  let now = 1000
  const frame = (ms: number) => {
    now += ms
    const f = frames
    frames = []
    f.forEach((x) => x(now))
  }
  beforeEach(() => {
    frames = []
    now = 1000
    setMotion(1, false)
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f))
    vi.stubGlobal('cancelAnimationFrame', () => {
      frames = []
    })
  })
  afterEach(() => {
    // Offene Flüge zu Ende laufen lassen, die Bildschleife ist für alle Tests dieselbe.
    for (let i = 0; i < 60; i++) frame(50)
    vi.unstubAllGlobals()
  })

  const setup = () => {
    const boxes = new Map<HTMLElement, Box>()
    const f = new CoverFlight((el) => ({ ...boxes.get(el)! }))
    const add = (name: 'bar' | 'player' | 'lyrics', b: Box) => {
      const el = document.createElement('div')
      boxes.set(el, b)
      f.register(name, el)
      return el
    }
    f.setFlyer(document.createElement('div'))
    return { f, add }
  }

  it('zeigt bei 0, 25, 50, 75 und 100 Prozent genau ein Cover', () => {
    const { f, add } = setup()
    add('bar', box(0, 52))
    add('player', box(122, 574))
    void f.fly('player', { duration: 400 })
    expect(f.visibleCount()).toBe(1)
    frame(0)
    for (const step of [0, 100, 100, 100, 100]) {
      frame(step)
      expect(f.visibleCount()).toBe(1)
    }
    expect(f.flying).toBe(false)
    expect(f.active).toBe('player')
  })

  it('kehrt mitten im Flug vom sichtbaren Zustand aus um', () => {
    const { f, add } = setup()
    add('bar', box(0, 52))
    add('player', box(100, 500))
    void f.fly('player', { duration: 400 })
    frame(0)
    frame(80)
    const seen = f.current!
    expect(seen.w).toBeGreaterThan(52)
    void f.fly('bar', { duration: 300 })
    expect(f.current).toEqual(seen)
  })

  it('übersteht zehn schnelle Richtungswechsel ohne Kopien', () => {
    const { f, add } = setup()
    add('bar', box(0, 52))
    add('player', box(100, 500))
    add('lyrics', box(20, 380))
    for (let i = 0; i < 10; i++) {
      void f.fly((['player', 'lyrics', 'bar'] as const)[i % 3]!, { duration: 400 })
      frame(16)
      frame(30)
      expect(f.visibleCount()).toBe(1)
    }
    for (let i = 0; i < 40; i++) frame(16)
    expect(f.flying).toBe(false)
    expect(f.visibleCount()).toBe(1)
  })

  it('wartet auf ein Ziel, das erst noch eingehängt wird', () => {
    const { f, add } = setup()
    add('bar', box(0, 52))
    void f.fly('player')
    expect(f.active).toBe('bar')
    add('player', box(100, 500))
    expect(f.flying).toBe(true)
    expect(f.active).toBe('player')
  })

  it('ersetzt ein wartendes Ziel, das nie erscheint', () => {
    const { f, add } = setup()
    add('bar', box(0, 52))
    void f.fly('lyrics')
    add('player', box(100, 500))
    void f.fly('player')
    expect(f.active).toBe('player')
    const run = f.current
    void f.fly('player')
    expect(f.current).toBe(run)
    expect(f.visibleCount()).toBe(1)
  })

  it('springt bei reduzierter Bewegung direkt ins Ziel', () => {
    const { f, add } = setup()
    add('bar', box(0, 52))
    add('player', box(100, 500))
    setMotion(1, true)
    void f.fly('player')
    expect(f.flying).toBe(false)
    expect(f.active).toBe('player')
    expect(f.visibleCount()).toBe(1)
  })
})
