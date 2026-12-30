import { useSyncExternalStore } from "react"

const media = matchMedia("(prefers-reduced-motion: reduce)")
const listeners = new Set<() => void>()
let choice: boolean | null = null

/** Ruhemodus: folgt dem System, bis die Taste in der Leiste etwas anderes sagt. */
export const still = {
  get on() {
    return choice ?? media.matches
  },
  toggle() {
    choice = !still.on
    apply()
  },
}
const apply = () => {
  document.documentElement.dataset.still = String(still.on)
  listeners.forEach((l) => l())
}
media.addEventListener("change", apply)
apply()

export const useStill = () => useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => still.on)
