/**
 * Wiedergabeuhr. Zwischen zwei bestätigten Zeitwerten läuft sie auf der monotonen Systemuhr weiter.
 * Kleine Abweichungen gleicht sie weich aus, Sprünge übernimmt sie sofort.
 */
export class PlaybackClock {
  private base = 0
  private stamp = 0
  private rate = 1
  private running = false
  private scrub: number | null = null
  duration = 0

  constructor(private readonly time: () => number = () => performance.now()) {}

  sync(positionMs: number, durationMs: number, speed: number, playing: boolean) {
    const expected = this.raw()
    const drift = positionMs - expected
    const steady = playing && this.running && this.rate === speed && durationMs === this.duration
    this.base = steady && Math.abs(drift) < 150 ? expected + drift * 0.2 : positionMs
    this.stamp = this.time()
    this.rate = speed
    this.running = playing
    this.duration = durationMs
  }

  private raw() {
    return this.running ? this.base + (this.time() - this.stamp) * this.rate : this.base
  }

  /** Während des Ziehens zeigt die Uhr die Vorschauzeit, ohne die Wiedergabe zu ändern. */
  hold(ms: number | null) {
    this.scrub = ms
  }

  get held() {
    return this.scrub
  }

  now() {
    const t = this.raw()
    return Math.max(0, this.duration > 0 ? Math.min(t, this.duration) : t)
  }

  progress() {
    return this.duration > 0 ? Math.min(1, this.now() / this.duration) : 0
  }

  get playing() {
    return this.running
  }
}

export const clock = new PlaybackClock()
