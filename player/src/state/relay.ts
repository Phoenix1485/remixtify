import { emit, listen } from '@tauri-apps/api/event'
import { endForeign, external, showForeign, type External, type Foreign } from './session'

/**
 * Der Spotify-Player lebt im Hauptfenster. Der Mini-Player bekommt dessen Stand gemeldet
 * und schickt seine Tasten zurück.
 */
type Order = { name: 'toggle' | 'next' | 'previous' | 'shuffle' | 'repeat' | 'like' } | { name: 'seek'; ms: number }

let last: { foreign: Foreign | null; at: number } = { foreign: null, at: 0 }

export function relay(foreign: Foreign | null) {
  last = { foreign, at: Date.now() }
  void emit('foreign', last)
}

export function serveMini(): () => void {
  const offs = [
    listen('foreign-hello', () => void emit('foreign', last)),
    listen<Order>('foreign-order', ({ payload: o }) => {
      if (o.name === 'seek') external.current?.seek(o.ms)
      else external.current?.[o.name]()
    }),
  ]
  return () => offs.forEach((f) => void f.then((off) => off()))
}

export function followMain(): () => void {
  const order = (o: Order) => void emit('foreign-order', o)
  const remote: External = {
    toggle: () => order({ name: 'toggle' }), next: () => order({ name: 'next' }), previous: () => order({ name: 'previous' }), shuffle: () => order({ name: 'shuffle' }), repeat: () => order({ name: 'repeat' }),
    like: () => order({ name: 'like' }), seek: (ms) => order({ name: 'seek', ms }), jump: () => {}, leave: () => {}, stopAtEnd: () => {}, edit: () => {},
  }
  const off = listen<typeof last>('foreign', ({ payload: { foreign, at } }) => {
    if (foreign) showForeign(remote, { ...foreign, positionMs: foreign.positionMs + (foreign.playing ? Date.now() - at : 0) })
    else endForeign()
  })
  void off.then(() => emit('foreign-hello'))
  return () => void off.then((f) => f())
}
