use super::Frame;
use std::path::Path;
use symphonia::core::{
    codecs::audio::{AudioDecoder, AudioDecoderOptions},
    errors::Error as SymError,
    formats::{FormatOptions, FormatReader, SeekMode, SeekTo, TrackType, probe::Hint},
    io::MediaSourceStream,
    meta::{ChapterGroup, ChapterGroupItem, MetadataOptions, StandardTag},
    units::Time,
};

/// Dekodierte Stereoquelle mit fester Abtastrate.
pub trait Source: Send {
    fn rate(&self) -> u32;
    fn duration(&self) -> f64;
    /// Füllt `out` und liefert die Zahl geschriebener Frames. 0 bedeutet Ende.
    fn read(&mut self, out: &mut [Frame]) -> usize;
    fn seek(&mut self, seconds: f64) -> Result<(), String>;
}

pub struct FileSource {
    format: Box<dyn FormatReader>,
    decoder: Box<dyn AudioDecoder>,
    track_id: u32,
    rate: u32,
    duration: f64,
    pending: Vec<Frame>,
    cursor: usize,
    scratch: Vec<f32>,
    /// Nach einem Sprung liefert der Container ein früheres Paket, dieser Teil wird verworfen.
    skip_until: Option<f64>,
    ended: bool,
}

#[derive(Clone, Debug, serde::Serialize, serde::Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Chapter {
    pub title: String,
    pub start_ms: i64,
    pub end_ms: Option<i64>,
}

fn open_format(path: &Path) -> Result<Box<dyn FormatReader>, String> {
    let file = std::fs::File::open(path).map_err(|e| format!("Datei nicht lesbar: {e}"))?;
    let mss = MediaSourceStream::new(Box::new(file), Default::default());
    let mut hint = Hint::new();
    if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
        hint.with_extension(ext);
    }
    symphonia::default::get_probe()
        .probe(&hint, mss, FormatOptions::default(), MetadataOptions::default())
        .map_err(|e| format!("Format nicht unterstützt: {e}"))
}

/// Kapitelliste aus `moov/udta/chpl`. Der Container-Leser gibt sie bei MP4 nicht heraus.
fn mp4_chapters(path: &Path) -> Option<Vec<Chapter>> {
    use std::io::{Read, Seek, SeekFrom};
    let mut f = std::fs::File::open(path).ok()?;
    let mut end = f.metadata().ok()?.len();
    let mut pos = 0u64;
    let mut wanted = ["moov", "udta", "chpl"].into_iter();
    let mut name = wanted.next()?;
    while pos + 8 <= end {
        f.seek(SeekFrom::Start(pos)).ok()?;
        let mut head = [0u8; 16];
        f.read_exact(&mut head[..8]).ok()?;
        let mut size = u32::from_be_bytes(head[..4].try_into().ok()?) as u64;
        let mut header = 8;
        if size == 1 {
            f.read_exact(&mut head[8..]).ok()?;
            size = u64::from_be_bytes(head[8..].try_into().ok()?);
            header = 16;
        } else if size == 0 {
            size = end - pos;
        }
        if size < header {
            return None;
        }
        if &head[4..8] != name.as_bytes() {
            pos += size;
            continue;
        }
        if name != "chpl" {
            end = (pos + size).min(end);
            pos += header;
            name = wanted.next()?;
            continue;
        }
        let mut data = vec![0; (size - header).min(1 << 20) as usize];
        f.read_exact(&mut data).ok()?;
        let count = *data.get(8)? as usize;
        let mut at = 9;
        let mut out: Vec<Chapter> = vec![];
        for _ in 0..count {
            let start = u64::from_be_bytes(data.get(at..at + 8)?.try_into().ok()?);
            let len = *data.get(at + 8)? as usize;
            let title = String::from_utf8_lossy(data.get(at + 9..at + 9 + len)?).to_string();
            at += 9 + len;
            let start_ms = (start / 10_000) as i64;
            if let Some(last) = out.last_mut() {
                last.end_ms = Some(start_ms);
            }
            out.push(Chapter { title, start_ms, end_ms: None });
        }
        return Some(out);
    }
    None
}

pub fn read_chapters(path: &Path) -> Vec<Chapter> {
    if path.extension().is_some_and(|e| ["m4b", "m4a", "mp4"].iter().any(|x| e.eq_ignore_ascii_case(x)))
        && let Some(list) = mp4_chapters(path)
    {
        return list;
    }
    fn walk(group: &ChapterGroup, out: &mut Vec<Chapter>) {
        for item in &group.items {
            match item {
                ChapterGroupItem::Group(g) => walk(g, out),
                ChapterGroupItem::Chapter(c) => {
                    let title = c.tags.iter().find_map(|t| match &t.std {
                        Some(StandardTag::ChapterTitle(s)) | Some(StandardTag::TrackTitle(s)) => {
                            Some(s.to_string())
                        }
                        _ => None,
                    });
                    out.push(Chapter {
                        title: title.unwrap_or_else(|| format!("Kapitel {}", out.len() + 1)),
                        start_ms: (c.start_time.as_secs_f64() * 1000.0) as i64,
                        end_ms: c.end_time.map(|t| (t.as_secs_f64() * 1000.0) as i64),
                    });
                }
            }
        }
    }
    let mut out = vec![];
    if let Ok(format) = open_format(path)
        && let Some(group) = format.chapters()
    {
        walk(group, &mut out);
    }
    out
}

impl FileSource {
    pub fn open(path: &Path) -> Result<Self, String> {
        let format = open_format(path)?;
        let track = format
            .default_track(TrackType::Audio)
            .ok_or("Keine Audiospur gefunden")?;
        let params = track
            .codec_params
            .as_ref()
            .and_then(|p| p.audio())
            .ok_or("Unbekannter Audiocodec")?;
        let rate = params.sample_rate.ok_or("Abtastrate fehlt")?;
        let duration = match (track.time_base, track.duration, track.num_frames) {
            (Some(tb), Some(d), _) => tb.calc_duration_saturating(d).as_secs_f64(),
            (_, _, Some(n)) => n as f64 / rate as f64,
            _ => 0.0,
        };
        let decoder = symphonia::default::get_codecs()
            .make_audio_decoder(params, &AudioDecoderOptions::default())
            .map_err(|e| format!("Codec nicht unterstützt: {e}"))?;
        let track_id = track.id;
        Ok(Self {
            format,
            decoder,
            track_id,
            rate,
            duration,
            pending: vec![],
            cursor: 0,
            scratch: vec![],
            skip_until: None,
            ended: false,
        })
    }

    fn decode_next(&mut self) -> bool {
        loop {
            let packet = match self.format.next_packet() {
                Ok(Some(p)) => p,
                _ => return false,
            };
            if packet.track_id != self.track_id {
                continue;
            }
            let start = self
                .format
                .tracks()
                .iter()
                .find(|t| t.id == self.track_id)
                .and_then(|t| t.time_base)
                .map(|tb| tb.calc_time_saturating(packet.pts).as_secs_f64())
                .unwrap_or(0.0);
            match self.decoder.decode(&packet) {
                Ok(buf) => {
                    let ch = buf.spec().channels().count().max(1);
                    self.scratch.resize(buf.samples_interleaved(), 0.0);
                    buf.copy_to_slice_interleaved(&mut self.scratch);
                    self.pending.clear();
                    self.cursor = 0;
                    // Mehrkanal: Center und Surrounds mit -3 dB auf Stereo falten.
                    self.pending.extend(self.scratch.chunks_exact(ch).map(|f| match ch {
                        1 => [f[0], f[0]],
                        2 => [f[0], f[1]],
                        _ => {
                            let c = f[2] * 0.707;
                            let sl = f.get(4).copied().unwrap_or(0.0) * 0.707;
                            let sr = f.get(5).copied().unwrap_or(0.0) * 0.707;
                            [(f[0] + c + sl) * 0.6, (f[1] + c + sr) * 0.6]
                        }
                    }));
                    if let Some(target) = self.skip_until {
                        let drop = ((target - start) * self.rate as f64).round().max(0.0) as usize;
                        if drop >= self.pending.len() {
                            continue;
                        }
                        self.cursor = drop;
                        self.skip_until = None;
                    }
                    if !self.pending.is_empty() {
                        return true;
                    }
                }
                Err(SymError::DecodeError(_)) => continue,
                Err(_) => return false,
            }
        }
    }
}

impl Source for FileSource {
    fn rate(&self) -> u32 {
        self.rate
    }
    fn duration(&self) -> f64 {
        self.duration
    }
    fn read(&mut self, out: &mut [Frame]) -> usize {
        let mut n = 0;
        while n < out.len() && !self.ended {
            if self.cursor >= self.pending.len() && !self.decode_next() {
                self.ended = true;
                break;
            }
            let take = (out.len() - n).min(self.pending.len() - self.cursor);
            out[n..n + take].copy_from_slice(&self.pending[self.cursor..self.cursor + take]);
            n += take;
            self.cursor += take;
        }
        n
    }
    fn seek(&mut self, seconds: f64) -> Result<(), String> {
        let target = seconds.clamp(0.0, (self.duration - 0.05).max(0.0));
        let time = Time::try_from_secs_f64(target).ok_or("Ungültige Zeit")?;
        self.format
            .seek(SeekMode::Accurate, SeekTo::Time { time, track_id: Some(self.track_id) })
            .map_err(|e| format!("Sprung nicht möglich: {e}"))?;
        self.decoder.reset();
        self.pending.clear();
        self.cursor = 0;
        self.skip_until = Some(target);
        self.ended = false;
        Ok(())
    }
}

pub fn open_uri(uri: &str) -> Result<Box<dyn Source>, String> {
    if let Some(key) = uri.strip_prefix("demo:") {
        let track = super::synth::find(key).ok_or("Unbekannter Demotitel")?;
        return Ok(Box::new(super::synth::SynthSource::new(track)));
    }
    Ok(Box::new(FileSource::open(Path::new(uri))?))
}
