use super::Frame;
use serde::{Deserialize, Serialize};
use std::f64::consts::PI;

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum BandKind {
    Peak,
    LowShelf,
    HighShelf,
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
pub struct Band {
    pub freq: f64,
    pub gain: f64,
    pub q: f64,
    pub kind: BandKind,
}

#[derive(Clone, Copy, Debug, Default)]
pub struct Coef {
    b0: f64,
    b1: f64,
    b2: f64,
    a1: f64,
    a2: f64,
}

impl Coef {
    pub const FLAT: Coef = Coef { b0: 1.0, b1: 0.0, b2: 0.0, a1: 0.0, a2: 0.0 };

    fn norm(b: [f64; 3], a: [f64; 3]) -> Self {
        Self { b0: b[0] / a[0], b1: b[1] / a[0], b2: b[2] / a[0], a1: a[1] / a[0], a2: a[2] / a[0] }
    }

    pub fn band(b: &Band, rate: f64) -> Self {
        let w = 2.0 * PI * b.freq.clamp(10.0, rate * 0.45) / rate;
        let (sin, cos) = w.sin_cos();
        let a = 10f64.powf(b.gain / 40.0);
        let alpha = sin / (2.0 * b.q.max(0.05));
        let r = 2.0 * a.sqrt() * alpha;
        match b.kind {
            BandKind::Peak => Self::norm(
                [1.0 + alpha * a, -2.0 * cos, 1.0 - alpha * a],
                [1.0 + alpha / a, -2.0 * cos, 1.0 - alpha / a],
            ),
            BandKind::LowShelf => Self::norm(
                [
                    a * ((a + 1.0) - (a - 1.0) * cos + r),
                    2.0 * a * ((a - 1.0) - (a + 1.0) * cos),
                    a * ((a + 1.0) - (a - 1.0) * cos - r),
                ],
                [
                    (a + 1.0) + (a - 1.0) * cos + r,
                    -2.0 * ((a - 1.0) + (a + 1.0) * cos),
                    (a + 1.0) + (a - 1.0) * cos - r,
                ],
            ),
            BandKind::HighShelf => Self::norm(
                [
                    a * ((a + 1.0) + (a - 1.0) * cos + r),
                    -2.0 * a * ((a - 1.0) + (a + 1.0) * cos),
                    a * ((a + 1.0) + (a - 1.0) * cos - r),
                ],
                [
                    (a + 1.0) - (a - 1.0) * cos + r,
                    2.0 * ((a - 1.0) - (a + 1.0) * cos),
                    (a + 1.0) - (a - 1.0) * cos - r,
                ],
            ),
        }
    }

    /// Vorfilter der K-Bewertung nach BS.1770: Höhenanhebung und Hochpass.
    pub fn k_weighting(rate: f64) -> [Self; 2] {
        let k = (PI * 1_681.974_450_955_533 / rate).tan();
        let q = 0.707_175_236_955_419_6;
        let vh = 10f64.powf(3.999_843_853_973_347 / 20.0);
        let vb = vh.powf(0.499_666_774_154_541_6);
        let shelf = Self::norm(
            [vh + vb * k / q + k * k, 2.0 * (k * k - vh), vh - vb * k / q + k * k],
            [1.0 + k / q + k * k, 2.0 * (k * k - 1.0), 1.0 - k / q + k * k],
        );
        let k = (PI * 38.135_470_876_024_44 / rate).tan();
        let q = 0.500_327_037_323_877_3;
        let a0 = 1.0 + k / q + k * k;
        let pass = Self { b0: 1.0, b1: -2.0, b2: 1.0, a1: 2.0 * (k * k - 1.0) / a0, a2: (1.0 - k / q + k * k) / a0 };
        [shelf, pass]
    }

    pub fn lowpass(freq: f64, q: f64, rate: f64) -> Self {
        let (sin, cos) = (2.0 * PI * freq.clamp(10.0, rate * 0.45) / rate).sin_cos();
        let alpha = sin / (2.0 * q);
        Self::norm(
            [(1.0 - cos) / 2.0, 1.0 - cos, (1.0 - cos) / 2.0],
            [1.0 + alpha, -2.0 * cos, 1.0 - alpha],
        )
    }

    pub fn highpass(freq: f64, q: f64, rate: f64) -> Self {
        let (sin, cos) = (2.0 * PI * freq.clamp(10.0, rate * 0.45) / rate).sin_cos();
        let alpha = sin / (2.0 * q);
        Self::norm(
            [(1.0 + cos) / 2.0, -(1.0 + cos), (1.0 + cos) / 2.0],
            [1.0 + alpha, -2.0 * cos, 1.0 - alpha],
        )
    }

    /// Verstärkung in dB bei einer Frequenz.
    pub fn response(&self, freq: f64, rate: f64) -> f64 {
        let w = 2.0 * PI * freq / rate;
        let (s1, c1) = w.sin_cos();
        let (s2, c2) = (2.0 * w).sin_cos();
        let nr = self.b0 + self.b1 * c1 + self.b2 * c2;
        let ni = -(self.b1 * s1 + self.b2 * s2);
        let dr = 1.0 + self.a1 * c1 + self.a2 * c2;
        let di = -(self.a1 * s1 + self.a2 * s2);
        10.0 * ((nr * nr + ni * ni) / (dr * dr + di * di)).log10()
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Biquad {
    pub c: Coef,
    z: [[f64; 2]; 2],
}

impl Default for Biquad {
    fn default() -> Self {
        Self { c: Coef::FLAT, z: [[0.0; 2]; 2] }
    }
}

impl Biquad {
    #[inline]
    pub fn run(&mut self, f: Frame) -> Frame {
        let mut out = [0f32; 2];
        for ch in 0..2 {
            let x = f[ch] as f64;
            let y = self.c.b0 * x + self.z[ch][0];
            self.z[ch][0] = self.c.b1 * x - self.c.a1 * y + self.z[ch][1];
            self.z[ch][1] = self.c.b2 * x - self.c.a2 * y;
            out[ch] = y as f32;
        }
        out
    }
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub enum Effect {
    #[default]
    None,
    /// Raumklang mit weicher Hallfahne.
    Hall,
    /// Breitere Stereobasis.
    Wide,
    /// Begrenzter Frequenzgang mit leichter Sättigung.
    Tape,
    /// Leise Stellen anheben, laute zurücknehmen.
    Night,
    /// Druck, harter Kick und Breite wie vor einer großen Anlage.
    Festival,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct AudioSettings {
    pub eq_enabled: bool,
    pub bands: Vec<Band>,
    pub auto_preamp: bool,
    pub limiter: bool,
    pub effect: Effect,
    pub effect_amount: f32,
    pub normalize: bool,
    pub crossfade: f64,
    pub beatmatch: bool,
    pub mono: bool,
    /// Die Kurve wirkt über Equalizer APO am ganzen PC. Der eigene Equalizer ruht dann, sonst gälte sie doppelt.
    pub external: bool,
}

impl Default for AudioSettings {
    fn default() -> Self {
        Self {
            eq_enabled: false,
            bands: vec![],
            auto_preamp: true,
            limiter: true,
            effect: Effect::None,
            effect_amount: 0.5,
            normalize: true,
            crossfade: 0.0,
            beatmatch: true,
            mono: false,
            external: false,
        }
    }
}

/// Höchster Punkt der Summenkurve in dB, Grundlage für den automatischen Vorverstärker.
pub fn peak_gain(bands: &[Band], rate: f64) -> f64 {
    let coefs: Vec<Coef> = bands.iter().map(|b| Coef::band(b, rate)).collect();
    (0..200)
        .map(|i| 20.0 * 1000f64.powf(i as f64 / 199.0))
        .filter(|f| *f < rate * 0.45)
        .map(|f| coefs.iter().map(|c| c.response(f, rate)).sum::<f64>())
        .fold(0.0, f64::max)
}

struct Reverb {
    combs: Vec<(Vec<f32>, usize, f32)>,
    allpass: Vec<(Vec<f32>, usize)>,
}

impl Reverb {
    fn new(rate: f64) -> Self {
        let s = rate / 44100.0;
        let len = |n: usize| vec![0.0; (n as f64 * s) as usize];
        Self {
            combs: [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617]
                .iter()
                .map(|n| (len(*n), 0, 0.0))
                .collect(),
            allpass: [556, 441, 341, 225].iter().map(|n| (len(*n), 0)).collect(),
        }
    }

    fn run(&mut self, x: f32) -> Frame {
        let input = x * 0.03;
        let (mut l, mut r) = (0f32, 0f32);
        for (i, (buf, at, lp)) in self.combs.iter_mut().enumerate() {
            let y = buf[*at];
            *lp = y * 0.75 + *lp * 0.25;
            buf[*at] = input + *lp * 0.84;
            *at = (*at + 1) % buf.len();
            if i % 2 == 0 { l += y } else { r += y }
        }
        for (i, (buf, at)) in self.allpass.iter_mut().enumerate() {
            let target = if i % 2 == 0 { &mut l } else { &mut r };
            let y = buf[*at];
            buf[*at] = *target + y * 0.5;
            *target = y - *target;
            *at = (*at + 1) % buf.len();
        }
        [l * 1.8, r * 1.8]
    }
}

/// Teilt bei 120 Hz. Unten: mono, mehr Anschlag, warme Obertöne. Oben: breiter, dichter und etwas Weite.
/// Der Raum bekommt keinen Bass, sonst verschwimmt der Kick.
struct Festival {
    low: [Biquad; 2],
    air: Biquad,
    fast: f32,
    slow: f32,
    /// Anstieg und Abfall der schnellen, danach der langsamen Hüllkurve.
    pace: [f32; 4],
}

impl Festival {
    fn new(rate: f64) -> Self {
        let mut low = [Biquad::default(); 2];
        low.iter_mut().for_each(|b| b.c = Coef::lowpass(120.0, 0.707, rate));
        let air = Biquad { c: Coef::highpass(320.0, 0.707, rate), ..Default::default() };
        let pace = [0.001, 0.045, 0.03, 0.16].map(|s: f64| (1.0 - (-1.0 / (s * rate)).exp()) as f32);
        Self { low, air, fast: 0.0, slow: 0.0, pace }
    }

    fn run(&mut self, x: Frame, m: f32, room: &mut Reverb) -> Frame {
        let once = self.low[0].run(x);
        let low = self.low[1].run(once);
        // Als Rest gebildet, dadurch ergibt Stärke 0 genau das Original.
        let high = [x[0] - low[0], x[1] - low[1]];

        let sub = (low[0] + low[1]) * 0.5;
        let level = sub.abs();
        let toward = |env: f32, up: f32, down: f32| env + (level - env) * if level > env { up } else { down };
        self.fast = toward(self.fast, self.pace[0], self.pace[1]);
        self.slow = toward(self.slow, self.pace[2], self.pace[3]);
        // Nur der Anschlag wird lauter, ein stehender Bass nicht.
        let punch = (self.fast / (self.slow + 0.02) - 1.0).clamp(0.0, 1.4);
        let gain = 1.0 + m * (0.18 + 0.45 * punch);
        let heavy = |v: f32| {
            let v = v * gain;
            v + ((v * 2.0).tanh() * 0.62 - v) * 0.5 * m
        };
        let kick = |v: f32| heavy(v + (sub - v) * m);

        let (mid, side) = ((high[0] + high[1]) * 0.5, (high[0] - high[1]) * 0.5 * (1.0 + m * 0.4));
        let dense = |v: f32| v + ((v * 1.6).tanh() * 0.78 - v) * 0.45 * m;
        let far = self.air.run(x);
        let w = room.run(far[0] + far[1]);
        [kick(low[0]) + dense(mid + side) + w[0] * 0.16 * m, kick(low[1]) + dense(mid - side) + w[1] * 0.16 * m]
    }
}

struct Limiter {
    delay: Vec<Frame>,
    at: usize,
    gain: f32,
    hold: usize,
    release: f32,
}

const CEILING: f32 = 0.98;

impl Limiter {
    fn new(rate: f64) -> Self {
        Self {
            delay: vec![[0.0; 2]; (rate * 0.004) as usize],
            at: 0,
            gain: 1.0,
            hold: 0,
            release: (1.0 / (rate * 0.08)) as f32,
        }
    }

    fn run(&mut self, x: Frame) -> Frame {
        let peak = x[0].abs().max(x[1].abs());
        let want = if peak > CEILING { CEILING / peak } else { 1.0 };
        self.delay[self.at] = x;
        self.at = (self.at + 1) % self.delay.len();
        self.gain = self.gain.min(want);
        if want < 1.0 {
            // Erst lösen, wenn die Spitze den Vorlaufpuffer verlassen hat.
            self.hold = self.delay.len();
        } else if self.hold > 0 {
            self.hold -= 1;
        } else {
            self.gain += (1.0 - self.gain) * self.release;
        }
        let y = self.delay[self.at];
        [y[0] * self.gain, y[1] * self.gain]
    }
}

pub struct Master {
    rate: f64,
    settings: AudioSettings,
    current: Vec<Band>,
    filters: Vec<Biquad>,
    preamp: f32,
    preamp_target: f32,
    effect_mix: f32,
    active_effect: Effect,
    reverb: Reverb,
    tape: [Biquad; 2],
    festival: Festival,
    env: f32,
    limiter: Limiter,
}

pub const MAX_BANDS: usize = 10;

impl Master {
    pub fn new(rate: f64) -> Self {
        let mut tape = [Biquad::default(); 2];
        tape[0].c = Coef::lowpass(6500.0, 0.7, rate);
        tape[1].c = Coef::highpass(90.0, 0.7, rate);
        Self {
            rate,
            settings: AudioSettings::default(),
            current: vec![],
            filters: vec![],
            preamp: 1.0,
            preamp_target: 1.0,
            effect_mix: 0.0,
            active_effect: Effect::None,
            reverb: Reverb::new(rate),
            tape,
            festival: Festival::new(rate),
            env: 0.0,
            limiter: Limiter::new(rate),
        }
    }

    pub fn apply(&mut self, s: &AudioSettings) {
        self.settings = s.clone();
        self.settings.eq_enabled = s.eq_enabled && !s.external;
        self.settings.bands.truncate(MAX_BANDS);
        let bands = &self.settings.bands;
        while self.current.len() < bands.len() {
            let mut b = bands[self.current.len()];
            b.gain = 0.0;
            self.current.push(b);
            self.filters.push(Biquad::default());
        }
        let boost = if self.settings.eq_enabled && s.auto_preamp { peak_gain(bands, self.rate) } else { 0.0 };
        self.preamp_target = 10f32.powf(-boost as f32 / 20.0);
    }

    /// Nähert Bänder schrittweise an, damit Regler beim Ziehen nicht knacken.
    fn glide(&mut self) {
        let on = self.settings.eq_enabled;
        for i in 0..self.current.len() {
            let target = self.settings.bands.get(i).copied();
            let c = &mut self.current[i];
            let want = target.map_or(0.0, |t| if on { t.gain } else { 0.0 });
            if let Some(t) = target {
                c.kind = t.kind;
                c.freq += (t.freq - c.freq) * 0.3;
                c.q += (t.q - c.q) * 0.3;
            }
            c.gain += (want - c.gain) * 0.3;
            if (want - c.gain).abs() < 0.001 {
                c.gain = want;
            }
            self.filters[i].c = if c.gain == 0.0 { Coef::FLAT } else { Coef::band(c, self.rate) };
        }
        self.preamp += (self.preamp_target - self.preamp) * 0.3;
        if self.active_effect != self.settings.effect {
            self.effect_mix *= 0.6;
            if self.effect_mix < 0.01 {
                self.active_effect = self.settings.effect;
            }
        } else {
            self.effect_mix += (self.settings.effect_amount - self.effect_mix) * 0.2;
        }
    }

    pub fn run(&mut self, block: &mut [Frame]) {
        for chunk in block.chunks_mut(64) {
            self.glide();
            for f in chunk {
                let mut x = *f;
                for b in &mut self.filters {
                    x = b.run(x);
                }
                x = [x[0] * self.preamp, x[1] * self.preamp];
                x = self.effect(x);
                if self.settings.mono {
                    let m = (x[0] + x[1]) * 0.5;
                    x = [m, m];
                }
                *f = if self.settings.limiter { self.limiter.run(x) } else { x.map(|v| v.clamp(-1.0, 1.0)) };
            }
        }
    }

    fn effect(&mut self, x: Frame) -> Frame {
        let m = self.effect_mix;
        match self.active_effect {
            Effect::None => x,
            Effect::Hall => {
                let w = self.reverb.run(x[0] + x[1]);
                [x[0] * (1.0 - m * 0.25) + w[0] * m, x[1] * (1.0 - m * 0.25) + w[1] * m]
            }
            Effect::Wide => {
                let (mid, side) = ((x[0] + x[1]) * 0.5, (x[0] - x[1]) * 0.5 * (1.0 + m * 1.4));
                [mid + side, mid - side]
            }
            Effect::Tape => {
                let low = self.tape[0].run(x);
                let y = self.tape[1].run(low);
                let sat = |v: f32| (v * 1.6).tanh() / 1.25;
                [x[0] + (sat(y[0]) - x[0]) * m, x[1] + (sat(y[1]) - x[1]) * m]
            }
            Effect::Festival => self.festival.run(x, m, &mut self.reverb),
            Effect::Night => {
                let level = x[0].abs().max(x[1].abs());
                let k = if level > self.env { 0.01 } else { 0.00015 };
                self.env += (level - self.env) * k;
                let gain = (0.25 / self.env.max(0.03)).powf(0.55 * m);
                [x[0] * gain, x[1] * gain]
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn band(freq: f64, gain: f64, kind: BandKind) -> Band {
        Band { freq, gain, q: 1.0, kind }
    }

    #[test]
    fn peak_band_hits_its_gain_at_center() {
        let c = Coef::band(&band(1000.0, 5.0, BandKind::Peak), 48000.0);
        assert!((c.response(1000.0, 48000.0) - 5.0).abs() < 0.01);
        assert!(c.response(30.0, 48000.0).abs() < 0.2);
    }

    #[test]
    fn processed_signal_matches_response() {
        let rate = 48000.0;
        let mut m = Master::new(rate);
        m.apply(&AudioSettings {
            eq_enabled: true,
            auto_preamp: false,
            limiter: false,
            bands: vec![band(400.0, -6.0, BandKind::Peak)],
            ..Default::default()
        });
        let mut s: Vec<Frame> = (0..48000)
            .map(|i| [(2.0 * PI * 400.0 * i as f64 / rate).sin() as f32 * 0.5; 2])
            .collect();
        m.run(&mut s);
        let peak = s[24000..].iter().fold(0f32, |a, f| a.max(f[0].abs()));
        assert!((20.0 * (peak / 0.5).log10() + 6.0).abs() < 0.1, "{peak}");
    }

    #[test]
    fn auto_preamp_compensates_boost() {
        let bands = [band(60.0, 5.0, BandKind::LowShelf), band(150.0, 4.0, BandKind::Peak)];
        let g = peak_gain(&bands, 48000.0);
        assert!(g > 5.0 && g < 9.0, "{g}");
    }

    #[test]
    fn curve_rests_while_the_whole_pc_uses_it() {
        let mut m = Master::new(48000.0);
        m.apply(&AudioSettings { eq_enabled: true, external: true, limiter: false, bands: vec![band(55.0, 6.0, BandKind::LowShelf)], ..Default::default() });
        let dry = beat(48000.0);
        let mut s = dry.clone();
        m.run(&mut s);
        assert!(dry.iter().zip(&s).all(|(a, b)| (a[1] - b[1]).abs() < 1e-6));
    }

    #[test]
    fn limiter_never_exceeds_ceiling() {
        let mut m = Master::new(48000.0);
        m.apply(&AudioSettings::default());
        let mut s: Vec<Frame> = (0..48000)
            .map(|i| {
                let v = (i as f32 * 0.05).sin() * if i % 9000 < 300 { 4.0 } else { 0.4 };
                [v, -v]
            })
            .collect();
        m.run(&mut s);
        let peak = s.iter().fold(0f32, |a, f| a.max(f[0].abs()).max(f[1].abs()));
        assert!(peak <= CEILING + 1e-4, "{peak}");
    }

    /// Vier Kicks je Sekunde bei 55 Hz, dazu ein ruhiger Ton in den Höhen, der nur links liegt.
    fn beat(rate: f64) -> Vec<Frame> {
        (0..(rate * 3.0) as usize)
            .map(|i| {
                let t = i as f64 / rate;
                let kick = (2.0 * PI * 55.0 * t).sin() * (-(t % 0.25) * 18.0).exp() * 0.5;
                [(kick + (2.0 * PI * 3000.0 * t).sin() * 0.1) as f32, kick as f32]
            })
            .collect()
    }

    fn through(effect: Effect, amount: f32) -> Vec<Frame> {
        let mut m = Master::new(48000.0);
        m.apply(&AudioSettings { effect, effect_amount: amount, limiter: false, ..Default::default() });
        let mut s = beat(48000.0);
        m.run(&mut s);
        s.split_off(48000)
    }

    #[test]
    fn festival_hits_harder_without_clipping() {
        let (dry, same, wet) = (through(Effect::None, 0.0), through(Effect::Festival, 0.0), through(Effect::Festival, 1.0));
        assert!(dry.iter().zip(&same).all(|(a, b)| (a[0] - b[0]).abs() < 1e-4), "Stärke 0 verändert den Ton");
        // Anschlag: die ersten 30 ms jedes Kicks. Ausklang: der Rest.
        let energy = |s: &[Frame], hit: bool| {
            let part = s.iter().enumerate().filter(|(i, _)| (i % 12000 < 1440) == hit).map(|(_, f)| (f[1] * f[1]) as f64);
            part.sum::<f64>().sqrt()
        };
        let (hit, tail) = (energy(&wet, true) / energy(&dry, true), energy(&wet, false) / energy(&dry, false));
        assert!(hit > 1.12 && hit > tail, "Anschlag {hit:.2}, Ausklang {tail:.2}");
        assert!(wet.iter().flatten().all(|v| v.abs() < 1.0));
    }

    #[test]
    fn effects_stay_finite() {
        for e in [Effect::Hall, Effect::Wide, Effect::Tape, Effect::Night, Effect::Festival] {
            let mut m = Master::new(48000.0);
            m.apply(&AudioSettings { effect: e, effect_amount: 1.0, ..Default::default() });
            let mut s: Vec<Frame> = (0..48000).map(|i| [(i as f32 * 0.03).sin() * 0.7; 2]).collect();
            m.run(&mut s);
            assert!(s.iter().all(|f| f[0].is_finite() && f[0].abs() <= 1.0), "{e:?}");
        }
    }
}
