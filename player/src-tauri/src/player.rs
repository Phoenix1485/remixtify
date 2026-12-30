use crate::{
    audio::{
        dsp::AudioSettings,
        engine::{Cmd, Engine, EngineEvent, Item},
        mixer::{Beat, Transition, auto_transition, dj_transition, sync_ratio},
        synth,
    },
    db::Db,
    lyrics::{self, Lyrics},
    model::*,
    providers::{feeds, local},
    session::{Context, Entry, Repeat, Session},
    similar,
};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{
    path::{Path, PathBuf},
    sync::{Arc, Mutex, MutexGuard, mpsc},
    time::{Duration, Instant},
};

pub type Emit = Arc<dyn Fn(&str, Value) + Send + Sync>;

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase", tag = "kind")]
pub enum Timer {
    #[serde(rename_all = "camelCase")]
    Until { ends_at: i64 },
    TrackEnd { entry: u64 },
    #[serde(rename_all = "camelCase")]
    ChapterEnd { at_ms: i64 },
}

struct State {
    playing: bool,
    loading: bool,
    duration: f64,
    volume: f32,
    muted: bool,
    speech_speed: f64,
    device: Option<String>,
    device_name: String,
    timer: Option<Timer>,
    listening: Option<Listening>,
    settings: AudioSettings,
    failures: u32,
    last_tick: Instant,
    ticks: u64,
    statistics: bool,
    /// Nach dem letzten Titel mit Ähnlichem weiterspielen.
    autoplay: bool,
}

struct Listening {
    track_id: i64,
    started_at: i64,
    ms: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Playback {
    pub track_id: Option<i64>,
    pub entry_id: Option<u64>,
    pub context: Option<Context>,
    pub playing: bool,
    pub loading: bool,
    pub position_ms: f64,
    pub duration_ms: f64,
    pub speed: f64,
    pub volume: f32,
    pub muted: bool,
    pub shuffle: bool,
    pub repeat: Repeat,
    pub timer: Option<Timer>,
    pub device_id: Option<String>,
    pub device_name: String,
}

pub struct Player {
    pub db: Arc<Db>,
    session: Mutex<Session>,
    state: Mutex<State>,
    engine: Engine,
    emit: Emit,
    pub episodes_dir: PathBuf,
}

/// Unter dieser Hördauer zählt ein Titel nicht für Verlauf und Rückblick.
const MIN_PLAY_MS: i64 = 5000;
const TARGET_LUFS: f64 = -14.0;
/// So viele Vorschläge hängen sich auf einmal an.
const MORE: usize = 10;
/// Kontext, in dem die Übergänge nach Tempo und Tonart gewählt werden.
pub const DJ_MIX: &str = "mix";

fn autoplay(settings: &Value) -> bool {
    settings["autoplay"].as_bool().unwrap_or(true)
}

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|p| p.into_inner())
}

fn beat(t: &Track) -> Beat {
    Beat {
        bpm: t.bpm,
        confidence: t.bpm_confidence.unwrap_or(0.0),
        first: t.first_beat.unwrap_or(0.0),
        duration: t.duration_ms as f64 / 1000.0,
    }
}

impl Player {
    pub fn new(db: Arc<Db>, episodes_dir: PathBuf, emit: Emit) -> Arc<Self> {
        let read = |k: &str| db.get(k).ok().flatten();
        let mut settings: AudioSettings = read("audio").and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default();
        // Wurde Equalizer APO entfernt, übernimmt wieder der eigene.
        settings.external &= crate::apo::status().found;
        let volume: f32 = read("volume").and_then(|s| s.parse().ok()).unwrap_or(0.7);
        let session: Session = read("session").and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default();
        let device = read("device").filter(|s| !s.is_empty());
        let (tx, rx) = mpsc::channel::<EngineEvent>();
        let engine = Engine::start(device.clone(), volume, settings.clone(), move |e| drop(tx.send(e)));
        let player = Arc::new(Self {
            session: Mutex::new(session),
            state: Mutex::new(State {
                playing: false,
                loading: false,
                duration: 0.0,
                volume,
                muted: false,
                speech_speed: read("speechSpeed").and_then(|s| s.parse().ok()).unwrap_or(1.0),
                device,
                device_name: String::new(),
                timer: None,
                listening: None,
                settings,
                failures: 0,
                last_tick: Instant::now(),
                ticks: 0,
                statistics: read("statistics").as_deref() != Some("off"),
                autoplay: read("settings").and_then(|s| serde_json::from_str::<Value>(&s).ok()).is_none_or(|v| autoplay(&v)),
            }),
            db,
            engine,
            emit,
            episodes_dir,
        });
        let weak = Arc::downgrade(&player);
        std::thread::spawn(move || {
            while let Ok(e) = rx.recv() {
                let Some(p) = weak.upgrade() else { return };
                p.on_engine(e);
            }
        });
        let weak = Arc::downgrade(&player);
        std::thread::spawn(move || {
            while let Some(p) = weak.upgrade() {
                p.tick();
                drop(p);
                std::thread::sleep(Duration::from_secs(1));
            }
        });
        player.restore();
        player
    }

    fn restore(self: &Arc<Self>) {
        let current = lock(&self.session).current.clone();
        let Some(e) = current else { return };
        match self.db.track(e.track_id) {
            Ok(Some(t)) if !t.missing => {
                let pos = self.db.get("position").ok().flatten().and_then(|s| s.parse().ok()).unwrap_or(0.0);
                self.load(&e, false, Some(pos));
            }
            _ => lock(&self.session).current = None,
        }
    }

    fn path_for(&self, t: &Track) -> String {
        if t.source == "feed" {
            feeds::cache_path(&self.episodes_dir, &t.uri).to_string_lossy().into()
        } else {
            t.uri.clone()
        }
    }

    fn item(&self, e: &Entry, t: &Track, start: f64) -> Item {
        let s = lock(&self.state);
        let gain = match t.lufs {
            Some(l) if s.settings.normalize && l > -60.0 => 10f64.powf((TARGET_LUFS - l).clamp(-18.0, 9.0) / 20.0) as f32,
            _ => 1.0,
        };
        let speed = if t.kind == "music" { 1.0 } else { s.speech_speed };
        Item { entry: e.id, uri: self.path_for(t), gain, speed, start }
    }

    fn load(self: &Arc<Self>, e: &Entry, play: bool, start: Option<f64>) {
        self.finish_listening();
        let Ok(Some(t)) = self.db.track(e.track_id) else {
            self.fail(e.id, "Titel ist nicht mehr in der Bibliothek".into());
            return;
        };
        let resume = if t.kind == "music" || t.finished { 0.0 } else { t.position_ms as f64 / 1000.0 };
        let start = start.unwrap_or(resume);
        {
            let mut s = lock(&self.state);
            s.loading = true;
            s.duration = t.duration_ms as f64 / 1000.0;
        }
        self.publish();
        if t.source == "feed" && !Path::new(&self.path_for(&t)).exists() {
            self.download_then_load(e.clone(), t, play, start);
            return;
        }
        self.engine.send(Cmd::Load { item: self.item(e, &t, start), play });
    }

    fn download_then_load(self: &Arc<Self>, e: Entry, t: Track, play: bool, start: f64) {
        self.engine.send(Cmd::Stop);
        let me = self.clone();
        std::thread::spawn(move || {
            let mut last = Instant::now();
            let r = feeds::download(&me.episodes_dir, &t.uri, |done, total| {
                if last.elapsed() > Duration::from_millis(250) {
                    last = Instant::now();
                    (me.emit)("download", json!({ "trackId": t.id, "done": done, "total": total }));
                }
            });
            (me.emit)("download", json!({ "trackId": t.id, "done": 1, "total": 1, "finished": true }));
            let still = lock(&me.session).current.as_ref().is_some_and(|c| c.id == e.id);
            match r {
                Ok(_) if still => me.engine.send(Cmd::Load { item: me.item(&e, &t, start), play }),
                Err(err) if still => me.fail(e.id, err),
                _ => {}
            }
        });
    }

    fn fail(self: &Arc<Self>, entry: u64, error: String) {
        let current = lock(&self.session).current.clone();
        let track = current.as_ref().filter(|c| c.id == entry).and_then(|c| self.db.track(c.track_id).ok().flatten());
        if let Some(t) = &track
            && t.source == "local"
            && !Path::new(&t.uri).exists()
        {
            let _ = self.db.set_missing(t.id, true);
            (self.emit)("library", json!({}));
        }
        let title = track.as_ref().map(|t| t.title.clone()).unwrap_or_default();
        (self.emit)("problem", json!({ "title": title, "message": error, "trackId": track.map(|t| t.id) }));
        let give_up = {
            let mut s = lock(&self.state);
            s.loading = false;
            s.failures += 1;
            s.failures > 5
        };
        if current.is_some_and(|c| c.id == entry) && !give_up {
            let next = lock(&self.session).advance(false);
            if let Some(n) = next {
                self.queue_changed();
                self.load(&n, true, None);
                return;
            }
        }
        let mut s = lock(&self.state);
        s.playing = false;
        s.failures = 0;
        drop(s);
        self.publish();
    }

    fn plan(&self, a: &Track, b: &Track) -> (Option<Transition>, f64) {
        if a.kind != "music" || b.kind != "music" || a.id == b.id {
            return (None, 1.0);
        }
        let mix = lock(&self.session).context.as_ref().is_some_and(|c| c.kind == DJ_MIX);
        let s = lock(&self.state).settings.clone();
        let (x, y) = (beat(a), beat(b));
        let plan = match self.db.transition(a.id, b.id).ok().flatten() {
            Some(t) if t.preset == "none" => None,
            Some(t) => Some(t),
            None if mix => dj_transition(&x, &y, similar::key_distance(a.key.as_deref(), b.key.as_deref()).is_some_and(|d| d <= 1)),
            // Aufeinanderfolgende Albumtitel bleiben lückenlos statt überblendet.
            None if a.album == b.album && a.album_artist == b.album_artist && a.track_no.zip(b.track_no).is_some_and(|(i, j)| j == i + 1) => None,
            None => auto_transition(&x, &y, s.crossfade, s.beatmatch),
        };
        let sync = plan.as_ref().filter(|p| p.beatmatch).and_then(|_| sync_ratio(&x, &y)).unwrap_or(1.0);
        (plan, sync)
    }

    fn on_engine(self: &Arc<Self>, e: EngineEvent) {
        match e {
            EngineEvent::Started { entry, duration } => {
                let current = lock(&self.session).current.clone();
                let mut s = lock(&self.state);
                s.loading = false;
                s.failures = 0;
                if duration > 0.0 {
                    s.duration = duration;
                }
                drop(s);
                if let Some(c) = current.filter(|c| c.id == entry) {
                    self.begin_listening(c.track_id);
                }
                self.publish();
            }
            EngineEvent::Playing(on) => {
                lock(&self.state).playing = on;
                self.save_position();
                self.publish();
            }
            EngineEvent::WantNext => self.prepare_next(),
            EngineEvent::Switched { entry, duration } => {
                self.finish_listening();
                let next = {
                    let mut s = lock(&self.session);
                    match s.advance(true) {
                        Some(n) if n.id == entry => Some(n),
                        other => s.jump(entry).or(other),
                    }
                };
                lock(&self.state).duration = duration;
                if let Some(n) = next {
                    self.begin_listening(n.track_id);
                }
                self.queue_changed();
                self.publish();
            }
            EngineEvent::Ended { .. } => self.ended(),
            EngineEvent::Failed { entry, error } => {
                let is_current = lock(&self.session).current.as_ref().is_some_and(|c| c.id == entry);
                if is_current {
                    self.fail(entry, error);
                }
            }
            EngineEvent::DeviceChanged(name) => {
                lock(&self.state).device_name = name;
                self.publish();
            }
            EngineEvent::PreviewEnded => (self.emit)("preview", json!({ "active": false })),
            EngineEvent::Levels(l) => (self.emit)("levels", serde_json::to_value(l).unwrap_or_default()),
        }
    }

    fn ended(self: &Arc<Self>) {
        let (id, timer) = {
            let s = lock(&self.session);
            (s.current.clone(), lock(&self.state).timer)
        };
        if let Some(c) = &id
            && let Ok(Some(t)) = self.db.track(c.track_id)
            && t.kind != "music"
        {
            let _ = self.db.set_progress(t.id, 0, true);
            (self.emit)("library", json!({}));
        }
        self.finish_listening();
        if matches!(timer, Some(Timer::TrackEnd { .. })) {
            lock(&self.state).timer = None;
            let next = lock(&self.session).advance(true);
            self.queue_changed();
            if let Some(n) = next {
                self.load(&n, false, None);
            }
            self.publish();
            return;
        }
        let next = lock(&self.session).advance(true);
        match next {
            Some(n) => {
                self.queue_changed();
                self.load(&n, true, None);
            }
            None => {
                // Der letzte Titel bleibt geladen, damit Play ihn erneut startet.
                if let Some(c) = id {
                    self.load(&c, false, Some(0.0));
                }
            }
        }
    }

    fn prepare_next(self: &Arc<Self>) {
        if matches!(lock(&self.state).timer, Some(Timer::TrackEnd { .. })) {
            return;
        }
        let (cur, next) = {
            let mut s = lock(&self.session);
            (s.current.clone(), s.peek_next())
        };
        let (Some(c), Some(n)) = (cur, next) else { return };
        let (Ok(Some(a)), Ok(Some(b))) = (self.db.track(c.track_id), self.db.track(n.track_id)) else { return };
        if b.missing || (b.source == "feed" && !Path::new(&self.path_for(&b)).exists()) {
            return;
        }
        let (plan, sync) = self.plan(&a, &b);
        let start = if b.kind == "music" || b.finished { 0.0 } else { b.position_ms as f64 / 1000.0 };
        self.engine.send(Cmd::Next { item: self.item(&n, &b, start), plan, sync });
    }

    /// Geht die Warteschlange zu Ende, folgen ähnliche Titel aus der eigenen Bibliothek.
    fn keep_going(&self) {
        if !lock(&self.state).autoplay {
            return;
        }
        let (id, heard) = {
            let s = lock(&self.session);
            let Some(c) = s.current.as_ref().filter(|_| s.runs_dry()) else { return };
            (c.track_id, s.past.iter().rev().take(100).map(|e| e.track_id).collect())
        };
        let Ok(Some(seed)) = self.db.track(id) else { return };
        if seed.kind != "music" {
            return;
        }
        let Ok(lib) = self.db.library() else { return };
        let more = similar::follow_up(&seed, &lib.tracks, &heard, MORE);
        lock(&self.session).extend(&more);
    }

    fn queue_changed(&self) {
        self.keep_going();
        let v = self.queue();
        (self.emit)("queue", v);
        let s = lock(&self.session);
        let _ = self.db.put("session", &serde_json::to_string(&*s).unwrap_or_default());
    }

    /// Nach jeder Änderung an der Reihenfolge muss der vorgeladene Titel neu bestimmt werden.
    fn requeue(&self) {
        self.engine.send(Cmd::ClearNext);
        self.queue_changed();
    }

    pub fn queue(&self) -> Value {
        let mut s = lock(&self.session);
        s.peek_next();
        json!({ "current": s.current, "manual": s.manual, "upcoming": s.upcoming, "past": s.past, "context": s.context })
    }

    pub fn playback(&self) -> Playback {
        let s = lock(&self.session);
        let st = lock(&self.state);
        Playback {
            track_id: s.current.as_ref().map(|c| c.track_id),
            entry_id: s.current.as_ref().map(|c| c.id),
            context: s.context.clone(),
            playing: st.playing,
            loading: st.loading,
            position_ms: if st.loading { 0.0 } else { self.engine.clock.position() * 1000.0 },
            duration_ms: st.duration * 1000.0,
            speed: st.speech_speed,
            volume: st.volume,
            muted: st.muted,
            shuffle: s.shuffle,
            repeat: s.repeat,
            timer: st.timer,
            device_id: st.device.clone(),
            device_name: st.device_name.clone(),
        }
    }

    pub fn publish(&self) {
        (self.emit)("playback", serde_json::to_value(self.playback()).unwrap_or_default());
    }

    fn begin_listening(&self, track_id: i64) {
        lock(&self.state).listening = Some(Listening { track_id, started_at: now_ms(), ms: 0 });
        if lock(&self.state).statistics {
            (self.emit)("listening", json!({ "trackId": track_id }));
        }
    }

    fn finish_listening(&self) {
        let (l, on) = {
            let mut s = lock(&self.state);
            (s.listening.take(), s.statistics)
        };
        if let Some(l) = l.filter(|l| on && l.ms >= MIN_PLAY_MS) {
            let ctx = lock(&self.session).context.as_ref().map(|c| format!("{}:{}", c.kind, c.id));
            if self.db.add_play(l.track_id, l.started_at, l.ms, ctx.as_deref()).is_ok() {
                (self.emit)("history", json!({}));
                (self.emit)("listened", json!({ "trackId": l.track_id, "startedAt": l.started_at, "ms": l.ms }));
            }
        }
    }

    fn save_position(&self) {
        let pos = self.engine.clock.position();
        let current = lock(&self.session).current.clone();
        let Some(c) = current else { return };
        if lock(&self.state).loading {
            return;
        }
        let _ = self.db.put("position", &format!("{pos:.2}"));
        if let Ok(Some(t)) = self.db.track(c.track_id)
            && t.kind != "music"
            && pos > 1.0
        {
            let dur = lock(&self.state).duration;
            let _ = self.db.set_progress(t.id, (pos * 1000.0) as i64, dur > 0.0 && pos > dur * 0.98);
        }
    }

    fn tick(&self) {
        let pos = self.engine.clock.position();
        let (playing, timer, ticks) = {
            let mut s = lock(&self.state);
            let dt = s.last_tick.elapsed().as_millis() as i64;
            s.last_tick = Instant::now();
            s.ticks += 1;
            if s.playing && let Some(l) = &mut s.listening {
                l.ms += dt.min(2000);
            }
            (s.playing, s.timer, s.ticks)
        };
        if playing {
            if ticks.is_multiple_of(5) {
                self.save_position();
            }
            self.publish();
        }
        let left = match timer {
            Some(Timer::Until { ends_at }) => (ends_at - now_ms()) as f64 / 1000.0,
            Some(Timer::ChapterEnd { at_ms }) => at_ms as f64 / 1000.0 - pos,
            _ => return,
        };
        if left <= 0.0 {
            lock(&self.state).timer = None;
            self.engine.send(Cmd::Pause);
            self.engine.send(Cmd::Fade(None));
            self.publish();
            (self.emit)("timer", json!({ "finished": true }));
        } else if left <= 10.0 && left > 9.0 && playing {
            self.engine.send(Cmd::Fade(Some(left)));
        }
    }

    pub fn play_context(self: &Arc<Self>, context: Context, tracks: &[i64], start: Option<usize>, shuffle: Option<bool>) {
        let e = {
            let mut s = lock(&self.session);
            if let Some(on) = shuffle {
                s.shuffle = on;
            }
            s.play_context(context, tracks, start)
        };
        if let Some(e) = e {
            self.queue_changed();
            self.load(&e, true, None);
        }
    }

    pub fn toggle(self: &Arc<Self>, play: Option<bool>) {
        let on = lock(&self.state).playing;
        let want = play.unwrap_or(!on);
        self.engine.send(if want { Cmd::Play } else { Cmd::Pause });
    }

    pub fn next(self: &Arc<Self>) {
        let n = lock(&self.session).advance(false);
        if let Some(n) = n {
            self.queue_changed();
            self.load(&n, true, None);
        }
    }

    pub fn previous(self: &Arc<Self>) {
        if self.engine.clock.position() > 3.0 {
            self.seek(0.0);
            return;
        }
        let p = lock(&self.session).previous();
        match p {
            Some(p) => {
                self.queue_changed();
                self.load(&p, true, None);
            }
            None => self.seek(0.0),
        }
    }

    pub fn jump(self: &Arc<Self>, entry: u64) {
        let e = lock(&self.session).jump(entry);
        if let Some(e) = e {
            self.queue_changed();
            self.load(&e, true, None);
        }
    }

    pub fn seek(&self, seconds: f64) {
        let dur = lock(&self.state).duration;
        self.engine.send(Cmd::Seek(seconds.clamp(0.0, (dur - 0.3).max(0.0))));
        // Die Engine arbeitet den Sprung vor dem nächsten Publish ab.
        std::thread::sleep(Duration::from_millis(12));
        self.publish();
    }

    pub fn set_volume(&self, v: f32, muted: bool) {
        let v = v.clamp(0.0, 1.0);
        {
            let mut s = lock(&self.state);
            s.volume = v;
            s.muted = muted;
        }
        // Quadratische Kennlinie, weil Lautheit logarithmisch wahrgenommen wird.
        self.engine.send(Cmd::Volume(if muted { 0.0 } else { v * v }));
        let _ = self.db.put("volume", &v.to_string());
        self.publish();
    }

    pub fn apply_volume(&self) {
        let v = lock(&self.state).volume;
        self.engine.send(Cmd::Volume(v * v));
    }

    pub fn set_speed(&self, speed: f64) {
        let speed = speed.clamp(0.5, 3.0);
        lock(&self.state).speech_speed = speed;
        let _ = self.db.put("speechSpeed", &speed.to_string());
        let id = lock(&self.session).current.as_ref().map(|c| c.track_id);
        if id.and_then(|i| self.db.track(i).ok().flatten()).is_some_and(|t| t.kind != "music") {
            self.engine.send(Cmd::Speed(speed));
        }
        self.publish();
    }

    pub fn set_modes(&self, shuffle: Option<bool>, repeat: Option<Repeat>) {
        {
            let mut s = lock(&self.session);
            if let Some(on) = shuffle {
                s.set_shuffle(on);
            }
            if let Some(r) = repeat {
                s.repeat = r;
                // Wer wiederholt, will bei seiner Auswahl bleiben.
                if r != Repeat::Off {
                    s.drop_auto();
                }
            }
        }
        self.requeue();
        self.publish();
    }

    pub fn enqueue(self: &Arc<Self>, tracks: &[i64], next: bool) {
        let start = {
            let mut s = lock(&self.session);
            s.enqueue(tracks, next);
            if s.current.is_none() { s.advance(false) } else { None }
        };
        self.requeue();
        if let Some(e) = start {
            self.load(&e, true, None);
        }
    }

    pub fn edit_queue(&self, f: impl FnOnce(&mut Session)) {
        f(&mut lock(&self.session));
        self.requeue();
    }

    pub fn set_timer(&self, timer: Option<Timer>) {
        lock(&self.state).timer = timer;
        self.engine.send(Cmd::Fade(None));
        self.engine.send(Cmd::ClearNext);
        self.publish();
    }

    pub fn end_of_track_timer(&self) {
        let entry = lock(&self.session).current.as_ref().map(|c| c.id);
        self.set_timer(entry.map(|entry| Timer::TrackEnd { entry }));
    }

    pub fn audio_settings(&self) -> AudioSettings {
        lock(&self.state).settings.clone()
    }

    pub fn set_audio_settings(&self, new: AudioSettings) {
        let replan = {
            let mut s = lock(&self.state);
            let r = s.settings.crossfade != new.crossfade || s.settings.beatmatch != new.beatmatch || s.settings.normalize != new.normalize;
            s.settings = new.clone();
            r
        };
        let _ = self.db.put("audio", &serde_json::to_string(&new).unwrap_or_default());
        self.engine.send(Cmd::Settings(Box::new(new.clone())));
        if replan {
            self.engine.send(Cmd::ClearNext);
        }
        (self.emit)("audio", serde_json::to_value(new).unwrap_or_default());
    }

    /// Übernimmt, was die Wiedergabe aus den Einstellungen der Oberfläche braucht.
    pub fn apply_options(&self, settings: &Value) {
        let on = autoplay(settings);
        if std::mem::replace(&mut lock(&self.state).autoplay, on) == on {
            return;
        }
        if !on {
            lock(&self.session).drop_auto();
        }
        self.requeue();
    }

    /// Die nächsten Einträge in Spielreihenfolge.
    pub fn coming(&self, n: usize) -> Vec<Entry> {
        let mut s = lock(&self.session);
        s.peek_next();
        s.manual.iter().chain(&s.upcoming).take(n).cloned().collect()
    }

    pub fn set_statistics(&self, on: bool) {
        lock(&self.state).statistics = on;
        let _ = self.db.put("statistics", if on { "on" } else { "off" });
    }

    pub fn set_device(&self, id: Option<String>) -> Result<String, String> {
        let (tx, rx) = mpsc::channel();
        self.engine.send(Cmd::Device(id.clone(), tx));
        let name = rx.recv_timeout(Duration::from_secs(8)).map_err(|_| "Das Gerät antwortet nicht".to_string())??;
        let _ = self.db.put("device", id.as_deref().unwrap_or(""));
        lock(&self.state).device = id;
        self.publish();
        Ok(name)
    }

    pub fn preview(&self, a: i64, b: i64, plan: Transition) -> Result<(), String> {
        let (Some(x), Some(y)) = (self.db.track(a)?, self.db.track(b)?) else { return Err("Titel nicht gefunden".into()) };
        let sync = if plan.beatmatch { sync_ratio(&beat(&x), &beat(&y)).unwrap_or(1.0) } else { 1.0 };
        let e = |id| Entry { id, track_id: 0, manual: false, auto: false };
        self.engine.send(Cmd::Preview { a: self.item(&e(u64::MAX), &x, 0.0), b: self.item(&e(u64::MAX - 1), &y, 0.0), plan, sync });
        (self.emit)("preview", json!({ "active": true }));
        Ok(())
    }

    pub fn stop_preview(&self) {
        self.engine.send(Cmd::StopPreview);
    }

    pub fn preview_position(&self) -> Option<f64> {
        self.engine.clock.preview()
    }

    pub fn suggest_transition(&self, a: i64, b: i64, seconds: f64) -> Result<Option<Transition>, String> {
        let (Some(x), Some(y)) = (self.db.track(a)?, self.db.track(b)?) else { return Err("Titel nicht gefunden".into()) };
        Ok(auto_transition(&beat(&x), &beat(&y), seconds, true))
    }

    pub fn save_transition(&self, a: i64, b: i64, t: Option<&Transition>) -> Result<(), String> {
        self.db.set_transition(a, b, t)?;
        self.engine.send(Cmd::ClearNext);
        Ok(())
    }

    pub fn want_levels(&self, on: bool) {
        self.engine.want_levels.store(on, std::sync::atomic::Ordering::Relaxed);
    }

    pub fn lyrics(&self, id: i64) -> Result<Option<Lyrics>, String> {
        let Some(t) = self.db.track(id)? else { return Ok(None) };
        if let Some((text, source)) = self.db.lyrics(id)? {
            return Ok(Some(lyrics::parse(&text, &source)));
        }
        Ok(match t.source.as_str() {
            "demo" => t.uri.strip_prefix("demo:").and_then(synth::find).and_then(|d| d.lyrics()),
            "local" => local::sidecar_lyrics(Path::new(&t.uri)).map(|(text, source)| lyrics::parse(&text, &source)),
            _ => None,
        }
        .filter(|l| !l.lines.is_empty()))
    }

    pub fn forget(&self, ids: &[i64]) {
        let hit = {
            let mut s = lock(&self.session);
            for id in ids {
                s.forget_track(*id);
            }
            let hit = s.current.as_ref().is_some_and(|c| ids.contains(&c.track_id));
            if hit {
                s.current = None;
            }
            hit
        };
        if hit {
            lock(&self.state).listening = None;
            self.engine.send(Cmd::Stop);
        }
        self.requeue();
        self.publish();
    }

    pub fn shutdown(&self) {
        self.save_position();
        self.finish_listening();
        self.engine.send(Cmd::Shutdown);
        let _ = self.db.settle();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::providers::demo;

    fn player() -> (Arc<Player>, Arc<Mutex<Vec<String>>>, tempfile::TempDir) {
        // Tests laufen ohne Audiogerät und damit lautlos.
        unsafe { std::env::set_var("REMIXTIFY_AUDIO", "null") };
        let dir = tempfile::tempdir().unwrap();
        let db = Arc::new(Db::memory().unwrap());
        demo::install(&db).unwrap();
        let log = Arc::new(Mutex::new(vec![]));
        let l = log.clone();
        let p = Player::new(db, dir.path().into(), Arc::new(move |n: &str, _| lock(&l).push(n.to_string())));
        (p, log, dir)
    }

    fn ctx() -> Context {
        Context { kind: "test".into(), id: "1".into(), title: "Test".into() }
    }

    fn until(what: &str, f: impl Fn() -> bool) {
        let t = Instant::now();
        while !f() {
            assert!(t.elapsed() < Duration::from_secs(8), "Zeitüberschreitung: {what}");
            std::thread::sleep(Duration::from_millis(10));
        }
    }

    fn id(p: &Player, key: &str) -> i64 {
        p.db.track_by_uri(&format!("demo:{key}")).unwrap().unwrap().id
    }

    #[test]
    fn plays_seeks_and_pauses_on_one_clock() {
        let (p, _, _d) = player();
        let t = id(&p, "signalrot");
        p.play_context(ctx(), &[t], None, None);
        until("Start", || p.playback().playing && p.playback().position_ms > 200.0);
        p.seek(60.0);
        until("Sprung", || (60_000.0..60_800.0).contains(&p.playback().position_ms));
        p.toggle(Some(false));
        until("Pause", || !p.playback().playing);
        std::thread::sleep(Duration::from_millis(120));
        let a = p.playback().position_ms;
        std::thread::sleep(Duration::from_millis(200));
        assert_eq!(a, p.playback().position_ms);
        p.previous();
        assert!(p.playback().position_ms < 200.0);
    }

    #[test]
    fn gapless_change_advances_session_and_repeat_one_stays() {
        let (p, _, _d) = player();
        let (a, b) = (id(&p, "signalrot"), id(&p, "bokeh"));
        p.play_context(ctx(), &[a, b], None, None);
        until("Start", || p.playback().playing);
        p.set_modes(None, Some(Repeat::One));
        let end = p.playback().duration_ms / 1000.0;
        p.seek(end - 0.6);
        until("Wiederholung", || p.playback().position_ms < 5000.0 && p.playback().playing);
        assert_eq!(p.playback().track_id, Some(a));
        p.set_modes(None, Some(Repeat::Off));
        p.seek(end - 0.6);
        until("Folgetitel", || p.playback().track_id == Some(b) && p.playback().playing);
    }

    #[test]
    fn crossfade_uses_saved_transition() {
        let (p, _, _d) = player();
        let (a, b) = (id(&p, "signalrot"), id(&p, "bokeh"));
        let mut plan = p.suggest_transition(a, b, 8.0).unwrap().unwrap();
        plan.start_out = 2.0;
        plan.duration = 1.0;
        plan.preset = "fade".into();
        p.save_transition(a, b, Some(&plan)).unwrap();
        p.play_context(ctx(), &[a, b], None, None);
        until("Start", || p.playback().playing);
        until("Übergang", || p.playback().track_id == Some(b));
        assert!(p.playback().position_ms < 1500.0);
    }

    #[test]
    fn missing_file_is_reported_and_skipped() {
        let (p, log, d) = player();
        let gone = d.path().join("weg.wav").to_string_lossy().to_string();
        p.db.upsert(&[(Track { uri: gone.clone(), source: "local".into(), kind: "music".into(), title: "Weg".into(), ..Default::default() }, 0)]).unwrap();
        let (x, ok) = (p.db.track_by_uri(&gone).unwrap().unwrap().id, id(&p, "bokeh"));
        p.play_context(ctx(), &[x, ok], None, None);
        until("Ausweichen", || p.playback().track_id == Some(ok) && p.playback().playing);
        assert!(lock(&log).contains(&"problem".to_string()));
        assert!(p.db.track(x).unwrap().unwrap().missing);
    }

    #[test]
    fn timer_pauses_and_session_survives_restart() {
        let (p, log, d) = player();
        let (a, b) = (id(&p, "ocker"), id(&p, "bokeh"));
        p.play_context(ctx(), &[a, b], None, None);
        p.enqueue(&[b, b], false);
        until("Start", || p.playback().playing);
        p.seek(30.0);
        p.set_timer(Some(Timer::Until { ends_at: now_ms() + 300 }));
        until("Timer", || !p.playback().playing);
        assert!(p.playback().timer.is_none() && lock(&log).contains(&"timer".to_string()));
        p.shutdown();
        let again = Player::new(p.db.clone(), d.path().into(), Arc::new(|_, _| {}));
        until("Laden", || again.playback().position_ms > 29_000.0);
        let s = again.playback();
        assert!(!s.playing && s.track_id == Some(a));
        assert_eq!(again.queue()["manual"].as_array().unwrap().len(), 2);
    }

    #[test]
    fn similar_songs_follow_the_last_one() {
        let (p, _, _d) = player();
        let (a, b) = (id(&p, "signalrot"), id(&p, "bokeh"));
        p.play_context(ctx(), &[a, b], None, None);
        assert_eq!(p.coming(20).len(), 1);
        p.next();
        let more = p.coming(20);
        assert!(!more.is_empty() && more.iter().all(|e| e.auto && e.track_id != a && e.track_id != b));
        p.set_modes(None, Some(Repeat::All));
        assert!(p.coming(20).iter().all(|e| !e.auto));
        p.set_modes(None, Some(Repeat::Off));
        p.apply_options(&json!({ "autoplay": false }));
        assert!(p.coming(20).iter().all(|e| !e.auto));
    }

    #[test]
    fn dj_mix_sets_its_own_transitions() {
        let (p, _, _d) = player();
        let song = |bpm: f64, key: &str, id: i64| Track { id, kind: "music".into(), bpm: Some(bpm), bpm_confidence: Some(0.9), key: Some(key.into()), duration_ms: 200_000, ..Default::default() };
        let (a, b) = (song(124.0, "8A", 1), song(126.0, "8A", 2));
        assert!(p.plan(&a, &b).0.is_none());
        let t = id(&p, "bokeh");
        p.play_context(Context { kind: DJ_MIX.into(), id: "x".into(), title: "X".into() }, &[t], None, Some(false));
        let (plan, sync) = p.plan(&a, &b);
        assert!(plan.is_some_and(|t| t.preset == "blend") && (sync - 124.0 / 126.0).abs() < 1e-9);
    }

    #[test]
    fn preview_restores_playback() {
        let (p, _, _d) = player();
        let (a, b) = (id(&p, "scherbenlicht"), id(&p, "glashaus"));
        p.play_context(ctx(), &[a], None, None);
        until("Start", || p.playback().playing);
        let plan = p.suggest_transition(a, b, 4.0).unwrap().unwrap();
        p.preview(a, b, plan.clone()).unwrap();
        until("Vorschau", || p.preview_position().is_some_and(|x| x > 0.0));
        assert!(!p.playback().playing);
        p.stop_preview();
        until("Rückkehr", || p.playback().playing && p.preview_position().is_none());
    }
}
