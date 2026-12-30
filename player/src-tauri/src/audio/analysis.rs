use super::{
    Frame,
    dsp::{Biquad, Coef},
    source::Source,
};
use realfft::RealFftPlanner;
use serde::{Deserialize, Serialize};

pub const PEAKS_PER_SEC: usize = 50;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Analysis {
    pub bpm: Option<f64>,
    /// 0 bis 1. Unter 0,35 gilt das Taktraster als nicht belastbar.
    pub bpm_confidence: f64,
    /// Zeitpunkt der ersten betonten Eins in Sekunden.
    pub first_beat: f64,
    /// Camelot-Bezeichnung, zum Beispiel 8A.
    pub key: Option<String>,
    pub key_name: Option<String>,
    pub lufs: f64,
    pub duration: f64,
    /// Je Zeitfenster drei Bytes: tief, mittel, hoch.
    #[serde(skip)]
    pub peaks: Vec<u8>,
}

struct Loudness {
    pre: Biquad,
    hp: Biquad,
    sum: f64,
    n: usize,
    block: usize,
    blocks: Vec<f64>,
}

impl Loudness {
    fn new(rate: f64) -> Self {
        let (mut pre, mut hp) = (Biquad::default(), Biquad::default());
        [pre.c, hp.c] = Coef::k_weighting(rate);
        Self { pre, hp, sum: 0.0, n: 0, block: (rate / 10.0) as usize, blocks: vec![] }
    }

    fn push(&mut self, f: Frame) {
        let y = self.hp.run(self.pre.run(f));
        self.sum += (y[0] * y[0] + y[1] * y[1]) as f64;
        self.n += 1;
        if self.n == self.block {
            self.blocks.push(self.sum / self.n as f64);
            self.sum = 0.0;
            self.n = 0;
        }
    }

    /// Integrierte Lautheit nach BS.1770 mit absolutem und relativem Gate.
    fn integrated(&self) -> f64 {
        let windows: Vec<f64> = self.blocks.windows(4).map(|w| w.iter().sum::<f64>() / 4.0).collect();
        let lufs = |p: f64| -0.691 + 10.0 * p.max(1e-12).log10();
        let mean = |v: &[f64]| v.iter().sum::<f64>() / v.len().max(1) as f64;
        let abs: Vec<f64> = windows.into_iter().filter(|p| lufs(*p) > -70.0).collect();
        if abs.is_empty() {
            return -70.0;
        }
        let gate = lufs(mean(&abs)) - 10.0;
        let rel: Vec<f64> = abs.into_iter().filter(|p| lufs(*p) > gate).collect();
        lufs(mean(&rel))
    }
}

pub fn analyse(src: &mut dyn Source, cancelled: impl Fn() -> bool) -> Option<Analysis> {
    let rate = src.rate() as f64;
    let decim = (rate / 22050.0).round().max(1.0) as usize;
    let low_rate = rate / decim as f64;
    let mut loud = Loudness::new(rate);
    let mut mono: Vec<f32> = Vec::with_capacity((src.duration() * low_rate) as usize + 1);
    let (mut lp, mut hp, mut aa) = (Biquad::default(), Biquad::default(), Biquad::default());
    lp.c = Coef::lowpass(180.0, 0.7, rate);
    hp.c = Coef::highpass(2500.0, 0.7, rate);
    aa.c = Coef::lowpass(low_rate * 0.42, 0.7, rate);
    let per_peak = rate / PEAKS_PER_SEC as f64;
    let mut next_peak = per_peak;
    let mut peak = [0f32; 3];
    let mut peaks = vec![];
    let mut buf = vec![[0f32; 2]; 8192];
    let mut total = 0usize;
    loop {
        if cancelled() {
            return None;
        }
        let n = src.read(&mut buf);
        if n == 0 {
            break;
        }
        for f in &buf[..n] {
            loud.push(*f);
            let m = (f[0] + f[1]) * 0.5;
            let lo = lp.run([m, m])[0];
            let hi = hp.run([m, m])[0];
            peak[0] = peak[0].max(lo.abs());
            peak[1] = peak[1].max((m - lo - hi).abs());
            peak[2] = peak[2].max(hi.abs());
            let a = aa.run([m, m])[0];
            if total.is_multiple_of(decim) {
                mono.push(a);
            }
            total += 1;
            if total as f64 >= next_peak {
                peaks.extend(peak.map(|p| (p.min(1.0) * 255.0) as u8));
                peak = [0.0; 3];
                next_peak += per_peak;
            }
        }
    }
    let duration = total as f64 / rate;
    let tempo = detect_tempo(&mono, low_rate);
    let key = detect_key(&mono, low_rate);
    Some(Analysis {
        bpm: tempo.as_ref().map(|t| t.bpm),
        bpm_confidence: tempo.as_ref().map_or(0.0, |t| t.confidence),
        first_beat: tempo.as_ref().map_or(0.0, |t| t.first),
        key: key.map(|(pc, minor)| camelot(pc, minor)),
        key_name: key.map(|(pc, minor)| key_name(pc, minor)),
        lufs: loud.integrated(),
        duration,
        peaks,
    })
}

struct Tempo {
    bpm: f64,
    first: f64,
    confidence: f64,
}

fn detect_tempo(mono: &[f32], rate: f64) -> Option<Tempo> {
    const N: usize = 1024;
    const HOP: usize = 256;
    if mono.len() < (rate * 8.0) as usize {
        return None;
    }
    let fft = RealFftPlanner::<f32>::new().plan_fft_forward(N);
    let win: Vec<f32> = (0..N).map(|i| 0.5 - 0.5 * (std::f32::consts::TAU * i as f32 / N as f32).cos()).collect();
    let mut prev = vec![0f32; N / 2 + 1];
    let mut spec = fft.make_output_vec();
    let mut flux = vec![];
    let mut bass = vec![];
    let low_bins = (150.0 / (rate / N as f64)) as usize + 1;
    for frame in mono.windows(N).step_by(HOP) {
        let mut b: Vec<f32> = frame.iter().zip(&win).map(|(a, w)| a * w).collect();
        fft.process(&mut b, &mut spec).ok()?;
        let (mut s, mut l) = (0f32, 0f32);
        for (i, c) in spec.iter().enumerate() {
            let m = (1.0 + 60.0 * c.norm()).ln();
            let d = (m - prev[i]).max(0.0);
            s += d;
            if i <= low_bins {
                l += d;
            }
            prev[i] = m;
        }
        flux.push(s + 6.0 * l);
        bass.push(l);
    }
    let fps = rate / HOP as f64;
    let w = (fps * 0.4) as usize;
    let env: Vec<f32> = (0..flux.len())
        .map(|i| {
            let r = i.saturating_sub(w)..(i + w).min(flux.len());
            let n = r.len() as f32;
            (flux[i] - flux[r].iter().sum::<f32>() / n).max(0.0)
        })
        .collect();
    let energy: f64 = env.iter().map(|v| (*v as f64).powi(2)).sum();
    if energy <= 1e-6 {
        return None;
    }
    let ac = |lag: f64| -> f64 {
        let i = lag as usize;
        let f = lag - i as f64;
        let at = |k: usize| -> f64 { env[..env.len() - k].iter().zip(&env[k..]).map(|(a, b)| (*a * *b) as f64).sum() };
        (at(i) * (1.0 - f) + at(i + 1) * f) / energy
    };
    let max_lag = (env.len() / 5) as f64;
    let mut best = (0.0, 0.0);
    let mut bpm = 60.0;
    while bpm < 190.0 {
        let lag = 60.0 / bpm * fps;
        let mut s = ac(lag);
        for (mult, g) in [(2.0, 0.5), (4.0, 0.5)] {
            if lag * mult < max_lag {
                s += g * ac(lag * mult);
            }
        }
        let prior = (-0.5 * ((bpm / 115.0).log2() / 0.55f64).powi(2)).exp();
        if s * prior > best.0 {
            best = (s * prior, bpm);
        }
        bpm *= 1.004;
    }
    // Feinsuche: ein Kammraster über das ganze Stück, dadurch zählt die Abweichung über alle Takte.
    let comb = |bpm: f64, phase: f64, series: &[f32], every: f64| -> (f64, usize) {
        let step = 60.0 / bpm * fps * every;
        let (mut p, mut sum, mut n) = (phase, 0f64, 0usize);
        while p < series.len() as f64 - 1.0 {
            let i = p as usize;
            let f = (p - i as f64) as f32;
            sum += (series[i] * (1.0 - f) + series[i + 1] * f) as f64;
            n += 1;
            p += step;
        }
        (sum, n)
    };
    let mut fine = (0.0, best.1, 0.0);
    for (range, step) in [(0.02, 0.0008), (0.0012, 0.00005)] {
        let center = fine.1;
        let mut k = -range;
        while k <= range {
            let b = center * (1.0 + k);
            let lag = 60.0 / b * fps;
            for ph in 0..(lag as usize * 2) {
                let phase = ph as f64 * 0.5;
                let (s, n) = comb(b, phase, &env, 1.0);
                let s = s / n.max(1) as f64;
                if s > fine.0 {
                    fine = (s, b, phase);
                }
            }
            k += step;
        }
    }
    let (score, mut bpm, phase) = fine;
    let mean = env.iter().map(|v| *v as f64).sum::<f64>() / env.len() as f64;
    let confidence = ((score / mean.max(1e-9) - 1.0) / 5.0).clamp(0.0, 1.0);
    if (bpm - bpm.round()).abs() < 0.06 {
        bpm = bpm.round();
    }
    let beat = 60.0 / bpm * fps;
    let down = (0..4)
        .map(|i| (i, comb(bpm, phase + i as f64 * beat, &bass, 4.0).0))
        .max_by(|a, b| a.1.total_cmp(&b.1))
        .map_or(0, |v| v.0);
    // Der Fluss-Peak liegt in der Fenstermitte des Frames, in dem der Anschlag beginnt.
    let first = (phase + down as f64 * beat) / fps + N as f64 * 0.5 / rate;
    let bar = 240.0 / bpm;
    let first = if first >= bar { first - bar } else { first };
    Some(Tempo { bpm, first, confidence })
}

const NOTES: [&str; 12] = ["C", "Cis", "D", "Es", "E", "F", "Fis", "G", "As", "A", "B", "H"];

fn key_name(pc: usize, minor: bool) -> String {
    format!("{}-{}", if minor { NOTES[pc].to_lowercase() } else { NOTES[pc].into() }, if minor { "Moll" } else { "Dur" })
}

fn camelot(pc: usize, minor: bool) -> String {
    // C-Dur ist 8B, jede Quinte aufwärts erhöht um eins. Moll teilt die Zahl der parallelen Durtonart.
    let major = if minor { (pc + 3) % 12 } else { pc };
    let fifths = (major * 7) % 12;
    format!("{}{}", (fifths + 7) % 12 + 1, if minor { "A" } else { "B" })
}

fn detect_key(mono: &[f32], rate: f64) -> Option<(usize, bool)> {
    const N: usize = 8192;
    if mono.len() < N * 4 {
        return None;
    }
    let fft = RealFftPlanner::<f32>::new().plan_fft_forward(N);
    let win: Vec<f32> = (0..N).map(|i| 0.5 - 0.5 * (std::f32::consts::TAU * i as f32 / N as f32).cos()).collect();
    let mut spec = fft.make_output_vec();
    let mut chroma = [0f64; 12];
    for frame in mono.as_chunks::<N>().0 {
        let mut b: Vec<f32> = frame.iter().zip(&win).map(|(a, w)| a * w).collect();
        fft.process(&mut b, &mut spec).ok()?;
        let mag: Vec<f32> = spec.iter().map(|c| c.norm()).collect();
        for i in 2..mag.len() - 1 {
            let f = i as f64 * rate / N as f64;
            if !(55.0..1800.0).contains(&f) || mag[i] < mag[i - 1] || mag[i] < mag[i + 1] {
                continue;
            }
            let d = (mag[i + 1] - mag[i - 1]) / (2.0 * (2.0 * mag[i] - mag[i - 1] - mag[i + 1])).max(1e-9);
            let f = (i as f64 + d.clamp(-0.5, 0.5) as f64) * rate / N as f64;
            let note = 69.0 + 12.0 * (f / 440.0).log2();
            let near = note.round();
            if (note - near).abs() < 0.35 {
                chroma[(near as i64).rem_euclid(12) as usize] += (mag[i] as f64).sqrt();
            }
        }
    }
    if chroma.iter().sum::<f64>() < 1e-6 {
        return None;
    }
    const MAJ: [f64; 12] = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
    const MIN: [f64; 12] = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
    let corr = |profile: &[f64; 12], pc: usize| {
        let (ma, mb) = (chroma.iter().sum::<f64>() / 12.0, profile.iter().sum::<f64>() / 12.0);
        let (mut num, mut a, mut b) = (0.0, 0.0, 0.0);
        for i in 0..12 {
            let (x, y) = (chroma[(i + pc) % 12] - ma, profile[i] - mb);
            num += x * y;
            a += x * x;
            b += y * y;
        }
        num / (a * b).sqrt().max(1e-12)
    };
    (0..12)
        .flat_map(|pc| [(corr(&MAJ, pc), pc, false), (corr(&MIN, pc), pc, true)])
        .max_by(|a, b| a.0.total_cmp(&b.0))
        .map(|(_, pc, minor)| (pc, minor))
}

#[cfg(test)]
mod tests {
    use super::super::synth::{SynthSource, TRACKS, find};
    use super::*;

    struct Tone(Vec<Frame>, usize);
    impl Source for Tone {
        fn rate(&self) -> u32 {
            48000
        }
        fn duration(&self) -> f64 {
            self.0.len() as f64 / 48000.0
        }
        fn read(&mut self, out: &mut [Frame]) -> usize {
            let n = out.len().min(self.0.len() - self.1);
            out[..n].copy_from_slice(&self.0[self.1..self.1 + n]);
            self.1 += n;
            n
        }
        fn seek(&mut self, _: f64) -> Result<(), String> {
            self.1 = 0;
            Ok(())
        }
    }

    #[test]
    fn loudness_reference_tone() {
        // EBU Tech 3341: 1-kHz-Sinus stereo mit -23 dBFS ergibt -23 LUFS.
        let amp = 10f32.powf(-23.0 / 20.0);
        let s: Vec<Frame> = (0..48000 * 5).map(|i| [(i as f32 * 1000.0 * std::f32::consts::TAU / 48000.0).sin() * amp; 2]).collect();
        let a = analyse(&mut Tone(s, 0), || false).unwrap();
        assert!((a.lufs + 23.0).abs() < 0.15, "{}", a.lufs);
    }

    #[test]
    fn silence_has_no_tempo_or_key() {
        let a = analyse(&mut Tone(vec![[0.0; 2]; 48000 * 12], 0), || false).unwrap();
        assert!(a.bpm.is_none() && a.key.is_none());
        assert_eq!(a.lufs, -70.0);
    }

    #[test]
    fn camelot_wheel() {
        assert_eq!(camelot(0, false), "8B");
        assert_eq!(camelot(9, true), "8A");
        assert_eq!(camelot(7, false), "9B");
        assert_eq!(camelot(4, true), "9A");
        assert_eq!(camelot(5, true), "4A");
    }

    #[test]
    fn detects_tempo_and_beat_of_demo_tracks() {
        let handles: Vec<_> = ["signalrot", "glashaus", "nachtfaehre", "tiefdruck"]
            .map(|k| std::thread::spawn(move || (k, analyse(&mut SynthSource::new(find(k).unwrap()), || false).unwrap())))
            .into_iter()
            .collect();
        for h in handles {
            let (k, a) = h.join().unwrap();
            let want = find(k).unwrap().bpm;
            let bpm = a.bpm.unwrap();
            assert!((bpm - want).abs() < 0.1, "{k}: {bpm} statt {want}");
            let beat = 60.0 / want;
            let off = (a.first_beat / beat).fract();
            let off = off.min(1.0 - off) * beat;
            assert!(off < 0.03, "{k}: Beat um {off:.3} s versetzt");
        }
    }

    #[test]
    #[ignore = "Übersicht für die Dokumentation"]
    fn report_all_demo_tracks() {
        for t in TRACKS {
            let a = analyse(&mut SynthSource::new(t), || false).unwrap();
            println!("{:<14} {:>5} -> {:>6.2} ({:.2}) Grundton {} {:?} {:.1} LUFS {:.3}", t.key, t.bpm, a.bpm.unwrap_or(0.0), a.bpm_confidence, t.root % 12, a.key_name, a.lufs, a.first_beat);
        }
    }
}
