import { describe, expect, it } from 'vitest'
import { PlaybackClock } from './clock'

describe('PlaybackClock', () => {
  const make = () => {
    let now = 0
    const c = new PlaybackClock(() => now)
    return { c, tick: (ms: number) => (now += ms) }
  }

  it('interpoliert mit Tempo und friert in Pause ein', () => {
    const { c, tick } = make()
    c.sync(1000, 60000, 1.5, true)
    tick(2000)
    expect(c.now()).toBe(4000)
    c.sync(4000, 60000, 1.5, false)
    tick(5000)
    expect(c.now()).toBe(4000)
  })

  it('gleicht kleine Abweichungen weich aus und übernimmt Sprünge sofort', () => {
    const { c, tick } = make()
    c.sync(0, 60000, 1, true)
    tick(1000)
    c.sync(1100, 60000, 1, true)
    expect(c.now()).toBeCloseTo(1020)
    c.sync(30000, 60000, 1, true)
    expect(c.now()).toBe(30000)
  })

  it('läuft nicht über das Ende hinaus', () => {
    const { c, tick } = make()
    c.sync(9900, 10000, 1, true)
    tick(500)
    expect(c.now()).toBe(10000)
    expect(c.progress()).toBe(1)
  })
})
