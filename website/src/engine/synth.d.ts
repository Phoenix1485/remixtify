export interface DemoTrack { title: string; artist: string; cover: string; bpm: number; bars: number; from: number; lines?: string[] }
export type TrackId = "nachtfaehre" | "letzte-linie" | "scherbenlicht" | "glashaus" | "ocker" | "signalrot" | "tiefdruck" | "bokeh" | "formen"
export const TRACKS: Record<TrackId, DemoTrack>
export class Synth {
  constructor(t: DemoTrack)
  duration: number
  sample(time: number, n: number, out: number[]): void
}
