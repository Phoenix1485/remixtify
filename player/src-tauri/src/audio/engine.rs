use super::{
    dsp::AudioSettings,
    mixer::{Deck, MixEvent, Mixer, Transition},
    output::Output,
    source::{Source, open_uri},
    spectrum::{Levels, Spectrum},
};
use std::sync::{
    Arc,
    atomic::{AtomicBool, AtomicU64, Ordering::*},
    mpsc::{Receiver, RecvTimeoutError, Sender, channel},
};
use std::time::{Duration, Instant};

#[derive(Clone, Debug)]
pub struct Item {
    pub entry: u64,
    pub uri: String,
    pub gain: f32,
    pub speed: f64,
    pub start: f64,
}

pub enum Cmd {
    Load { item: Item, play: bool },
    Next { item: Item, plan: Option<Transition>, sync: f64 },
    ClearNext,
    Play,
    Pause,
    Stop,
    Seek(f64),
    Volume(f32),
    Speed(f64),
    /// Blendet über die angegebenen Sekunden aus, `None` hebt das auf.
    Fade(Option<f64>),
    Settings(Box<AudioSettings>),
    Device(Option<String>, Sender<Result<String, String>>),
    Preview { a: Item, b: Item, plan: Transition, sync: f64 },
    StopPreview,
    Loaded { slot: Slot, generation: u64, item: Item, source: Result<Box<dyn Source>, String> },
    Shutdown,
}

pub enum Slot {
    Main { play: bool },
    Next { plan: Option<Transition>, sync: f64 },
    PreviewA,
    PreviewB { plan: Transition, sync: f64 },
}

#[derive(Debug, Clone)]
pub enum EngineEvent {
    Started { entry: u64, duration: f64 },
    Switched { entry: u64, duration: f64 },
    Ended { entry: u64 },
    Failed { entry: u64, error: String },
    /// Der laufende Titel braucht einen Nachfolger.
    WantNext,
    Playing(bool),
    DeviceChanged(String),
    PreviewEnded,
    Levels(Levels),
}

pub struct Clock {
    position: AtomicU64,
    preview: AtomicU64,
    speed: AtomicU64,
    stamp: AtomicU64,
    playing: AtomicBool,
    epoch: Instant,
}

impl Clock {
    fn new() -> Self {
        Self {
            position: AtomicU64::new(0),
            preview: AtomicU64::new(f64::NAN.to_bits()),
            speed: AtomicU64::new(1f64.to_bits()),
            stamp: AtomicU64::new(0),
            playing: AtomicBool::new(false),
            epoch: Instant::now(),
        }
    }
    fn set(&self, pos: f64, speed: f64, playing: bool) {
        self.position.store(pos.to_bits(), Release);
        self.speed.store(speed.to_bits(), Release);
        self.playing.store(playing, Release);
        self.stamp.store(self.epoch.elapsed().as_micros() as u64, Release);
    }
    /// Hörbare Position in Sekunden, zwischen zwei Messungen fortgeschrieben.
    pub fn position(&self) -> f64 {
        let p = f64::from_bits(self.position.load(Acquire));
        if !self.playing.load(Acquire) {
            return p;
        }
        let dt = (self.epoch.elapsed().as_micros() as u64).saturating_sub(self.stamp.load(Acquire)) as f64 / 1e6;
        p + dt.min(0.25) * f64::from_bits(self.speed.load(Acquire))
    }
    pub fn preview(&self) -> Option<f64> {
        let p = f64::from_bits(self.preview.load(Acquire));
        (!p.is_nan()).then_some(p)
    }
}

#[derive(Clone)]
pub struct Engine {
    tx: Sender<Cmd>,
    pub clock: Arc<Clock>,
    pub want_levels: Arc<AtomicBool>,
}

impl Engine {
    pub fn start(
        device: Option<String>,
        volume: f32,
        settings: AudioSettings,
        on_event: impl Fn(EngineEvent) + Send + 'static,
    ) -> Self {
        let (tx, rx) = channel();
        let clock = Arc::new(Clock::new());
        let want_levels = Arc::new(AtomicBool::new(false));
        let engine = Self { tx: tx.clone(), clock: clock.clone(), want_levels: want_levels.clone() };
        std::thread::Builder::new()
            .name("audio-engine".into())
            .spawn(move || {
                let mut w = Worker {
                    tx,
                    clock,
                    want_levels,
                    on_event: Box::new(on_event),
                    output: None,
                    device,
                    volume,
                    settings,
                    mixer: Mixer::new(48000.0),
                    preview: None,
                    preview_a: None,
                    playing: false,
                    generation: 0,
                    next_generation: 0,
                    asked: false,
                    fade: None,
                    spectrum: Spectrum::new(48000.0),
                    levels_at: Instant::now(),
                    idle_since: None,
                    resume_after_preview: false,
                    preview_time: 0.0,
                };
                w.run(rx);
            })
            .expect("Audiothread");
        engine
    }

    pub fn send(&self, cmd: Cmd) {
        let _ = self.tx.send(cmd);
    }
}

struct Preview {
    mixer: Mixer,
    from: f64,
    end: f64,
}

struct Worker {
    tx: Sender<Cmd>,
    clock: Arc<Clock>,
    want_levels: Arc<AtomicBool>,
    on_event: Box<dyn Fn(EngineEvent) + Send>,
    output: Option<Output>,
    device: Option<String>,
    volume: f32,
    settings: AudioSettings,
    mixer: Mixer,
    preview: Option<Preview>,
    preview_a: Option<Deck>,
    playing: bool,
    generation: u64,
    next_generation: u64,
    asked: bool,
    fade: Option<(f64, f64)>,
    spectrum: Spectrum,
    levels_at: Instant,
    idle_since: Option<Instant>,
    resume_after_preview: bool,
    preview_time: f64,
}

/// Zielfüllung des Ausgabepuffers. Genug Reserve für Lastspitzen im Spiel, kurz genug für den Equalizer.
const BUFFER: f64 = 0.18;

impl Worker {
    fn emit(&self, e: EngineEvent) {
        (self.on_event)(e);
    }

    fn run(&mut self, rx: Receiver<Cmd>) {
        loop {
            let active = self.active();
            let wait = if !active {
                self.idle_since.map_or(Duration::from_secs(3600), |_| Duration::from_secs(3))
            } else if self.want_levels.load(Relaxed) {
                Duration::from_millis(16)
            } else {
                Duration::from_millis(45)
            };
            let first = match rx.recv_timeout(wait) {
                Ok(Cmd::Shutdown) | Err(RecvTimeoutError::Disconnected) => return,
                Ok(c) => Some(c),
                Err(RecvTimeoutError::Timeout) => None,
            };
            let mut next = first;
            while let Some(c) = next {
                if matches!(c, Cmd::Shutdown) {
                    return;
                }
                self.handle(c);
                next = rx.try_recv().ok();
            }
            if let Some(o) = &self.output
                && o.shared.lost.swap(false, AcqRel)
            {
                self.output = None;
                self.device = None;
                self.reopen();
            }
            if self.active() {
                self.pump();
            } else if self.idle_since.is_some_and(|t| t.elapsed() > Duration::from_secs(2)) {
                if let Some(o) = &mut self.output {
                    o.set_running(false);
                }
                self.idle_since = None;
            }
            self.publish();
        }
    }

    fn active(&self) -> bool {
        self.preview.is_some() || (self.playing && self.mixer.a.is_some())
    }

    fn ensure_output(&mut self) -> bool {
        if self.output.is_some() {
            return true;
        }
        match Output::open(self.device.as_deref(), self.volume) {
            Ok(o) => {
                if (o.rate - self.mixer.rate).abs() > 0.5 {
                    self.rebuild_mixer(o.rate);
                }
                self.spectrum = Spectrum::new(o.rate);
                self.mixer.apply(&self.settings);
                self.output = Some(o);
                true
            }
            Err(e) => {
                log::warn!("{e}");
                false
            }
        }
    }

    fn rebuild_mixer(&mut self, rate: f64) {
        let position = self.mixer.current().map(|d| d.position);
        let old = std::mem::replace(&mut self.mixer, Mixer::new(rate));
        if let (Some(d), Some(p)) = (old.a, position) {
            let mut deck = d.rehome(rate);
            let _ = deck.seek(p);
            self.mixer.start(deck);
        }
        self.asked = false;
    }

    fn reopen(&mut self) {
        let ok = self.ensure_output();
        let name = self.output.as_ref().map(|o| o.name.clone()).unwrap_or_default();
        self.emit(EngineEvent::DeviceChanged(name));
        if ok {
            self.sync_playing();
        } else {
            self.playing = false;
            self.emit(EngineEvent::Playing(false));
        }
    }

    fn sync_playing(&mut self) {
        let on = self.active();
        if on && !self.ensure_output() {
            self.playing = false;
            self.emit(EngineEvent::Playing(false));
            return;
        }
        if let Some(o) = &mut self.output {
            o.shared.playing.store(on, Release);
            if on {
                o.set_running(true);
                self.idle_since = None;
            } else {
                self.idle_since = Some(Instant::now());
            }
        }
    }

    fn flush(&self) {
        if let Some(o) = &self.output {
            o.flush();
        }
    }

    fn load(&self, slot: Slot, generation: u64, item: Item) {
        let tx = self.tx.clone();
        std::thread::spawn(move || {
            let source = open_uri(&item.uri);
            let _ = tx.send(Cmd::Loaded { slot, generation, item, source });
        });
    }

    fn handle(&mut self, cmd: Cmd) {
        match cmd {
            Cmd::Load { item, play } => {
                self.generation += 1;
                self.next_generation += 1;
                self.stop_preview(false);
                self.load(Slot::Main { play }, self.generation, item);
            }
            Cmd::Next { item, plan, sync } => {
                self.next_generation += 1;
                self.load(Slot::Next { plan, sync }, self.next_generation, item);
            }
            Cmd::ClearNext => {
                self.next_generation += 1;
                if !self.mixer.in_transition() {
                    self.mixer.drop_next();
                    self.asked = false;
                }
            }
            Cmd::Loaded { slot, generation, item, source } => self.loaded(slot, generation, item, source),
            Cmd::Play => {
                self.stop_preview(false);
                self.fade = None;
                self.playing = true;
                self.sync_playing();
                self.emit(EngineEvent::Playing(self.playing));
            }
            Cmd::Pause => {
                self.playing = false;
                self.sync_playing();
                self.emit(EngineEvent::Playing(false));
            }
            Cmd::Stop => {
                self.generation += 1;
                self.playing = false;
                self.mixer.a = None;
                self.mixer.drop_next();
                self.flush();
                self.sync_playing();
                self.emit(EngineEvent::Playing(false));
            }
            Cmd::Seek(t) => {
                if let Err(e) = self.mixer.seek(t) {
                    log::warn!("{e}");
                }
                self.asked = self.mixer.b.is_some();
                self.flush();
            }
            Cmd::Volume(v) => {
                self.volume = v;
                if let Some(o) = &self.output {
                    o.shared.set_volume(v);
                }
            }
            Cmd::Speed(s) => {
                if let Some(a) = &mut self.mixer.a {
                    a.speed = s;
                }
            }
            Cmd::Fade(f) => self.fade = f.map(|s| (s, s)),
            Cmd::Settings(s) => {
                self.settings = *s;
                self.mixer.apply(&self.settings);
                if let Some(p) = &mut self.preview {
                    p.mixer.apply(&self.settings);
                }
            }
            Cmd::Device(id, reply) => {
                let old = (self.output.take(), self.device.clone());
                self.device = id;
                if self.ensure_output() {
                    let name = self.output.as_ref().unwrap().name.clone();
                    self.sync_playing();
                    self.emit(EngineEvent::DeviceChanged(name.clone()));
                    let _ = reply.send(Ok(name));
                } else {
                    // Das bisherige Gerät bleibt aktiv, wenn das neue nicht öffnet.
                    (self.output, self.device) = old;
                    let _ = reply.send(Err("Gerät konnte nicht geöffnet werden".into()));
                }
            }
            Cmd::Preview { a, b, plan, sync } => {
                self.next_generation += 1;
                self.stop_preview(false);
                self.resume_after_preview = self.playing;
                self.playing = false;
                self.emit(EngineEvent::Playing(false));
                self.load(Slot::PreviewA, self.next_generation, a);
                self.load(Slot::PreviewB { plan, sync }, self.next_generation, b);
            }
            Cmd::StopPreview => self.stop_preview(true),
            Cmd::Shutdown => {}
        }
    }

    fn stop_preview(&mut self, notify: bool) {
        if self.preview.take().is_some() {
            self.flush();
            self.asked = false;
            self.clock.preview.store(f64::NAN.to_bits(), Release);
            if notify {
                if self.resume_after_preview {
                    self.playing = true;
                }
                self.sync_playing();
                self.emit(EngineEvent::Playing(self.playing));
            }
            self.emit(EngineEvent::PreviewEnded);
        }
        self.preview_a = None;
    }

    fn loaded(&mut self, slot: Slot, generation: u64, item: Item, source: Result<Box<dyn Source>, String>) {
        let wanted = match slot {
            Slot::Main { .. } => self.generation,
            _ => self.next_generation,
        };
        if generation != wanted {
            return;
        }
        // Erst das Gerät öffnen, danach steht die Zielrate des Decks fest.
        let have_output = self.ensure_output();
        let mut deck = match source {
            Ok(s) => Deck::new(item.entry, s, self.mixer.rate, item.gain, item.speed),
            Err(error) => {
                self.emit(EngineEvent::Failed { entry: item.entry, error });
                return;
            }
        };
        match slot {
            Slot::Main { play } => {
                if item.start > 0.05 {
                    let _ = deck.seek(item.start);
                }
                let duration = deck.duration;
                self.mixer.start(deck);
                self.flush();
                self.asked = false;
                self.fade = None;
                self.playing = play && have_output;
                self.sync_playing();
                self.publish();
                self.emit(EngineEvent::Started { entry: item.entry, duration });
                self.emit(EngineEvent::Playing(self.playing));
            }
            Slot::Next { plan, sync } => {
                deck.sync = sync;
                // Angefangene Folgen und Kapitel setzen auch im lückenlosen Anschluss an ihrer Stelle fort.
                if plan.is_none() && item.start > 0.05 {
                    let _ = deck.seek(item.start);
                }
                if !self.mixer.in_transition() {
                    // Zu spät geladen: der Übergang würde mitten im Verlauf beginnen.
                    let late = plan.as_ref().zip(self.mixer.a.as_ref()).is_some_and(|(p, a)| a.position > p.start_out + 0.05);
                    self.mixer.set_next(deck, if late { None } else { plan });
                }
            }
            Slot::PreviewA => self.preview_a = Some(deck),
            Slot::PreviewB { ref plan, sync } => {
                let Some(mut a) = self.preview_a.take() else {
                    // Deck A wird parallel geladen und kann später fertig sein.
                    let tx = self.tx.clone();
                    let source = deck.into_source();
                    std::thread::spawn(move || {
                        std::thread::sleep(Duration::from_millis(15));
                        let _ = tx.send(Cmd::Loaded { slot, generation, item, source: Ok(source) });
                    });
                    return;
                };
                let from = (plan.start_out - 2.0).max(0.0);
                let _ = a.seek(from);
                deck.sync = sync;
                let mut mixer = Mixer::new(self.mixer.rate);
                mixer.apply(&self.settings);
                mixer.start(a);
                let end = plan.start_out - from + plan.duration + 2.0;
                mixer.set_next(deck, Some(plan.clone()));
                self.flush();
                self.preview = Some(Preview { mixer, from, end });
                self.preview_time = 0.0;
                self.sync_playing();
            }
        }
    }

    fn pump(&mut self) {
        let Some(rate) = self.output.as_ref().map(|o| o.rate) else { return };
        let target = (rate * BUFFER) as u64;
        let mut events = vec![];
        let mut block = [[0f32; 2]; 512];
        loop {
            let o = self.output.as_mut().unwrap();
            if o.shared.pending() >= target || o.vacant() < block.len() {
                break;
            }
            if let Some(p) = &mut self.preview {
                p.mixer.render(&mut block, &mut events);
                events.clear();
                self.preview_time += block.len() as f64 / rate;
                if self.preview_time >= p.end + BUFFER {
                    self.stop_preview(true);
                    return;
                }
            } else {
                self.mixer.render(&mut block, &mut events);
                if let Some((left, total)) = &mut self.fade {
                    let g = (*left / *total).clamp(0.0, 1.0) as f32;
                    block.iter_mut().for_each(|f| *f = [f[0] * g * g, f[1] * g * g]);
                    *left -= block.len() as f64 / rate;
                }
            }
            self.output.as_mut().unwrap().write(&block);
            self.spectrum.push(&block);
            if events.iter().any(|e| matches!(e, MixEvent::Ended { .. })) {
                break;
            }
        }
        for e in events {
            match e {
                MixEvent::Switched { to } => {
                    self.asked = false;
                    let duration = self.mixer.current().map_or(0.0, |d| d.duration);
                    self.publish();
                    self.emit(EngineEvent::Switched { entry: to, duration });
                }
                MixEvent::Ended { id } => {
                    self.playing = false;
                    self.sync_playing();
                    self.emit(EngineEvent::Ended { entry: id });
                }
            }
        }
        if !self.asked && self.preview.is_none() && !self.mixer.in_transition() && self.mixer.b.is_none()
            && let Some(a) = &self.mixer.a
        {
            // Früh fragen: ein gespeicherter Übergang kann weit vor dem Titelende beginnen.
            if a.position > 0.5 {
                self.asked = true;
                self.emit(EngineEvent::WantNext);
            }
        }
        if self.want_levels.load(Relaxed) && self.levels_at.elapsed() >= Duration::from_millis(30) {
            self.levels_at = Instant::now();
            let latency = self.output.as_ref().map_or(0, |o| o.shared.pending()) as usize;
            let l = self.spectrum.analyse(latency, rate);
            self.emit(EngineEvent::Levels(l));
        }
    }

    fn publish(&self) {
        let lag = self.output.as_ref().map_or(0.0, |o| o.shared.pending() as f64 / o.rate);
        if let Some(d) = self.mixer.current() {
            let playing = self.playing && self.preview.is_none();
            self.clock.set((d.position - lag * d.tempo()).max(0.0), d.tempo(), playing);
        } else {
            self.clock.set(0.0, 1.0, false);
        }
        if let Some(p) = &self.preview {
            self.clock.preview.store((p.from + (self.preview_time - lag).max(0.0)).to_bits(), Release);
        }
    }
}
