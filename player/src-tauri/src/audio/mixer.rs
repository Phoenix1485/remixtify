use super::{
    Frame,
    dsp::{AudioSettings, Biquad, Coef, Master},
    resample::{Resampler, Stretch},
    source::Source,
};
use serde::{Deserialize, Serialize};
use std::f64::consts::PI;

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum VolumeCurve {
    /// Konstante Leistung: cos und sin.
    Smooth,
    Linear,
    /// B steigt zuerst, A fällt erst danach.
    Overlap,
    /// B kommt spät und schnell.
    Rise,
    /// Harter Wechsel in der Mitte.
    Cut,
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum EqCurve {
    None,
    /// Bass wechselt in der Mitte zügig von A zu B.
    BassSwap,
    /// Bass wandert über die ganze Dauer.
    BassGlide,
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum FilterCurve {
    None,
    LowpassOut,
    HighpassOut,
    HighpassIn,
    EchoOut,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Transition {
    pub preset: String,
    /// Sekunden im auslaufenden Titel.
    pub start_out: f64,
    /// Sekunden im einsetzenden Titel.
    pub start_in: f64,
    pub duration: f64,
    pub volume: VolumeCurve,
    pub eq: EqCurve,
    pub filter: FilterCurve,
    pub beatmatch: bool,
}

/// Pegel für A und B bei normierter Zeit u.
pub fn gains(curve: VolumeCurve, u: f64) -> (f64, f64) {
    let u = u.clamp(0.0, 1.0);
    match curve {
        VolumeCurve::Smooth => ((PI * u / 2.0).cos(), (PI * u / 2.0).sin()),
        VolumeCurve::Linear => (1.0 - u, u),
        VolumeCurve::Overlap => {
            ((PI / 2.0 * ((u - 0.5) * 2.0).max(0.0)).cos(), (PI / 2.0 * (u * 2.0).min(1.0)).sin())
        }
        VolumeCurve::Rise => ((PI * u.powi(3) / 2.0).cos(), u.powf(2.2)),
        VolumeCurve::Cut => {
            let k = ((u - 0.5) * 60.0 + 0.5).clamp(0.0, 1.0);
            (1.0 - k, k)
        }
    }
}

pub struct Deck {
    pub id: u64,
    source: Box<dyn Source>,
    stretch: Stretch,
    resampler: Resampler,
    out_rate: f64,
    pub position: f64,
    pub duration: f64,
    pub gain: f32,
    /// Benutzertempo, etwa für Podcasts.
    pub speed: f64,
    /// Zusatztempo aus dem Beatmatching, gleitet nach dem Übergang zu 1.
    pub sync: f64,
    pub eof: bool,
    scratch: Vec<Frame>,
    low: Biquad,
    sweep: Biquad,
    echo: Vec<Frame>,
    echo_at: usize,
}

impl Deck {
    pub fn new(id: u64, source: Box<dyn Source>, out_rate: f64, gain: f32, speed: f64) -> Self {
        let rate = source.rate();
        Self {
            id,
            duration: source.duration(),
            stretch: Stretch::new(rate),
            resampler: Resampler::new(rate, out_rate as u32),
            source,
            out_rate,
            position: 0.0,
            gain,
            speed,
            sync: 1.0,
            eof: false,
            scratch: vec![],
            low: Biquad::default(),
            sweep: Biquad::default(),
            echo: vec![],
            echo_at: 0,
        }
    }

    pub fn seek(&mut self, t: f64) -> Result<(), String> {
        self.source.seek(t)?;
        self.stretch.reset();
        self.resampler.reset();
        self.position = t.max(0.0);
        self.eof = false;
        Ok(())
    }

    pub fn into_source(self) -> Box<dyn Source> {
        self.source
    }

    /// Übernimmt die Quelle in ein Deck mit anderer Ausgaberate.
    pub fn rehome(self, out_rate: f64) -> Self {
        Self::new(self.id, self.source, out_rate, self.gain, self.speed)
    }

    pub fn tempo(&self) -> f64 {
        self.speed * self.sync
    }

    pub fn render(&mut self, out: &mut [Frame]) -> usize {
        self.stretch.tempo = self.tempo();
        let need = if self.resampler.is_identity() { out.len() } else { self.resampler.needed(out.len()) };
        self.scratch.resize(need, [0.0; 2]);
        let mut got = 0;
        while got < need && !self.eof {
            let src = &mut self.source;
            let n = self.stretch.pull(&mut self.scratch[got..], |b| src.read(b));
            if n == 0 {
                self.eof = true;
            }
            got += n;
        }
        let n = if self.resampler.is_identity() {
            out[..got].copy_from_slice(&self.scratch[..got]);
            got
        } else {
            self.resampler.push(&self.scratch[..got]);
            self.resampler.pull(out)
        };
        self.position += n as f64 * self.tempo() / self.out_rate;
        out[n..].fill([0.0; 2]);
        n
    }
}

#[derive(Debug, PartialEq, Clone, Copy)]
pub enum MixEvent {
    /// Der zweite Titel ist jetzt der laufende.
    Switched { to: u64 },
    /// Kein Folgetitel geladen und Quelle zu Ende.
    Ended { id: u64 },
}

pub struct Mixer {
    pub rate: f64,
    pub a: Option<Deck>,
    pub b: Option<Deck>,
    pub plan: Option<Transition>,
    in_transition: bool,
    switched: bool,
    glide_from: f64,
    glide_left: f64,
    pub master: Master,
    buf_a: Vec<Frame>,
    buf_b: Vec<Frame>,
}

const GLIDE: f64 = 8.0;

impl Mixer {
    pub fn new(rate: f64) -> Self {
        Self {
            rate,
            a: None,
            b: None,
            plan: None,
            in_transition: false,
            switched: false,
            glide_from: 1.0,
            glide_left: 0.0,
            master: Master::new(rate),
            buf_a: vec![],
            buf_b: vec![],
        }
    }

    pub fn apply(&mut self, s: &AudioSettings) {
        self.master.apply(s);
    }

    pub fn start(&mut self, deck: Deck) {
        self.a = Some(deck);
        self.drop_next();
        self.glide_left = 0.0;
    }

    pub fn drop_next(&mut self) {
        self.b = None;
        self.plan = None;
        self.in_transition = false;
        self.switched = false;
    }

    pub fn set_next(&mut self, deck: Deck, plan: Option<Transition>) {
        self.b = Some(deck);
        self.plan = plan;
        self.in_transition = false;
        self.switched = false;
    }

    pub fn in_transition(&self) -> bool {
        self.in_transition
    }

    /// Der Titel, der aus Sicht der Oberfläche gerade läuft.
    pub fn current(&self) -> Option<&Deck> {
        if self.switched { self.b.as_ref() } else { self.a.as_ref() }
    }

    pub fn seek(&mut self, t: f64) -> Result<(), String> {
        if self.in_transition {
            if self.switched {
                self.a = self.b.take();
            }
            self.drop_next();
        }
        self.glide_left = 0.0;
        if let Some(a) = &mut self.a {
            a.sync = 1.0;
            a.seek(t)?;
        }
        Ok(())
    }

    pub fn render(&mut self, out: &mut [Frame], events: &mut Vec<MixEvent>) {
        out.fill([0.0; 2]);
        let mut done = 0;
        while done < out.len() {
            let want = out.len() - done;
            let Some(a) = self.a.as_mut() else { break };
            if self.glide_left > 0.0 {
                let u = self.glide_left / GLIDE;
                a.sync = 1.0 + (self.glide_from - 1.0) * u * u * (3.0 - 2.0 * u);
                self.glide_left -= want as f64 / self.rate;
                if self.glide_left <= 0.0 {
                    a.sync = 1.0;
                }
            }
            let to_plan = match &self.plan {
                Some(p) if self.b.is_some() && !self.in_transition => {
                    Some(((p.start_out - a.position) / a.tempo() * self.rate).round().max(0.0) as usize)
                }
                _ => None,
            };
            if to_plan == Some(0) {
                self.begin_transition();
                continue;
            }
            if self.in_transition {
                let n = want.min(128);
                self.render_transition(&mut out[done..done + n], events);
                done += n;
                continue;
            }
            let n = want.min(to_plan.unwrap_or(want));
            let a = self.a.as_mut().unwrap();
            let got = a.render(&mut out[done..done + n]);
            let g = a.gain;
            for f in &mut out[done..done + got] {
                *f = [f[0] * g, f[1] * g];
            }
            done += got;
            if got < n {
                // Lückenloser Anschluss, wenn kein Übergang geplant war.
                let id = a.id;
                match self.b.take() {
                    Some(b) => {
                        events.push(MixEvent::Switched { to: b.id });
                        self.a = Some(b);
                        self.drop_next();
                    }
                    None => {
                        events.push(MixEvent::Ended { id });
                        self.a = None;
                    }
                }
            }
        }
        self.master.run(out);
    }

    fn begin_transition(&mut self) {
        self.in_transition = true;
        self.switched = false;
        if let (Some(b), Some(p)) = (&mut self.b, &self.plan)
            && b.seek(p.start_in).is_err()
        {
            b.eof = true;
        }
    }

    fn render_transition(&mut self, out: &mut [Frame], events: &mut Vec<MixEvent>) {
        let (Some(a), Some(b), Some(p)) = (&mut self.a, &mut self.b, &self.plan) else {
            self.drop_next();
            return;
        };
        let n = out.len();
        let elapsed = (a.position - p.start_out) / a.tempo();
        let u = (elapsed / p.duration.max(0.01)).clamp(0.0, 1.0);
        let u1 = ((elapsed + n as f64 / self.rate) / p.duration.max(0.01)).clamp(0.0, 1.0);
        self.buf_a.resize(n, [0.0; 2]);
        self.buf_b.resize(n, [0.0; 2]);
        let got_a = a.render(&mut self.buf_a);
        b.render(&mut self.buf_b);

        let shelf = |db: f64| Coef::band(&super::dsp::Band { freq: 180.0, gain: db, q: 0.7, kind: super::dsp::BandKind::LowShelf }, self.rate);
        let bass = match p.eq {
            EqCurve::None => None,
            EqCurve::BassSwap => Some(((u - 0.5) * 12.0 + 0.5).clamp(0.0, 1.0)),
            EqCurve::BassGlide => Some(u),
        };
        (a.low.c, b.low.c) = match bass {
            Some(k) => (shelf(-26.0 * k), shelf(-26.0 * (1.0 - k))),
            None => (Coef::FLAT, Coef::FLAT),
        };
        let sweep = |from: f64, to: f64, k: f64| from * (to / from).powf(k);
        a.sweep.c = match p.filter {
            FilterCurve::LowpassOut => Coef::lowpass(sweep(18000.0, 260.0, u), 0.9, self.rate),
            FilterCurve::HighpassOut => Coef::highpass(sweep(20.0, 2400.0, u), 0.9, self.rate),
            _ => Coef::FLAT,
        };
        b.sweep.c = match p.filter {
            FilterCurve::HighpassIn => Coef::highpass(sweep(1800.0, 20.0, u), 0.8, self.rate),
            _ => Coef::FLAT,
        };
        if p.filter == FilterCurve::EchoOut && a.echo.is_empty() {
            a.echo = vec![[0.0; 2]; (self.rate * 0.375) as usize];
        }
        let (ga0, gb0) = gains(p.volume, u);
        let (ga1, gb1) = gains(p.volume, u1);
        for (i, o) in out.iter_mut().enumerate() {
            let k = i as f64 / n as f64;
            let ga = ((ga0 + (ga1 - ga0) * k) as f32) * a.gain;
            let gb = ((gb0 + (gb1 - gb0) * k) as f32) * b.gain;
            let mut x = a.sweep.run(a.low.run(self.buf_a[i]));
            if !a.echo.is_empty() {
                let e = a.echo[a.echo_at];
                a.echo[a.echo_at] = [x[0] * 0.6 + e[1] * 0.62, x[1] * 0.6 + e[0] * 0.62];
                a.echo_at = (a.echo_at + 1) % a.echo.len();
                let wet = (u as f32 * 1.6).min(1.0) * (1.0 - u1 as f32);
                x = [x[0] * ga + e[0] * wet * a.gain, x[1] * ga + e[1] * wet * a.gain];
            } else {
                x = [x[0] * ga, x[1] * ga];
            }
            let y = b.sweep.run(b.low.run(self.buf_b[i]));
            *o = [x[0] + y[0] * gb, x[1] + y[1] * gb];
        }
        if u1 >= 0.5 && !self.switched {
            self.switched = true;
            events.push(MixEvent::Switched { to: b.id });
        }
        if u1 >= 1.0 || got_a < n {
            if !self.switched {
                events.push(MixEvent::Switched { to: b.id });
            }
            let mut b = self.b.take().unwrap();
            b.low = Biquad::default();
            b.sweep = Biquad::default();
            self.glide_from = b.sync;
            self.glide_left = if (b.sync - 1.0).abs() > 1e-4 { GLIDE } else { 0.0 };
            self.a = Some(b);
            self.drop_next();
        }
    }
}

/// Taktdaten eines Titels, soweit die Analyse sie hergibt.
#[derive(Clone, Copy, Debug, Default)]
pub struct Beat {
    pub bpm: Option<f64>,
    pub confidence: f64,
    pub first: f64,
    pub duration: f64,
}

impl Beat {
    pub fn reliable(&self) -> Option<f64> {
        self.bpm.filter(|_| self.confidence >= 0.35)
    }
    fn bar(&self) -> Option<f64> {
        self.reliable().map(|b| 240.0 / b)
    }
}

pub const PRESETS: [(&str, VolumeCurve, EqCurve, FilterCurve); 11] = [
    ("auto", VolumeCurve::Smooth, EqCurve::BassSwap, FilterCurve::None),
    ("fade", VolumeCurve::Smooth, EqCurve::None, FilterCurve::None),
    ("rise", VolumeCurve::Rise, EqCurve::None, FilterCurve::HighpassIn),
    ("blend", VolumeCurve::Overlap, EqCurve::BassSwap, FilterCurve::None),
    ("wave", VolumeCurve::Smooth, EqCurve::BassGlide, FilterCurve::HighpassOut),
    ("melt", VolumeCurve::Smooth, EqCurve::BassGlide, FilterCurve::LowpassOut),
    ("slam", VolumeCurve::Cut, EqCurve::None, FilterCurve::None),
    ("dissolve", VolumeCurve::Linear, EqCurve::None, FilterCurve::LowpassOut),
    ("surge", VolumeCurve::Overlap, EqCurve::BassSwap, FilterCurve::HighpassOut),
    ("echo", VolumeCurve::Smooth, EqCurve::None, FilterCurve::EchoOut),
    ("none", VolumeCurve::Cut, EqCurve::None, FilterCurve::None),
];

/// Tempoverhältnis, mit dem B zu A passt, inklusive halbem und doppeltem Tempo.
pub fn sync_ratio(a: &Beat, b: &Beat) -> Option<f64> {
    let (x, y) = (a.reliable()?, b.reliable()?);
    [x / y, 2.0 * x / y, x / (2.0 * y)].into_iter().find(|r| (r - 1.0).abs() <= 0.08)
}

/// Automatischer Übergang der angegebenen Länge, an Takten ausgerichtet, wenn das Raster trägt.
pub fn auto_transition(a: &Beat, b: &Beat, seconds: f64, beatmatch: bool) -> Option<Transition> {
    let room = (a.duration * 0.4).min(b.duration * 0.4);
    if seconds <= 0.05 || room < 1.0 {
        return None;
    }
    let (_, volume, mut eq, filter) = PRESETS[0];
    let mut duration = seconds.min(room);
    let mut start_out = a.duration - duration;
    let mut start_in = 0.0;
    let matched = beatmatch && sync_ratio(a, b).is_some();
    if let Some(bar) = a.bar() {
        let bars = (duration / bar).round().max(1.0);
        duration = bars * bar;
        start_out = a.first + ((a.duration - 1.0 - duration - a.first) / bar).floor() * bar;
        start_in = if b.reliable().is_some() { b.first } else { 0.0 };
    } else {
        eq = EqCurve::None;
    }
    if start_out <= 0.0 {
        return None;
    }
    Some(Transition { preset: "auto".into(), start_out, start_in, duration, volume, eq, filter, beatmatch: matched })
}

/// Übergang im DJ-Mix. Was in Tempo und Tonart passt, liegt lange übereinander, alles andere wechselt schnell.
pub fn dj_transition(a: &Beat, b: &Beat, keys_fit: bool) -> Option<Transition> {
    let (bars, id) = match (sync_ratio(a, b).is_some(), keys_fit) {
        (true, true) => (16.0, "blend"),
        (true, false) => (8.0, "surge"),
        (false, _) => (4.0, "echo"),
    };
    let seconds = a.bar().map_or(6.0, |bar| bars * bar).min(32.0);
    let mut t = auto_transition(a, b, seconds, true)?;
    let (_, volume, eq, filter) = PRESETS.into_iter().find(|p| p.0 == id)?;
    t.volume = volume;
    t.filter = filter;
    t.eq = if a.reliable().is_some() { eq } else { EqCurve::None };
    t.preset = id.into();
    Some(t)
}

#[cfg(test)]
mod tests {
    use super::super::synth::{SynthSource, find};
    use super::*;

    fn deck(id: u64, key: &str) -> Deck {
        Deck::new(id, Box::new(SynthSource::new(find(key).unwrap())), 48000.0, 1.0, 1.0)
    }

    fn run(m: &mut Mixer, seconds: f64) -> (Vec<Frame>, Vec<MixEvent>) {
        let mut out = vec![[0.0; 2]; (seconds * m.rate) as usize];
        let mut ev = vec![];
        for c in out.chunks_mut(512) {
            m.render(c, &mut ev);
        }
        (out, ev)
    }

    fn plan(start_out: f64, duration: f64) -> Transition {
        Transition {
            preset: "fade".into(),
            start_out,
            start_in: 0.0,
            duration,
            volume: VolumeCurve::Smooth,
            eq: EqCurve::None,
            filter: FilterCurve::None,
            beatmatch: false,
        }
    }

    #[test]
    fn dj_mix_blends_what_fits_and_cuts_the_rest() {
        let beat = |bpm: f64, confidence: f64| Beat { bpm: Some(bpm), confidence, first: 0.0, duration: 240.0 };
        let fit = dj_transition(&beat(124.0, 0.9), &beat(126.0, 0.9), true).unwrap();
        assert!(fit.beatmatch && fit.preset == "blend" && (fit.duration - 16.0 * 240.0 / 124.0).abs() < 0.01);
        let clash = dj_transition(&beat(124.0, 0.9), &beat(126.0, 0.9), false).unwrap();
        assert!(clash.duration < fit.duration && clash.preset == "surge");
        let far = dj_transition(&beat(124.0, 0.9), &beat(90.0, 0.9), true).unwrap();
        assert!(!far.beatmatch && far.duration < clash.duration);
        assert!(dj_transition(&beat(124.0, 0.1), &beat(90.0, 0.1), true).unwrap().eq == EqCurve::None);
    }

    #[test]
    fn equal_power_holds_everywhere() {
        for i in 0..=20 {
            let (a, b) = gains(VolumeCurve::Smooth, i as f64 / 20.0);
            assert!((a * a + b * b - 1.0).abs() < 1e-9);
        }
        for c in [VolumeCurve::Smooth, VolumeCurve::Linear, VolumeCurve::Overlap, VolumeCurve::Rise, VolumeCurve::Cut] {
            let (a0, b0) = gains(c, 0.0);
            let (a1, b1) = gains(c, 1.0);
            assert!(a0 > 0.999 && b0 < 0.001 && a1 < 0.001 && b1 > 0.999, "{c:?}");
        }
    }

    #[test]
    fn position_follows_speed() {
        let mut m = Mixer::new(48000.0);
        let mut d = deck(1, "signalrot");
        d.speed = 1.5;
        m.start(d);
        run(&mut m, 4.0);
        assert!((m.current().unwrap().position - 6.0).abs() < 0.02);
    }

    #[test]
    fn crossfade_switches_in_the_middle_and_continues() {
        let mut m = Mixer::new(48000.0);
        m.start(deck(1, "signalrot"));
        m.set_next(deck(2, "glashaus"), Some(plan(2.0, 2.0)));
        let (_, ev) = run(&mut m, 2.9);
        assert!(ev.is_empty() && m.in_transition());
        let (_, ev) = run(&mut m, 0.3);
        assert_eq!(ev, [MixEvent::Switched { to: 2 }]);
        let (_, ev) = run(&mut m, 1.8);
        assert!(ev.is_empty() && !m.in_transition());
        assert!((m.current().unwrap().position - 3.0).abs() < 0.02);
    }

    #[test]
    fn gapless_without_plan() {
        let mut m = Mixer::new(48000.0);
        let mut a = deck(1, "signalrot");
        a.seek(a.duration - 0.5).unwrap();
        m.start(a);
        m.set_next(deck(2, "glashaus"), None);
        let (out, ev) = run(&mut m, 1.0);
        assert_eq!(ev, [MixEvent::Switched { to: 2 }]);
        assert!((m.current().unwrap().position - 0.5).abs() < 0.01);
        assert_eq!(out.len(), 48000);
    }

    #[test]
    fn end_without_next() {
        let mut m = Mixer::new(48000.0);
        let mut a = deck(7, "signalrot");
        a.seek(a.duration - 0.2).unwrap();
        m.start(a);
        let (_, ev) = run(&mut m, 0.5);
        assert_eq!(ev, [MixEvent::Ended { id: 7 }]);
        assert!(m.current().is_none());
    }

    #[test]
    fn seek_during_transition_keeps_visible_track() {
        let mut m = Mixer::new(48000.0);
        m.start(deck(1, "signalrot"));
        m.set_next(deck(2, "glashaus"), Some(plan(1.0, 2.0)));
        run(&mut m, 2.5);
        m.seek(30.0).unwrap();
        assert_eq!(m.current().unwrap().id, 2);
        assert!((m.current().unwrap().position - 30.0).abs() < 1e-6);
        assert!(!m.in_transition());
    }

    #[test]
    fn beatmatch_glides_back_to_original_tempo() {
        let mut m = Mixer::new(48000.0);
        m.start(deck(1, "scherbenlicht"));
        let mut b = deck(2, "glashaus");
        b.sync = 124.0 / 126.0;
        let mut p = plan(1.0, 2.0);
        p.beatmatch = true;
        m.set_next(b, Some(p));
        run(&mut m, 3.5);
        assert!(m.current().unwrap().sync < 0.995);
        run(&mut m, 8.5);
        assert_eq!(m.current().unwrap().sync, 1.0);
    }

    #[test]
    fn auto_plan_aligns_to_bars() {
        let a = Beat { bpm: Some(120.0), confidence: 0.9, first: 0.5, duration: 200.0 };
        let b = Beat { bpm: Some(124.0), confidence: 0.9, first: 0.25, duration: 180.0 };
        let p = auto_transition(&a, &b, 15.0, true).unwrap();
        assert_eq!(p.duration, 16.0);
        assert!((((p.start_out - 0.5) / 2.0) - ((p.start_out - 0.5) / 2.0).round()).abs() < 1e-9);
        assert_eq!(p.start_in, 0.25);
        assert!(p.beatmatch);
        assert!(p.start_out + p.duration <= 200.0);
        let weak = Beat { confidence: 0.1, ..a };
        let p = auto_transition(&weak, &b, 5.0, true).unwrap();
        assert!(!p.beatmatch && p.duration == 5.0);
        assert!(auto_transition(&a, &b, 0.0, true).is_none());
    }

    #[test]
    fn sync_ratio_accepts_half_time() {
        let mk = |bpm| Beat { bpm: Some(bpm), confidence: 1.0, first: 0.0, duration: 100.0 };
        assert!((sync_ratio(&mk(90.0), &mk(174.0)).unwrap() - 180.0 / 174.0).abs() < 1e-9);
        assert!(sync_ratio(&mk(90.0), &mk(120.0)).is_none());
    }
}
