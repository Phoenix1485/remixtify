export interface Palette { ground: string; light: string; second: string; action: string }
export type Art = "nachtfahrten" | "linie" | "mosaik" | "duene" | "signalrot" | "wetterkarte" | "bokeh" | "formen"

/** Aus den Demo-Covern berechnet, von der App selbst (palette.rs). */
export const PALETTES: Record<Art, Palette> = {
  mosaik: { ground: "#131730", light: "#3a448e", second: "#840e37", action: "#bbc8fd" },
  duene: { ground: "#221705", light: "#64470d", second: "#633d2d", action: "#e6c58e" },
  signalrot: { ground: "#2d0f0f", light: "#8d1924", second: "#723301", action: "#feb5b1" },
  wetterkarte: { ground: "#141c13", light: "#355733", second: "#205244", action: "#b4d5b2" },
  linie: { ground: "#1b142e", light: "#533595", second: "#6b2176", action: "#ccc1fe" },
  nachtfahrten: { ground: "#161829", light: "#454875", second: "#5f3466", action: "#c0c6fc" },
  bokeh: { ground: "#0e1c1f", light: "#0e5666", second: "#2b4b66", action: "#9ed5e4" },
  formen: { ground: "#1d190f", light: "#5b4b1a", second: "#861500", action: "#d9ca9e" },
}
export const ARTS = Object.keys(PALETTES) as Art[]
export const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number]
