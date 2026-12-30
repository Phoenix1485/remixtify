use super::Frame;
use std::f64::consts::PI;

const TAPS: usize = 32;
const PHASES: usize = 256;

/// Fensterbasierter Sinc-Resampler für beliebige, feste Verhältnisse.
pub struct Resampler {
    step: f64,
    pos: f64,
    table: Vec<f32>,
    buf: Vec<Frame>,
}

impl Resampler {
    pub fn new(from: u32, to: u32) -> Self {
        let step = from as f64 / to as f64;
        let cutoff = (1.0 / step).min(1.0) * 0.96;
        let mut table = Vec::with_capacity((PHASES + 1) * TAPS);
        for p in 0..=PHASES {
            let frac = p as f64 / PHASES as f64;
            let mut row = [0f64; TAPS];
            for (t, v) in row.iter_mut().enumerate() {
                let x = t as f64 - (TAPS / 2 - 1) as f64 - frac;
                let w = 0.5 + 0.5 * (PI * x / (TAPS as f64 / 2.0)).cos();
                let s = if x.abs() < 1e-9 { cutoff } else { (PI * x * cutoff).sin() / (PI * x) };
                *v = if x.abs() <= TAPS as f64 / 2.0 { s * w } else { 0.0 };
            }
            let sum: f64 = row.iter().sum();
            table.extend(row.iter().map(|v| (v / sum) as f32));
        }
        Self { step, pos: 0.0, table, buf: vec![[0.0; 2]; TAPS / 2 - 1] }
    }

    pub fn is_identity(&self) -> bool {
        (self.step - 1.0).abs() < 1e-12
    }

    pub fn needed(&self, out: usize) -> usize {
        ((self.pos + self.step * out as f64) as usize + TAPS + 1).saturating_sub(self.buf.len())
    }

    pub fn push(&mut self, input: &[Frame]) {
        self.buf.extend_from_slice(input);
    }

    pub fn pull(&mut self, out: &mut [Frame]) -> usize {
        let mut n = 0;
        for o in out.iter_mut() {
            let i = self.pos as usize;
            if i + TAPS > self.buf.len() {
                break;
            }
            let fp = (self.pos - i as f64) * PHASES as f64;
            let p = fp as usize;
            let mix = (fp - p as f64) as f32;
            let a = &self.table[p * TAPS..(p + 1) * TAPS];
            let b = &self.table[(p + 1) * TAPS..(p + 2) * TAPS];
            let (mut l, mut r) = (0f32, 0f32);
            for ((s, ca), cb) in self.buf[i..i + TAPS].iter().zip(a).zip(b) {
                let c = ca + (cb - ca) * mix;
                l += s[0] * c;
                r += s[1] * c;
            }
            *o = [l, r];
            self.pos += self.step;
            n += 1;
        }
        let used = (self.pos as usize).min(self.buf.len());
        self.buf.drain(..used);
        self.pos -= used as f64;
        n
    }

    pub fn reset(&mut self) {
        self.pos = 0.0;
        self.buf.clear();
        self.buf.resize(TAPS / 2 - 1, [0.0; 2]);
    }
}

/// WSOLA: ändert das Tempo ohne Tonhöhe. Bei Tempo 1 wird unverändert durchgereicht.
pub struct Stretch {
    pub tempo: f64,
    hop: usize,
    search: usize,
    input: Vec<Frame>,
    pos: f64,
    tail: Vec<Frame>,
    out: Vec<Frame>,
    active: bool,
}

impl Stretch {
    pub fn new(rate: u32) -> Self {
        let hop = (rate as usize * 22 / 1000).next_multiple_of(4);
        Self {
            tempo: 1.0,
            hop,
            search: rate as usize * 9 / 1000,
            input: vec![],
            pos: 0.0,
            tail: vec![],
            out: vec![],
            active: false,
        }
    }

    pub fn reset(&mut self) {
        self.input.clear();
        self.out.clear();
        self.tail.clear();
        self.pos = 0.0;
        self.active = false;
    }

    /// Holt über `read` so viel Quelle wie nötig und füllt `out`.
    pub fn pull(&mut self, out: &mut [Frame], mut read: impl FnMut(&mut [Frame]) -> usize) -> usize {
        if !self.active && (self.tempo - 1.0).abs() < 1e-4 {
            return read(out);
        }
        self.active = true;
        while self.out.len() < out.len() {
            let need = self.pos as usize + self.search * 2 + self.hop * 2 + 1;
            if self.input.len() < need {
                let have = self.input.len();
                self.input.resize(need, [0.0; 2]);
                let mut got = 0;
                while have + got < need {
                    let n = read(&mut self.input[have + got..]);
                    if n == 0 {
                        break;
                    }
                    got += n;
                }
                self.input.truncate(have + got);
                if got == 0 {
                    break;
                }
                if self.input.len() < need {
                    self.input.resize(need, [0.0; 2]);
                }
            }
            self.step();
        }
        let n = out.len().min(self.out.len());
        out[..n].copy_from_slice(&self.out[..n]);
        self.out.drain(..n);
        n
    }

    fn step(&mut self) {
        let base = self.pos as usize;
        let mut at = base + self.search;
        if self.tail.is_empty() {
            self.tail = self.input[at..at + self.hop].to_vec();
        } else {
            let mut best = f32::MIN;
            for d in (0..self.search * 2).step_by(2) {
                let (mut dot, mut energy) = (0f32, 1e-6f32);
                for i in (0..self.hop).step_by(4) {
                    let s = self.input[base + d + i];
                    let t = self.tail[i];
                    let x = s[0] + s[1];
                    dot += x * (t[0] + t[1]);
                    energy += x * x;
                }
                let score = dot / energy.sqrt();
                if score > best {
                    best = score;
                    at = base + d;
                }
            }
        }
        for i in 0..self.hop {
            let w = 0.5 - 0.5 * (std::f32::consts::PI * i as f32 / self.hop as f32).cos();
            let (a, b) = (self.tail[i], self.input[at + i]);
            self.out.push([a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w]);
        }
        self.tail.copy_from_slice(&self.input[at + self.hop..at + 2 * self.hop]);
        self.pos += self.hop as f64 * self.tempo;
        let drop = (self.pos as usize).min(self.input.len());
        self.input.drain(..drop);
        self.pos -= drop as f64;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sine(freq: f64, rate: f64, n: usize) -> Vec<Frame> {
        (0..n)
            .map(|i| {
                let v = (2.0 * PI * freq * i as f64 / rate).sin() as f32 * 0.5;
                [v, v]
            })
            .collect()
    }

    fn crossings(s: &[Frame]) -> usize {
        s.windows(2).filter(|w| w[0][0] <= 0.0 && w[1][0] > 0.0).count()
    }

    #[test]
    fn resampler_keeps_pitch_with_low_error() {
        let src = sine(1000.0, 44100.0, 44100);
        let mut r = Resampler::new(44100, 48000);
        r.push(&src);
        let mut out = vec![[0.0; 2]; 40000];
        let n = r.pull(&mut out);
        assert_eq!(n, 40000);
        let want = sine(1000.0, 48000.0, 40000);
        let (mut e, mut p) = (0f64, 0f64);
        for i in 200..n {
            e += ((out[i][0] - want[i][0]) as f64).powi(2);
            p += (want[i][0] as f64).powi(2);
        }
        let snr = 10.0 * (p / e).log10();
        assert!(snr > 60.0, "SNR {snr:.1} dB");
    }

    #[test]
    fn stretch_changes_length_but_not_pitch() {
        for tempo in [0.75, 1.5, 2.0] {
            let src = sine(440.0, 44100.0, 44100 * 4);
            let mut cursor = 0;
            let mut s = Stretch::new(44100);
            s.tempo = tempo;
            let mut out = vec![[0.0; 2]; 44100];
            let n = s.pull(&mut out, |b| {
                let k = b.len().min(src.len() - cursor);
                b[..k].copy_from_slice(&src[cursor..cursor + k]);
                cursor += k;
                k
            });
            assert_eq!(n, 44100);
            let hz = crossings(&out) as f64;
            assert!((hz - 440.0).abs() < 8.0, "Tempo {tempo}: {hz} Hz");
            let used = cursor as f64 / 44100.0;
            assert!((used - tempo).abs() < 0.12, "Tempo {tempo}: {used} s Quelle");
        }
    }
}
