pub mod apo;
pub mod audio;
pub mod backup;
pub mod commands;
pub mod control;
pub mod covers;
pub mod db;
pub mod discord;
pub mod lyrics;
pub mod media;
pub mod model;
pub mod online;
pub mod palette;
pub mod perf;
pub mod player;
pub mod providers;
pub mod remote;
pub mod scrobble;
pub mod session;
pub mod shortcuts;
pub mod similar;
pub mod tray;
pub mod update;
pub mod windows;

use covers::Covers;
use db::Db;
use discord::Discord;
use player::Player;
use providers::spotify;
use serde_json::{Value, json};
use std::{
    path::PathBuf,
    sync::{
        Arc, Mutex, OnceLock, Weak,
        atomic::{AtomicBool, Ordering},
        mpsc::{Receiver, Sender, channel},
    },
    time::{Duration, Instant},
};
use tauri::{Emitter, Manager};

pub struct App {
    pub db: Arc<Db>,
    pub player: Arc<Player>,
    pub covers: Arc<Covers>,
    pub spotify: spotify::Client,
    pub discord: Discord,
    pub meter: perf::Meter,
    pub updates: update::Updates,
    /// Ob eine sichtbare Ansicht Pegel braucht.
    pub levels: AtomicBool,
    pub loopback: audio::loopback::Loopback,
    /// Gesetzt, solange eine fremde Quelle spielt oder pausiert.
    pub foreign: Mutex<Option<control::ForeignNow>>,
    pub scrobbler: scrobble::Scrobbler,
    pub remote: remote::Remote,
    /// Letzte Rückfrage beim Schließen.
    pub asked: Mutex<Option<Instant>>,
    pub english: AtomicBool,
    pub data: PathBuf,
    pub cancel_scan: AtomicBool,
    pub minimized: AtomicBool,
    /// Im Performance-Modus ruht die Titelanalyse.
    pub quiet: Arc<AtomicBool>,
    pub started: Instant,
    analyse: Sender<()>,
}

impl App {
    pub fn analyse(&self) {
        let _ = self.analyse.send(());
    }

    /// Gemessen wird nur, solange eine fremde Quelle spielt und jemand hinsieht.
    pub fn sync_loopback(&self) {
        let playing = self.foreign.lock().unwrap().as_ref().is_some_and(|f| f.playing);
        self.loopback.set(playing && self.levels.load(Ordering::Relaxed));
    }

    pub fn push_discord(&self) {
        if let Some(s) = self.foreign.lock().unwrap().clone() {
            let start = model::now_ms() / 1000 - (s.position_ms / 1000.0) as i64;
            let status = discord::Status { title: s.title, artist: s.artist, album: s.album, start: Some(start), end: Some(start + (s.duration_ms / 1000.0) as i64) };
            return self.discord.update(s.playing.then_some(status));
        }
        let p = self.player.playback();
        let t = p.track_id.and_then(|i| self.db.track(i).ok().flatten());
        self.discord.update(t.filter(|_| p.playing).map(|t| {
            let now = model::now_ms() / 1000;
            let start = now - (p.position_ms / 1000.0) as i64;
            discord::Status { title: t.title, artist: t.artist, album: t.album, start: Some(start), end: Some(start + (p.duration_ms / 1000.0) as i64) }
        }));
    }
}

fn analysis_worker(rx: Receiver<()>, db: Arc<Db>, dir: PathBuf, quiet: Arc<AtomicBool>, emit: player::Emit) {
    perf::background_thread();
    while rx.recv().is_ok() {
        while let Ok(Some(t)) = db.next_unanalysed() {
            while quiet.load(Ordering::Relaxed) {
                std::thread::sleep(Duration::from_secs(5));
            }
            let _ = &dir;
            let done = audio::source::open_uri(&t.uri)
                .ok()
                .and_then(|mut s| audio::analysis::analyse(&mut *s, || quiet.load(Ordering::Relaxed)));
            let saved = match &done {
                Some(a) => db.save_analysis(t.id, a),
                None if quiet.load(Ordering::Relaxed) => continue,
                None => db.mark_analysed(t.id),
            };
            if saved.is_err() {
                break;
            }
            if let Ok(Some(t)) = db.track(t.id) {
                emit("track", serde_json::to_value(t).unwrap_or(Value::Null));
            }
        }
    }
}

fn serve_cover(covers: &Covers, uri: &tauri::http::Uri) -> tauri::http::Response<Vec<u8>> {
    let id = uri.path().trim_start_matches('/');
    let size = uri.query().and_then(|q| q.strip_prefix("s=")).and_then(|s| s.parse().ok());
    let b = tauri::http::Response::builder().header("Access-Control-Allow-Origin", "*");
    match covers.get(id, size) {
        Some((data, mime)) => b.header("Content-Type", mime).header("Cache-Control", "max-age=31536000, immutable").body(data),
        None => b.status(404).body(vec![]),
    }
    .unwrap_or_default()
}

pub fn run() {
    let started = Instant::now();
    let _ = env_logger::try_init();
    let covers_slot: Arc<OnceLock<Arc<Covers>>> = Arc::default();
    let slot = covers_slot.clone();

    let mut builder = tauri::Builder::default();
    // Testläufe dürfen neben einer geöffneten App starten.
    if !windows::testing() {
        builder = builder.plugin(tauri_plugin_single_instance::init(|h, _, _| {
            windows::show_main(h);
        }));
    }
    builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .register_asynchronous_uri_scheme_protocol("cover", move |_, req, res| {
            let covers = slot.get().cloned();
            tauri::async_runtime::spawn_blocking(move || {
                res.respond(match covers {
                    Some(c) => serve_cover(&c, req.uri()),
                    None => tauri::http::Response::new(vec![]),
                })
            });
        })
        .setup(move |tauri_app| {
            let h = tauri_app.handle().clone();
            let data = std::env::var_os("REMIXTIFY_DATA").map(PathBuf::from).unwrap_or(h.path().app_local_data_dir()?);
            std::fs::create_dir_all(&data)?;
            let db = Arc::new(Db::open(&data.join("remixtify.db"))?);
            let _ = providers::demo::tidy(&db);
            let covers = Arc::new(Covers::new(data.join("covers"))?);
            let _ = covers_slot.set(covers.clone());

            let media: Arc<Mutex<Option<media::Media>>> = Arc::default();
            let (notify, changes) = channel::<()>();
            let notify = Mutex::new(notify);
            let hs = h.clone();
            let secret: Box<dyn scrobble::Secret> = if windows::testing() { Box::new(scrobble::Volatile::default()) } else { Box::new(scrobble::Keyring) };
            let base = std::env::var("REMIXTIFY_LISTENBRAINZ").ok().filter(|_| windows::testing()).unwrap_or_else(|| "https://api.listenbrainz.org".into());
            let scrobbler = scrobble::Scrobbler::new(db.clone(), base, secret, move |s| {
                let _ = hs.emit("scrobble", s);
            });
            let hh = h.clone();
            let (listens, tracks) = (scrobbler.clone(), db.clone());
            let emit: player::Emit = Arc::new(move |name, v| {
                if name == "listening" || name == "listened" {
                    // Die erzeugten Demostücke gehören in keine Hörstatistik.
                    let track = v["trackId"].as_i64().and_then(|i| tracks.track(i).ok().flatten()).filter(|t| t.kind == "music" && (t.source != "demo" || windows::testing()));
                    if let Some(t) = track {
                        match (v["startedAt"].as_i64(), v["ms"].as_i64()) {
                            (Some(at), Some(ms)) => listens.heard(t, at, ms),
                            _ => listens.playing(t),
                        }
                    }
                    return;
                }
                if name == "playback" {
                    let _ = notify.lock().map(|n| n.send(()));
                }
                let _ = hh.emit(name, v);
            });
            let player = Player::new(db.clone(), data.join("episodes"), emit.clone());
            player.apply_volume();

            let quiet = Arc::new(AtomicBool::new(false));
            let (analyse, rx) = channel();
            {
                let (db, dir, quiet) = (db.clone(), data.join("episodes"), quiet.clone());
                std::thread::Builder::new().name("analyse".into()).spawn(move || analysis_worker(rx, db, dir, quiet, emit))?;
            }
            let _ = analyse.send(());

            let hd = h.clone();
            let loopback = audio::loopback::Loopback::default();
            let hl = h.clone();
            loopback.run(move |l| {
                let _ = hl.emit("levels", l);
            });
            tauri_app.manage(App {
                db: db.clone(),
                player: player.clone(),
                covers: covers.clone(),
                spotify: spotify::client(windows::testing()),
                discord: Discord::new(move |r| {
                    let _ = hd.emit("discord", json!({ "connected": r.is_ok(), "error": r.err() }));
                }),
                meter: Default::default(),
                updates: Default::default(),
                foreign: Default::default(),
                scrobbler,
                remote: Default::default(),
                asked: Default::default(),
                english: AtomicBool::new(db.get("settings").ok().flatten().is_some_and(|s| s.contains("\"language\":\"en\""))),
                levels: Default::default(),
                loopback: loopback.clone(),
                data: data.clone(),
                cancel_scan: Default::default(),
                minimized: Default::default(),
                quiet,
                started,
                analyse,
            });

            let window = windows::main(&h)?;
            let target = loopback.clone();
            windows::on_browser_process(&window, move |id| target.target(id));
            #[cfg(windows)]
            let hwnd = window.hwnd().ok().map(|w| w.0);
            #[cfg(not(windows))]
            let hwnd = None;
            let _ = &window;
            *media.lock().unwrap() = media::Media::new(hwnd, Arc::downgrade(&player));
            update::schedule(h.clone());
            if let Err(e) = tray::create(&h) {
                log::warn!("Infobereich: {e}");
            }
            let hr = h.clone();
            std::thread::spawn(move || remote::resume(&hr));
            system_sync(h.clone(), changes, media, Arc::downgrade(&player), data);
            Ok(())
        })
        .on_window_event(windows::on_event)
        .invoke_handler(tauri::generate_handler![
            commands::boot, commands::library, commands::playback, commands::play_context, commands::transport,
            commands::set_volume, commands::set_modes, commands::enqueue, commands::edit_queue, commands::set_timer,
            commands::set_liked, commands::set_pins, commands::create_playlist, commands::update_playlist,
            commands::set_playlist_items, commands::delete_playlist, commands::restore_playlist, commands::add_folder,
            commands::rescan, commands::cancel_scan, commands::remove_folder, commands::import_paths, commands::relink,
            commands::remove_tracks, commands::set_kind, commands::set_progress, commands::demo, commands::subscribe_feed,
            commands::refresh_feeds, commands::remove_feed, commands::get_lyrics, commands::set_lyrics, commands::lyrics_source,
            commands::bookmarks, commands::add_bookmark, commands::remove_bookmark, commands::plays, commands::clear_plays,
            commands::set_statistics, commands::set_audio, commands::devices, commands::set_device, commands::want_levels,
            commands::peaks, commands::get_transition, commands::save_transition, commands::preview_transition,
            commands::preview_position, commands::palette, commands::save_settings, commands::write_file, commands::read_file,
            commands::storage, commands::clear_cache, commands::usage, commands::mini_player, commands::ready,
            commands::set_efficiency, commands::configure_discord, commands::spotify_connect, commands::spotify_disconnect,
            commands::spotify_get, commands::spotify_token, commands::spotify_cover,
            commands::foreign_status, commands::add_spotify_plays, commands::spotify_plays,
            commands::find_lyrics, commands::set_own_lyrics, commands::spotify_control, commands::open_link, commands::reveal_file,
            commands::update_phase, commands::check_update, commands::install_update,
            commands::set_playlist_rules, commands::cover_from_file, commands::write_tags, commands::write_image,
            commands::export_backup, commands::import_backup, commands::system_info, commands::apo_status, commands::apo_text, commands::set_apo, commands::quit, commands::hide_window, commands::act, commands::set_shortcuts,
            commands::scrobble_connect, commands::scrobble_disconnect, commands::remote_status, commands::set_remote,
        ])
        .run(tauri::generate_context!())
        .expect("Remixtify konnte nicht gestartet werden");
}

/// Hält Mediensteuerung und Discord aktuell. Sammelt schnelle Folgen von Änderungen zusammen.
fn system_sync(h: tauri::AppHandle, changes: Receiver<()>, media: Arc<Mutex<Option<media::Media>>>, player: Weak<Player>, data: PathBuf) {
    std::thread::spawn(move || {
        let mut last = (None, false, 0i64);
        while changes.recv().is_ok() {
            std::thread::sleep(Duration::from_millis(60));
            while changes.try_recv().is_ok() {}
            let Some(p) = player.upgrade() else { return };
            let s = p.playback();
            // Fortlaufende Position braucht keine Meldung, ein Sprung schon.
            let origin = model::now_ms() - s.position_ms as i64;
            let same = last.0 == s.track_id && last.1 == s.playing && (!s.playing || (last.2 - origin).abs() < 1500);
            if same {
                continue;
            }
            last = (s.track_id, s.playing, origin);
            let app = h.state::<App>();
            let track = s.track_id.and_then(|i| app.db.track(i).ok().flatten());
            let cover = track.as_ref().and_then(|t| t.cover.as_ref()).and_then(|c| app.covers.get(c, Some(384))).and_then(|(bytes, _)| {
                let path = data.join("now-playing.jpg");
                std::fs::write(&path, bytes).ok()?;
                Some(format!("file://{}", path.to_string_lossy()))
            });
            if let Some(m) = media.lock().unwrap().as_mut() {
                m.update(&s, track.as_ref().map(|t| media::Now { title: &t.title, artist: &t.artist, album: &t.album, cover: cover.as_deref() }));
            }
            if app.foreign.lock().unwrap().is_none() {
                tray::title(&h, track.as_ref().map(|t| (t.title.as_str(), t.artist.as_str())));
            }
            app.push_discord();
        }
    });
}
