//! Demo Provider: eigene, deterministisch erzeugte Stücke.
//! Jede Stimme ist eine reine Funktion der Zeit, deshalb sind Sprünge exakt.
use super::{Frame, source::Source};
use crate::lyrics::{Line, Lyrics, Word};

pub const RATE: u32 = 44100;

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Style {
    Drift,
    House,
    Dub,
    Dawn,
}

pub struct DemoTrack {
    pub key: &'static str,
    pub title: &'static str,
    pub artist: &'static str,
    pub album: &'static str,
    pub cover: Option<&'static str>,
    pub genre: &'static str,
    pub year: i32,
    pub track_no: i32,
    pub bpm: f64,
    /// Grundton als MIDI-Note, Moll oder Dur.
    pub root: i32,
    pub minor: bool,
    pub bars: u32,
    pub style: Style,
    pub seed: u32,
    /// Starttakt der ersten Textzeile und Zeilen, je zwei Takte lang.
    pub lyrics: Option<(u32, &'static [&'static str])>,
}

const NACHT: &[&str] = &[
    "Der letzte Bus ist längst vorbei",
    "Ein Licht im Fenster gegenüber",
    "Der Fluss wird mit der Stadt vertraut",
    "Du zeigst mir drüben unser Haus",
    "",
    "Wir fahren durch die Nacht",
    "Die Brücke zieht an uns vorbei",
    "Der Wind legt sich auf meine Hand",
    "Am Ufer wird es langsam hell",
    "",
    "Und unser Kiosk macht schon auf",
    "Der Kaffee dampft in deiner Hand",
    "Wir bleiben noch ein kleines Stück",
    "",
    "Wir fahren durch die Nacht",
    "Und keiner fragt wohin es geht",
];
const KIOSK: &[&str] = &[
    "Zwei Stühle stehen vor der Tür",
    "Das Radio kennt nur ein Lied",
    "Die Möwen klauen dir dein Brot",
    "Und keiner hat es eilig hier",
    "",
    "Bleib noch, bis die Laternen gehen",
    "Bleib noch, der Abend ist noch jung",
    "Das Wasser trägt die Lichter fort",
    "Und bringt sie morgen wieder her",
    "",
    "Ein Boot zieht leise seinen Strich",
    "Wir zählen Fenster bis es dämmert",
    "Bleib noch, bis die Laternen gehen",
];
const SCHERBEN: &[&str] = &[
    "Tausend Farben auf dem Boden",
    "Jede Scherbe hält ein Licht",
    "Setz sie neu zusammen",
    "Bis ein anderes Bild entsteht",
    "",
    "Halt mich gegen die Sonne",
    "Halt mich gegen das Licht",
    "Was zerbrochen ist, das funkelt",
    "Was ganz ist, tut das nicht",
    "",
    "Tausend Farben auf dem Boden",
    "Und wir tanzen mitten durch",
    "Halt mich gegen die Sonne",
    "Halt mich gegen das Licht",
];
const OCKER: &[&str] = &[
    "Der Sand erzählt vom letzten Jahr",
    "Die Spur ist längst verweht",
    "Ich gehe, bis der Schatten wächst",
    "Und jede Düne mich versteht",
    "",
    "Ocker, Gold und warmer Stein",
    "Der Tag wird langsam weit",
    "Ocker, Gold und nichts dabei",
    "Als eine Handvoll Zeit",
    "",
    "Der Wind schreibt meinen Namen auf",
    "Und wischt ihn wieder fort",
];

macro_rules! track {
    ($key:literal, $title:literal, $artist:literal, $album:literal, $cover:expr, $genre:literal, $year:literal, $no:literal,
     $bpm:literal, $root:literal, $minor:literal, $bars:literal, $style:ident, $seed:literal, $lyr:expr) => {
        DemoTrack {
            key: $key, title: $title, artist: $artist, album: $album, cover: $cover, genre: $genre, year: $year,
            track_no: $no, bpm: $bpm, root: $root, minor: $minor, bars: $bars, style: Style::$style, seed: $seed, lyrics: $lyr,
        }
    };
}

pub const TRACKS: &[DemoTrack] = &[
    track!("nachtfaehre", "Nachtfähre", "Mira West", "Nachtfahrten", Some("nachtfahrten"), "Synthpop", 2026, 1, 104.0, 45, true, 56, Drift, 71, Some((8, NACHT))),
    track!("kiosk", "Kiosk am Kanal", "Mira West", "Nachtfahrten", Some("nachtfahrten"), "Synthpop", 2026, 2, 92.0, 48, false, 48, Dawn, 12, Some((6, KIOSK))),
    track!("letzte-linie", "Letzte Linie", "Mira West", "Letzte Linie", Some("linie"), "Synthpop", 2025, 1, 118.0, 43, true, 64, Drift, 33, None),
    track!("scherbenlicht", "Scherbenlicht", "Fenster Nord", "Mosaik", Some("mosaik"), "House", 2026, 1, 124.0, 41, true, 72, House, 5, Some((16, SCHERBEN))),
    track!("glashaus", "Glashaus", "Fenster Nord", "Mosaik", Some("mosaik"), "House", 2026, 2, 126.0, 48, true, 80, House, 19, None),
    track!("fuge", "Fuge", "Fenster Nord", "Mosaik", Some("mosaik"), "House", 2026, 3, 122.0, 46, false, 64, House, 27, None),
    track!("halde", "Halde", "Ida Sandmann", "Düne", Some("duene"), "Ambient", 2024, 1, 84.0, 50, true, 44, Dawn, 41, None),
    track!("ocker", "Ocker", "Ida Sandmann", "Düne", Some("duene"), "Ambient", 2024, 2, 96.0, 45, false, 44, Dawn, 8, Some((6, OCKER))),
    track!("signalrot", "Signalrot", "Kontor 9", "Signalrot", Some("signalrot"), "Dub Techno", 2026, 1, 132.0, 40, true, 80, Dub, 90, None),
    track!("tiefdruck", "Tiefdruck", "Kontor 9", "Wetterkarte", Some("wetterkarte"), "Dub Techno", 2025, 1, 110.0, 42, true, 56, Dub, 77, None),
    track!("funkloch", "Funkloch", "Kontor 9", "Wetterkarte", Some("wetterkarte"), "Dub Techno", 2025, 2, 120.0, 47, true, 64, Dub, 54, None),
    track!("bokeh", "Bokeh", "Pola Lindgren", "Bokeh", Some("bokeh"), "Downtempo", 2026, 1, 100.0, 44, true, 52, Drift, 63, None),
    track!("formen", "Formenlehre", "Pola Lindgren", "Formenlehre", Some("formen"), "Downtempo", 2025, 1, 108.0, 48, false, 56, Drift, 15, None),
    track!("warteraum", "Warteraum", "Pola Lindgren", "Warteraum", None, "Downtempo", 2023, 1, 90.0, 43, true, 44, Dawn, 29, None),
];

pub fn find(key: &str) -> Option<&'static DemoTrack> {
    TRACKS.iter().find(|t| t.key == key)
}

impl DemoTrack {
    pub fn duration(&self) -> f64 {
        self.bars as f64 * 240.0 / self.bpm + 1.5
    }

    pub fn lyrics(&self) -> Option<Lyrics> {
        let (first, lines) = self.lyrics?;
        let beat = 60_000.0 / self.bpm;
        let mut out = vec![];
        for (i, text) in lines.iter().enumerate().filter(|(_, t)| !t.is_empty()) {
            let start = (first as f64 + i as f64 * 2.0) * 4.0 * beat;
            let weights: Vec<f64> = text.split(' ').map(|w| syllables(w) as f64).collect();
            let step = (6.5 / weights.iter().sum::<f64>()).min(0.75) * beat;
            let mut at = start;
            let mut words = vec![];
            for (word, w) in text.split(' ').zip(&weights) {
                let end = at + w * step;
                words.push(Word { start_ms: at.round() as i64, end_ms: (end - 25.0).round() as i64, text: word.into() });
                at = end;
            }
            out.push(Line {
                start_ms: start.round() as i64,
                end_ms: at.round() as i64,
                text: (*text).into(),
                words,
                translation: None,
                voice: 0,
            });
        }
        Some(Lyrics { synced: true, word_synced: true, source: "Eigener Demotext".into(), lines: out })
    }
}

fn syllables(word: &str) -> usize {
    let mut n = 0;
    let mut prev = false;
    for c in word.to_lowercase().chars() {
        let v = "aeiouyäöü".contains(c);
        if v && !prev {
            n += 1;
        }
        prev = v;
    }
    n.max(1)
}

fn hash(mut x: u32) -> f32 {
    x = (x ^ 61) ^ (x >> 16);
    x = x.wrapping_mul(9);
    x ^= x >> 4;
    x = x.wrapping_mul(0x27d4_eb2d);
    x ^= x >> 15;
    x as f32 / u32::MAX as f32
}

fn hz(note: f64) -> f64 {
    440.0 * 2f64.powf((note - 69.0) / 12.0)
}

/// Sinus mit Periode 1, genauer Tabellenersatz über ein Polynom.
#[inline]
fn osc(phase: f64) -> f32 {
    let x = (phase - phase.floor()) as f32 * 2.0 - 1.0;
    let y = 4.0 * x * (1.0 - x.abs());
    -(0.225 * (y * y.abs() - y) + y)
}

struct Note {
    start: f64,
    end: f64,
    freq: f64,
}

pub struct SynthSource {
    t: &'static DemoTrack,
    at: u64,
    total: u64,
    chords: [[f64; 4]; 4],
    bass: [f64; 4],
    arp: Vec<f64>,
    voice: Vec<Note>,
}

impl SynthSource {
    pub fn new(t: &'static DemoTrack) -> Self {
        let scale: [i32; 7] = if t.minor { [0, 2, 3, 5, 7, 8, 10] } else { [0, 2, 4, 5, 7, 9, 11] };
        let degree = |d: i32| t.root + scale[d.rem_euclid(7) as usize] + 12 * d.div_euclid(7);
        let prog: [i32; 4] = match (t.minor, t.seed % 3) {
            (true, 0) => [0, 5, 2, 6],
            (true, 1) => [0, 3, 5, 4],
            (true, _) => [0, 2, 5, 3],
            (false, 0) => [0, 4, 5, 3],
            (false, _) => [0, 5, 3, 4],
        };
        let chords = prog.map(|p| {
            let mut c = [0.0; 4];
            for (i, v) in c.iter_mut().enumerate() {
                let mut n = degree(p + 2 * i as i32) + 12;
                if n > t.root + 24 {
                    n -= 12;
                }
                *v = hz(n as f64);
            }
            c
        });
        let bass = prog.map(|p| {
            let n = degree(p) - 12;
            hz(if n > t.root - 4 { n - 12 } else { n } as f64)
        });
        let arp = (0..16)
            .map(|i| {
                let chord = prog[(i / 4) % 4];
                let pick = (hash(t.seed * 31 + i as u32) * 4.0) as i32;
                hz((degree(chord + 2 * pick) + 24) as f64)
            })
            .collect();
        let voice = t
            .lyrics()
            .map(|l| {
                let mut k = 0u32;
                l.lines
                    .iter()
                    .flat_map(|line| &line.words)
                    .map(|w| {
                        k += 1;
                        let start = w.start_ms as f64 / 1000.0;
                        let bar = (start * t.bpm / 240.0) as usize;
                        let step = [0, 2, 4, 2][(hash(t.seed + k * 7) * 4.0) as usize % 4];
                        Note { start, end: w.end_ms as f64 / 1000.0, freq: hz((degree(prog[(bar / 2) % 4] + step) + 12) as f64) }
                    })
                    .collect()
            })
            .unwrap_or_default();
        let total = (t.duration() * RATE as f64) as u64;
        Self { t, at: 0, total, chords, bass, arp, voice }
    }

    fn lead(&self, time: f64, energy: f32) -> f32 {
        let eighth = 30.0 / self.t.bpm;
        let step = time / eighth;
        let i = step as usize;
        if !hash(self.t.seed * 13 + (i % 32) as u32).gt(&0.42) {
            return 0.0;
        }
        let f = self.arp[(i / 2) % 16];
        let since = (step - i as f64) * eighth;
        let env = (-since * 7.0).exp() as f32 * (since * 400.0).min(1.0) as f32;
        (osc(f * time) + 0.35 * osc(2.0 * f * time) + 0.12 * osc(3.0 * f * time)) * env * energy
    }

    fn sample(&self, n: u64) -> Frame {
        let t = self.t;
        let time = n as f64 / RATE as f64;
        let beat = time * t.bpm / 60.0;
        let bar = beat / 4.0;
        let bar_i = bar as u32;
        let section = bar_i / 8;
        let last = bar_i >= t.bars;
        let fade = ((t.duration() - time) / 1.5).clamp(0.0, 1.0) as f32;
        let intro = bar_i < 4;
        let breakdown = section % 4 == 3 && !last;
        let spb = 60.0 / t.bpm;
        let since_beat = beat.fract() * spb;

        let chord_i = (bar_i / 2) as usize % 4;
        let chord = &self.chords[chord_i];
        let duck = if intro || breakdown || matches!(t.style, Style::Dawn) {
            1.0
        } else {
            1.0 - 0.65 * (-since_beat * 9.0).exp() as f32
        };

        let mut l = 0f32;
        let mut r = 0f32;
        let swell = 0.75 + 0.25 * osc(time / (spb * 32.0));
        for (i, f) in chord.iter().enumerate() {
            let d = 0.0016 * (i as f64 + 1.0);
            let bright = 0.28 + 0.12 * osc(time * 0.07 + i as f64 * 0.21);
            let a = osc(f * (1.0 - d) * time) + bright * osc(2.0 * f * time) + 0.1 * osc(3.0 * f * time);
            let b = osc(f * (1.0 + d) * time) + bright * osc(2.0 * f * time + 0.3) + 0.1 * osc(3.0 * f * time + 0.2);
            let pan = 0.35 + 0.1 * i as f32;
            l += a * (1.0 - pan);
            r += b * pan;
        }
        // Weicher Akkordwechsel gegen Knackser am Taktrand.
        let into = (bar / 2.0).fract() * 2.0 * 4.0 * spb;
        let edge = (into * 60.0).min(1.0).min((8.0 * spb - into) * 60.0) as f32;
        let pad = 0.085 * swell * duck * edge;
        l *= pad;
        r *= pad;

        if !last {
            let kick_on = match t.style {
                Style::House | Style::Dub => !intro && !breakdown,
                Style::Drift => !intro && !breakdown && !matches!((beat as u32) % 8, 3 | 7),
                Style::Dawn => bar_i >= 8 && (beat as u32).is_multiple_of(2),
            };
            if kick_on {
                let env = (-since_beat * 11.0).exp() as f32;
                let sweep = 46.0 * since_beat + 3.6 * (1.0 - (-since_beat * 38.0).exp());
                let k = osc(sweep) * env * if t.style == Style::Dawn { 0.38 } else { 0.62 };
                l += k;
                r += k;
            }
            let snare = !intro && (beat as u32) % 4 % 2 == 1 && t.style != Style::Dawn;
            if snare {
                let env = (-since_beat * 20.0).exp() as f32;
                let noise = hash(n as u32 ^ 0x5bd1) * 2.0 - 1.0;
                let s = (noise * 0.5 + osc(190.0 * since_beat) * 0.4) * env * if breakdown { 0.1 } else { 0.24 };
                l += s * 0.95;
                r += s;
            }
            let sixteenth = beat * 4.0;
            let since = sixteenth.fract() * spb / 4.0;
            let hat_gain = hash(t.seed * 3 + sixteenth as u32 % 16);
            if section >= 1 && hat_gain > 0.35 {
                let a = hash(n as u32) - hash((n as u32).wrapping_sub(1));
                let h = a * (-since * 70.0).exp() as f32 * 0.09 * hat_gain;
                l += h;
                r += h * 0.7;
            }
            if !intro {
                let f = self.bass[chord_i];
                let pat = match t.style {
                    Style::Dawn => 0.6,
                    Style::Dub => if (sixteenth as u32) % 8 == 3 { 1.0 } else { 0.35 },
                    _ => if (sixteenth as u32) % 4 == 2 { 1.0 } else { 0.55 },
                };
                let env = (since * 500.0).min(1.0) as f32 * (-since * 5.0).exp() as f32 * pat;
                let b = (osc(f * time) + 0.35 * osc(2.0 * f * time) + 0.1 * osc(3.0 * f * time)) * env * 0.26 * duck;
                l += b;
                r += b;
            }
            let energy = if intro { 0.05 } else if breakdown { 0.13 } else { 0.1 };
            let echo = spb * 0.75;
            let d = self.lead(time, energy);
            let e1 = if time > echo { self.lead(time - echo, energy * 0.42) } else { 0.0 };
            let e2 = if time > echo * 2.0 { self.lead(time - echo * 2.0, energy * 0.2) } else { 0.0 };
            l += d * 0.7 + e1 + e2 * 0.3;
            r += d * 0.9 + e1 * 0.3 + e2;
        }

        let i = self.voice.partition_point(|v| v.start <= time);
        if i > 0 {
            let v = &self.voice[i - 1];
            let since = time - v.start;
            let rel = (v.end - time).max(-0.12);
            if rel > -0.12 {
                let env = (since * 45.0).min(1.0) as f32 * if rel < 0.0 { 1.0 + rel as f32 / 0.12 } else { 1.0 };
                let p = v.freq * time + 0.004 * v.freq * osc(5.2 * time) as f64 / 5.2;
                let mut s = 0f32;
                for (h, g) in [(1.0, 1.0f32), (2.0, 0.55), (3.0, 0.32), (4.0, 0.2), (5.0, 0.08)] {
                    s += osc(p * h) * g;
                }
                s *= env * 0.12;
                l += s;
                r += s * 0.92;
            }
        }
        [(l * fade * 0.95).tanh(), (r * fade * 0.95).tanh()]
    }
}

impl Source for SynthSource {
    fn rate(&self) -> u32 {
        RATE
    }
    fn duration(&self) -> f64 {
        self.t.duration()
    }
    fn read(&mut self, out: &mut [Frame]) -> usize {
        let n = out.len().min((self.total - self.at.min(self.total)) as usize);
        for (i, o) in out[..n].iter_mut().enumerate() {
            *o = self.sample(self.at + i as u64);
        }
        self.at += n as u64;
        n
    }
    fn seek(&mut self, seconds: f64) -> Result<(), String> {
        self.at = ((seconds.max(0.0) * RATE as f64) as u64).min(self.total);
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn seek_is_sample_exact() {
        let t = find("nachtfaehre").unwrap();
        let mut a = SynthSource::new(t);
        let mut long = vec![[0.0; 2]; RATE as usize * 3];
        a.read(&mut long);
        let mut b = SynthSource::new(t);
        b.seek(2.0).unwrap();
        let mut short = vec![[0.0; 2]; 1000];
        b.read(&mut short);
        assert_eq!(long[RATE as usize * 2..RATE as usize * 2 + 1000], short[..]);
    }

    #[test]
    fn lyrics_are_ordered_and_inside_track() {
        for t in TRACKS {
            let Some(l) = t.lyrics() else { continue };
            for pair in l.lines.windows(2) {
                assert!(pair[0].end_ms <= pair[1].start_ms, "{}: {}", t.key, pair[1].text);
            }
            assert!(l.lines.last().unwrap().end_ms < (t.duration() * 1000.0) as i64, "{}", t.key);
        }
    }
}
