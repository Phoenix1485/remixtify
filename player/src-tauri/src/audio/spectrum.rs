use super::Frame;
use realfft::{RealFftPlanner, RealToComplex};
use serde::Serialize;
use std::sync::Arc;

pub const BANDS: usize = 48;
const SIZE: usize = 2048;

#[derive(Clone, Debug, Serialize, Default)]
pub struct Levels {
    pub bands: Vec<f32>,
    pub bass: f32,
    pub mid: f32,
    pub high: f32,
    /// 1 beim Einsatz eines Schlags, klingt dann ab.
    pub beat: f32,
}

/// Erkennt Einsätze im Bass: Der Anstieg muss deutlich über dem Üblichen der letzten Sekunde liegen.
#[derive(Default)]
struct Beat {
    before: f32,
    usual: f32,
    value: f32,
    rest: u32,
}

impl Beat {
    fn step(&mut self, bass: f32) -> f32 {
        let rise = (bass - self.before).max(0.0);
        self.before = bass;
        self.rest = self.rest.saturating_sub(1);
        if rise > 0.05 && rise > self.usual * 2.2 && self.rest == 0 {
            self.value = 1.0;
            // Rund 200 ms Pause, sonst zählt ein Schlag doppelt.
            self.rest = 7;
        } else {
            self.value *= 0.84;
        }
        self.usual += (rise - self.usual) * 0.04;
        self.value
    }
}

/// Verlaufspuffer des Ausgangssignals. Die Analyse liest um die Pufferlatenz zurückversetzt,
/// damit die Anzeige zum hörbaren Ton passt.
pub struct Spectrum {
    fft: Arc<dyn RealToComplex<f32>>,
    window: Vec<f32>,
    ring: Vec<f32>,
    at: usize,
    smooth: Vec<f32>,
    beat: Beat,
}

impl Spectrum {
    pub fn new(rate: f64) -> Self {
        Self {
            fft: RealFftPlanner::new().plan_fft_forward(SIZE),
            window: (0..SIZE)
                .map(|i| 0.5 - 0.5 * (2.0 * std::f32::consts::PI * i as f32 / SIZE as f32).cos())
                .collect(),
            ring: vec![0.0; rate as usize],
            at: 0,
            smooth: vec![0.0; BANDS],
            beat: Beat::default(),
        }
    }

    pub fn push(&mut self, block: &[Frame]) {
        for f in block {
            self.ring[self.at] = (f[0] + f[1]) * 0.5;
            self.at = (self.at + 1) % self.ring.len();
        }
    }

    pub fn analyse(&mut self, latency: usize, rate: f64) -> Levels {
        let len = self.ring.len();
        let end = (self.at + len - latency.min(len - SIZE - 1)) % len;
        let mut buf: Vec<f32> = (0..SIZE)
            .map(|i| self.ring[(end + len - SIZE + i) % len] * self.window[i])
            .collect();
        let mut out = self.fft.make_output_vec();
        if self.fft.process(&mut buf, &mut out).is_err() {
            return Levels::default();
        }
        let hz = rate / SIZE as f64;
        let mut low = 0f32;
        for b in 0..BANDS {
            let lo = 32.0 * 500f64.powf(b as f64 / BANDS as f64);
            let hi = 32.0 * 500f64.powf((b + 1) as f64 / BANDS as f64);
            let (i, j) = ((lo / hz) as usize, ((hi / hz).ceil() as usize).max((lo / hz) as usize + 1));
            let peak = out[i.min(SIZE / 2)..j.min(SIZE / 2)].iter().map(|c| c.norm()).fold(0f32, f32::max);
            // Höhen fallen in Musik um etwa 3 dB pro Oktave, das gleicht die Neigung aus.
            let tilt = (lo / 200.0).powf(0.35) as f32;
            let db = 20.0 * (peak * tilt / (SIZE as f32 * 0.25) + 1e-6).log10();
            let v = ((db + 62.0) / 58.0).clamp(0.0, 1.0);
            if b < 14 {
                low += v / 14.0;
            }
            let s = &mut self.smooth[b];
            *s = if v > *s { *s + (v - *s) * 0.7 } else { *s + (v - *s) * 0.22 };
        }
        let beat = self.beat.step(low);
        let avg = |r: std::ops::Range<usize>| {
            let n = r.len() as f32;
            self.smooth[r].iter().sum::<f32>() / n
        };
        Levels { bass: avg(0..12), mid: avg(12..32), high: avg(32..BANDS), beat, bands: self.smooth.clone() }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn peak_lands_in_matching_band() {
        let mut s = Spectrum::new(48000.0);
        let sig: Vec<Frame> = (0..8192).map(|i| [(i as f32 * 1000.0 * std::f32::consts::TAU / 48000.0).sin() * 0.5; 2]).collect();
        s.push(&sig);
        let l = s.analyse(0, 48000.0);
        let top = l.bands.iter().enumerate().max_by(|a, b| a.1.total_cmp(b.1)).unwrap().0;
        let lo = 32.0 * 500f64.powf(top as f64 / BANDS as f64);
        assert!((850.0..1100.0).contains(&lo), "{lo}");
        assert!(l.mid > l.high);
    }

    #[test]
    fn kicks_are_counted_once_each() {
        // Vier Sekunden mit 120 Schlägen pro Minute über einem stehenden Ton.
        let (rate, tau) = (48000.0, std::f32::consts::TAU);
        let mut s = Spectrum::new(rate);
        let (mut hits, mut last) = (0, 0.0);
        for step in 0..(4.0 / 0.03) as usize {
            let block: Vec<Frame> = (0..1440)
                .map(|i| {
                    let t = (step * 1440 + i) as f32 / rate as f32;
                    let kick = (-(t % 0.5) * 14.0).exp() * (t * 55.0 * tau).sin() * 0.7;
                    [kick + 0.05 * (t * 440.0 * tau).sin(); 2]
                })
                .collect();
            s.push(&block);
            let b = s.analyse(0, rate).beat;
            if b > 0.99 && last < 0.99 {
                hits += 1;
            }
            last = b;
        }
        assert!((7..=9).contains(&hits), "{hits}");
    }

    #[test]
    fn silence_is_zero() {
        let mut s = Spectrum::new(48000.0);
        assert!(s.analyse(9600, 48000.0).bands.iter().all(|b| *b == 0.0));
    }
}
