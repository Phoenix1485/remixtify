use super::Frame;
use cpal::{
    SampleFormat, SizedSample,
    traits::{DeviceTrait, HostTrait, StreamTrait},
};
use ringbuf::{
    HeapCons, HeapProd, HeapRb,
    traits::{Consumer, Observer, Producer, Split},
};
use serde::Serialize;
use std::sync::{
    Arc,
    atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering::*},
};

/// Zustand, den Engine und Audiocallback ohne Sperren teilen.
#[derive(Default)]
pub struct Shared {
    volume: AtomicU32,
    pub playing: AtomicBool,
    pub written: AtomicU64,
    pub read: AtomicU64,
    /// Alle Frames vor dieser Zählmarke werden verworfen, etwa nach einem Sprung.
    pub discard: AtomicU64,
    pub lost: AtomicBool,
    pub underruns: AtomicU32,
}

impl Shared {
    pub fn set_volume(&self, v: f32) {
        self.volume.store(v.to_bits(), Relaxed);
    }
    pub fn volume(&self) -> f32 {
        f32::from_bits(self.volume.load(Relaxed))
    }
    /// Frames, die geschrieben, aber noch nicht gehört wurden.
    pub fn pending(&self) -> u64 {
        let read = self.read.load(Acquire).max(self.discard.load(Acquire));
        self.written.load(Acquire).saturating_sub(read)
    }
}

struct Feeder {
    cons: HeapCons<Frame>,
    shared: Arc<Shared>,
    gain: f32,
    step: f32,
}

impl Feeder {
    fn new(cons: HeapCons<Frame>, shared: Arc<Shared>, rate: f64) -> Self {
        Self { cons, shared, gain: 0.0, step: (1.0 / (rate * 0.012)) as f32 }
    }

    fn fill(&mut self, frames: usize, mut write: impl FnMut(usize, Frame)) {
        let s = &self.shared;
        let mut read = s.read.load(Relaxed);
        let discard = s.discard.load(Acquire);
        if discard > read {
            let n = self.cons.skip((discard - read) as usize);
            read += n as u64;
            self.gain = 0.0;
        }
        let playing = s.playing.load(Acquire);
        let volume = s.volume();
        let mut dry = false;
        for i in 0..frames {
            let target = if playing { volume } else { 0.0 };
            if self.gain < target {
                self.gain = (self.gain + self.step).min(target);
            } else if self.gain > target {
                self.gain = (self.gain - self.step).max(target);
            }
            // In Pause bleibt der Puffer liegen, sobald die Ausblendung fertig ist.
            if !playing && self.gain == 0.0 {
                write(i, [0.0; 2]);
                continue;
            }
            match self.cons.try_pop() {
                Some(f) => {
                    read += 1;
                    write(i, [f[0] * self.gain, f[1] * self.gain]);
                }
                None => {
                    dry = true;
                    write(i, [0.0; 2]);
                }
            }
        }
        if dry && playing && read > 0 {
            s.underruns.fetch_add(1, Relaxed);
        }
        s.read.store(read, Release);
    }
}

enum Sink {
    Device(cpal::Stream),
    /// Echtzeitgetaktete Senke ohne Gerät, für Tests und Rechner ohne Audioausgang.
    Null(Arc<AtomicBool>),
}

pub struct Output {
    pub rate: f64,
    pub shared: Arc<Shared>,
    pub name: String,
    prod: HeapProd<Frame>,
    sink: Sink,
    running: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceInfo {
    pub id: String,
    pub name: String,
    pub is_default: bool,
}

pub fn list_devices() -> Vec<DeviceInfo> {
    let host = cpal::default_host();
    let default = host.default_output_device().and_then(|d| d.id().ok()).map(|i| i.to_string());
    let Ok(devices) = host.output_devices() else { return vec![] };
    devices
        .filter_map(|d| {
            let id = d.id().ok()?.to_string();
            let name = d.description().ok()?.name().to_string();
            Some(DeviceInfo { is_default: Some(&id) == default.as_ref(), id, name })
        })
        .collect()
}

fn build<T: SizedSample + cpal::FromSample<f32>>(
    device: &cpal::Device,
    config: cpal::StreamConfig,
    mut feeder: Feeder,
) -> Result<cpal::Stream, cpal::Error> {
    let ch = config.channels as usize;
    let shared = feeder.shared.clone();
    device.build_output_stream(
        config,
        move |data: &mut [T], _: &cpal::OutputCallbackInfo| {
            let frames = data.len() / ch;
            feeder.fill(frames, |i, f| {
                let out = &mut data[i * ch..(i + 1) * ch];
                if ch == 1 {
                    out[0] = T::from_sample((f[0] + f[1]) * 0.5);
                } else {
                    out.fill(T::from_sample(0.0f32));
                    out[0] = T::from_sample(f[0]);
                    out[1] = T::from_sample(f[1]);
                }
            });
        },
        move |e| {
            use cpal::ErrorKind::*;
            match e.kind() {
                DeviceChanged | Xrun | RealtimeDenied => log::debug!("Audio: {e}"),
                _ => {
                    log::warn!("Audioausgabe verloren: {e}");
                    shared.lost.store(true, Release);
                }
            }
        },
        None,
    )
}

impl Output {
    pub fn open(device_id: Option<&str>, volume: f32) -> Result<Self, String> {
        if std::env::var("REMIXTIFY_AUDIO").as_deref() == Ok("null") {
            return Ok(Self::null(48000.0, volume));
        }
        let host = cpal::default_host();
        let device = device_id
            .and_then(|id| id.parse().ok())
            .and_then(|id| host.device_by_id(&id))
            .or_else(|| host.default_output_device())
            .ok_or("Kein Audioausgabegerät gefunden")?;
        let config = device.default_output_config().map_err(|e| e.to_string())?;
        let rate = config.sample_rate() as f64;
        let (prod, feeder, shared) = Self::ring(rate, volume);
        let name = device.description().map(|d| d.name().to_string()).unwrap_or_default();
        let format = config.sample_format();
        let config: cpal::StreamConfig = config.into();
        let stream = match format {
            SampleFormat::F32 => build::<f32>(&device, config, feeder),
            SampleFormat::I16 => build::<i16>(&device, config, feeder),
            SampleFormat::I32 => build::<i32>(&device, config, feeder),
            SampleFormat::U16 => build::<u16>(&device, config, feeder),
            f => return Err(format!("Sampleformat {f} wird nicht unterstützt")),
        }
        .map_err(|e| e.to_string())?;
        Ok(Self { rate, shared, name, prod, sink: Sink::Device(stream), running: false })
    }

    pub fn null(rate: f64, volume: f32) -> Self {
        let (prod, mut feeder, shared) = Self::ring(rate, volume);
        let alive = Arc::new(AtomicBool::new(true));
        let flag = alive.clone();
        std::thread::spawn(move || {
            let start = std::time::Instant::now();
            let mut done = 0u64;
            while flag.load(Relaxed) {
                std::thread::sleep(std::time::Duration::from_millis(5));
                let due = (start.elapsed().as_secs_f64() * rate) as u64;
                feeder.fill((due - done) as usize, |_, _| {});
                done = due;
            }
        });
        Self { rate, shared, name: "Ohne Audioausgabe".into(), prod, sink: Sink::Null(alive), running: true }
    }

    fn ring(rate: f64, volume: f32) -> (HeapProd<Frame>, Feeder, Arc<Shared>) {
        let (prod, cons) = HeapRb::<Frame>::new((rate * 0.4) as usize).split();
        let shared = Arc::new(Shared::default());
        shared.set_volume(volume);
        let feeder = Feeder::new(cons, shared.clone(), rate);
        (prod, feeder, shared)
    }

    pub fn write(&mut self, block: &[Frame]) -> usize {
        let n = self.prod.push_slice(block);
        self.shared.written.fetch_add(n as u64, Release);
        n
    }

    pub fn vacant(&self) -> usize {
        self.prod.vacant_len()
    }

    pub fn flush(&self) {
        self.shared.discard.store(self.shared.written.load(Acquire), Release);
    }

    /// Hält das Gerät an, damit in Pause keine Callbacks laufen.
    pub fn set_running(&mut self, on: bool) {
        if self.running == on {
            return;
        }
        if let Sink::Device(s) = &self.sink {
            let r = if on { s.play() } else { s.pause() };
            if let Err(e) = r {
                log::warn!("Audiostream: {e}");
                self.shared.lost.store(true, Release);
            }
            self.running = on;
        }
    }
}

impl Drop for Output {
    fn drop(&mut self) {
        if let Sink::Null(alive) = &self.sink {
            alive.store(false, Relaxed);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn feeder(rate: f64) -> (HeapProd<Frame>, Feeder, Arc<Shared>) {
        let (p, f, s) = Output::ring(rate, 1.0);
        s.playing.store(true, Release);
        (p, f, s)
    }

    #[test]
    fn pause_fades_and_keeps_buffer() {
        let (mut p, mut f, s) = feeder(1000.0);
        s.written.store(p.push_slice(&vec![[1.0; 2]; 300]) as u64, Release);
        f.fill(50, |_, _| {});
        s.playing.store(false, Release);
        let mut out = vec![];
        f.fill(100, |_, x| out.push(x[0]));
        assert!(out[0] > 0.8 && out[20] == 0.0 && out[99] == 0.0);
        assert!(s.pending() > 200, "{}", s.pending());
    }

    #[test]
    fn discard_skips_stale_audio() {
        let (mut p, mut f, s) = feeder(1000.0);
        s.written.fetch_add(p.push_slice(&vec![[0.2; 2]; 200]) as u64, Release);
        s.discard.store(200, Release);
        assert_eq!(s.pending(), 0);
        s.written.fetch_add(p.push_slice(&vec![[0.9; 2]; 100]) as u64, Release);
        let mut out = vec![];
        f.fill(60, |_, x| out.push(x[0]));
        assert!((out[59] - 0.9).abs() < 1e-5);
        assert_eq!(s.pending(), 40);
    }
}
