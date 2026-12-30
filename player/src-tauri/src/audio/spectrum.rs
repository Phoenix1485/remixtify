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
}

/// Verlaufspuffer des Ausgangssignals. Die Analyse liest um die Pufferlatenz zurückversetzt,
/// damit die Anzeige zum hörbaren Ton passt.
pub struct Spectrum {
    fft: Arc<dyn RealToComplex<f32>>,
    window: Vec<f32>,
    ring: Vec<f32>,
    at: usize,
    smooth: Vec<f32>,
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
        for b in 0..BANDS {
            let lo = 32.0 * 500f64.powf(b as f64 / BANDS as f64);
            let hi = 32.0 * 500f64.powf((b + 1) as f64 / BANDS as f64);
            let (i, j) = ((lo / hz) as usize, ((hi / hz).ceil() as usize).max((lo / hz) as usize + 1));
            let peak = out[i.min(SIZE / 2)..j.min(SIZE / 2)].iter().map(|c| c.norm()).fold(0f32, f32::max);
            // Höhen fallen in Musik um etwa 3 dB pro Oktave, das gleicht die Neigung aus.
            let tilt = (lo / 200.0).powf(0.35) as f32;
            let db = 20.0 * (peak * tilt / (SIZE as f32 * 0.25) + 1e-6).log10();
            let v = ((db + 62.0) / 58.0).clamp(0.0, 1.0);
            let s = &mut self.smooth[b];
            *s = if v > *s { *s + (v - *s) * 0.7 } else { *s + (v - *s) * 0.22 };
        }
        let avg = |r: std::ops::Range<usize>| {
            let n = r.len() as f32;
            self.smooth[r].iter().sum::<f32>() / n
        };
        Levels { bass: avg(0..12), mid: avg(12..32), high: avg(32..BANDS), bands: self.smooth.clone() }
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
    fn silence_is_zero() {
        let mut s = Spectrum::new(48000.0);
        assert!(s.analyse(9600, 48000.0).bands.iter().all(|b| *b == 0.0));
    }
}
