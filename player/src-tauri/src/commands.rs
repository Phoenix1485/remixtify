use crate::{
    App,
    audio::{dsp::AudioSettings, mixer::Transition, output},
    covers::dir_size,
    lyrics::{self, Lyrics},
    model::*,
    palette::Palette,
    perf::Usage,
    player::{Playback, Timer},
    providers::{self, demo, feeds, local},
    session::{Context, Repeat},
};
use serde::Deserialize;
use serde_json::{Value, json};
use std::{path::Path, sync::atomic::Ordering};
use tauri::{AppHandle, Emitter, Manager, State};

type R<T> = Result<T, String>;
type S<'a> = State<'a, App>;

#[tauri::command(async)]
pub fn boot(h: AppHandle, app: S) -> R<Value> {
    Ok(json!({
        "library": app.db.library()?,
        "playback": app.player.playback(),
        "queue": app.player.queue(),
        "audio": app.player.audio_settings(),
        "settings": app.db.get("settings")?.and_then(|s| serde_json::from_str::<Value>(&s).ok()),
        "providers": providers::all().into_iter().map(|(id, c)| json!({ "id": id, "capabilities": c })).collect::<Vec<_>>(),
        "spotify": app.spotify.connected(),
        "platform": std::env::consts::OS,
        "version": h.package_info().version.to_string(),
        "update": app.updates.phase(),
        "userName": std::env::var("USERNAME").or_else(|_| std::env::var("USER")).unwrap_or_default(),
        "startupMs": app.started.elapsed().as_millis() as u64,
    }))
}

#[tauri::command(async)]
pub fn library(app: S) -> R<Library> {
    app.db.library()
}

#[tauri::command(async)]
pub fn playback(app: S) -> Playback {
    app.player.playback()
}

#[tauri::command(async)]
pub fn play_context(app: S, context: Context, tracks: Vec<i64>, start: Option<usize>, shuffle: Option<bool>) {
    app.player.play_context(context, &tracks, start, shuffle);
}

#[tauri::command(async)]
pub fn transport(app: S, action: String, value: Option<f64>) -> R<()> {
    let p = &app.player;
    let v = value.unwrap_or(0.0);
    match action.as_str() {
        "toggle" => p.toggle(None),
        "play" => p.toggle(Some(true)),
        "pause" => p.toggle(Some(false)),
        "next" => p.next(),
        "previous" => p.previous(),
        "seek" => p.seek(v / 1000.0),
        "jump" => p.jump(v as u64),
        "speed" => p.set_speed(v),
        _ => return Err("Unbekannter Befehl".into()),
    }
    Ok(())
}

#[tauri::command(async)]
pub fn set_volume(app: S, volume: f32, muted: bool) {
    app.player.set_volume(volume, muted);
}

#[tauri::command(async)]
pub fn set_modes(app: S, shuffle: Option<bool>, repeat: Option<Repeat>) {
    app.player.set_modes(shuffle, repeat);
}

#[tauri::command(async)]
pub fn enqueue(app: S, tracks: Vec<i64>, next: bool) {
    app.player.enqueue(&tracks, next);
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", tag = "op")]
pub enum QueueEdit {
    Remove { id: u64 },
    Move { id: u64, manual: bool, index: usize },
    Clear,
    Undo,
}

#[tauri::command(async)]
pub fn edit_queue(app: S, edit: QueueEdit) {
    app.player.edit_queue(|s| match edit {
        QueueEdit::Remove { id } => s.remove(id),
        QueueEdit::Move { id, manual, index } => s.reorder(id, manual, index),
        QueueEdit::Clear => {
            s.clear_manual();
        }
        QueueEdit::Undo => {
            s.undo();
        }
    });
}

#[tauri::command(async)]
pub fn set_timer(app: S, timer: Option<Timer>, track_end: Option<bool>) {
    if track_end == Some(true) { app.player.end_of_track_timer() } else { app.player.set_timer(timer) }
}

fn changed(h: &AppHandle) {
    let _ = h.emit("library", json!({}));
}

#[tauri::command(async)]
pub fn set_liked(h: AppHandle, app: S, id: i64, liked: bool) -> R<Track> {
    app.db.set_liked(id, liked.then(now_ms))?;
    let t = app.db.track(id)?.ok_or("Titel nicht gefunden")?;
    let _ = h.emit("track", &t);
    Ok(t)
}

#[tauri::command(async)]
pub fn set_pins(h: AppHandle, app: S, pins: Vec<Pin>) -> R<()> {
    app.db.set_pins(&pins)?;
    changed(&h);
    Ok(())
}

#[tauri::command(async)]
pub fn create_playlist(h: AppHandle, app: S, name: String, folder: Option<String>, tracks: Vec<i64>) -> R<i64> {
    let id = app.db.create_playlist(name.trim(), folder.as_deref(), &tracks)?;
    changed(&h);
    Ok(id)
}

#[tauri::command(async)]
pub fn update_playlist(h: AppHandle, app: S, id: i64, name: String, description: String, folder: Option<String>) -> R<()> {
    if name.trim().is_empty() {
        return Err("Der Name darf nicht leer sein".into());
    }
    app.db.update_playlist(id, name.trim(), description.trim(), folder.as_deref().map(str::trim).filter(|f| !f.is_empty()))?;
    changed(&h);
    Ok(())
}

#[tauri::command(async)]
pub fn set_playlist_items(h: AppHandle, app: S, id: i64, items: Vec<PlaylistItem>) -> R<()> {
    app.db.set_playlist_items(id, &items)?;
    changed(&h);
    Ok(())
}

#[tauri::command(async)]
pub fn delete_playlist(h: AppHandle, app: S, id: i64) -> R<()> {
    app.db.delete_playlist(id)?;
    changed(&h);
    Ok(())
}

#[tauri::command(async)]
pub fn restore_playlist(h: AppHandle, app: S, playlist: Playlist) -> R<()> {
    app.db.restore_playlist(&playlist)?;
    changed(&h);
    Ok(())
}

fn run_scan(h: &AppHandle, app: &App, folder: &Folder) -> R<local::ScanReport> {
    app.cancel_scan.store(false, Ordering::Relaxed);
    let r = local::scan(
        &app.db,
        &app.covers,
        folder,
        || app.cancel_scan.load(Ordering::Relaxed),
        |done, total| {
            let _ = h.emit("scan", json!({ "path": folder.path, "done": done, "total": total }));
        },
    );
    let _ = h.emit("scan", json!({ "path": folder.path, "finished": true }));
    changed(h);
    app.analyse();
    r
}

#[tauri::command(async)]
pub fn add_folder(h: AppHandle, app: S, path: String, kind: String) -> R<local::ScanReport> {
    if !Path::new(&path).is_dir() {
        return Err("Ordner nicht gefunden".into());
    }
    app.db.add_folder(&path, &kind)?;
    run_scan(&h, &app, &Folder { path, kind, scanned_at: None })
}

#[tauri::command(async)]
pub fn rescan(h: AppHandle, app: S) -> R<Vec<Value>> {
    let mut out = vec![];
    for f in app.db.library()?.folders {
        out.push(match run_scan(&h, &app, &f) {
            Ok(r) => json!({ "path": f.path, "report": r }),
            Err(e) => json!({ "path": f.path, "error": e }),
        });
    }
    Ok(out)
}

#[tauri::command(async)]
pub fn cancel_scan(app: S) {
    app.cancel_scan.store(true, Ordering::Relaxed);
}

#[tauri::command(async)]
pub fn remove_folder(h: AppHandle, app: S, path: String) -> R<()> {
    let root = Path::new(&path).to_path_buf();
    let ids: Vec<i64> = app.db.local_uris()?.into_iter().filter(|(_, u, _)| Path::new(u).starts_with(&root)).map(|t| t.0).collect();
    app.player.forget(&ids);
    app.db.remove_folder(&path)?;
    changed(&h);
    Ok(())
}

/// Dateien und Ordner aus Drag-and-drop. Ordner werden dauerhaft eingebunden, Dateien einzeln aufgenommen.
#[tauri::command(async)]
pub fn import_paths(h: AppHandle, app: S, paths: Vec<String>) -> R<Value> {
    let (mut tracks, mut failed, mut added) = (vec![], vec![], 0);
    for p in paths {
        let path = Path::new(&p);
        if path.is_dir() {
            app.db.add_folder(&p, "auto")?;
            added += run_scan(&h, &app, &Folder { path: p, kind: "auto".into(), scanned_at: None })?.added;
        } else if local::is_audio(path) {
            match local::read_track(path, &app.covers, "auto") {
                Ok(t) => tracks.push(t),
                Err(e) => failed.push(format!("{p}: {e}")),
            }
        } else {
            failed.push(format!("{p}: Dateityp wird nicht unterstützt"));
        }
    }
    app.db.upsert(&tracks)?;
    let ids: Vec<i64> = tracks.iter().filter_map(|t| app.db.track_by_uri(&t.0.uri).ok().flatten()).map(|t| t.id).collect();
    changed(&h);
    app.analyse();
    Ok(json!({ "added": added + tracks.len(), "ids": ids, "failed": failed }))
}

#[tauri::command(async)]
pub fn relink(h: AppHandle, app: S, id: i64, path: String) -> R<()> {
    if !local::is_audio(Path::new(&path)) {
        return Err("Dateityp wird nicht unterstützt".into());
    }
    app.db.relink(id, &path)?;
    changed(&h);
    Ok(())
}

#[tauri::command(async)]
pub fn remove_tracks(h: AppHandle, app: S, ids: Vec<i64>) -> R<()> {
    app.player.forget(&ids);
    app.db.delete_tracks(&ids)?;
    changed(&h);
    Ok(())
}

#[tauri::command(async)]
pub fn set_kind(h: AppHandle, app: S, ids: Vec<i64>, kind: String) -> R<()> {
    if !["music", "episode", "chapter"].contains(&kind.as_str()) {
        return Err("Unbekannte Medienart".into());
    }
    app.db.set_kind(&ids, &kind)?;
    changed(&h);
    Ok(())
}

#[tauri::command(async)]
pub fn set_progress(h: AppHandle, app: S, id: i64, position_ms: i64, finished: bool) -> R<()> {
    app.db.set_progress(id, position_ms, finished)?;
    changed(&h);
    Ok(())
}

#[tauri::command(async)]
pub fn demo(h: AppHandle, app: S, on: bool) -> R<()> {
    if on {
        demo::install(&app.db)?;
        app.analyse();
    } else {
        let ids: Vec<i64> = app.db.library()?.tracks.iter().filter(|t| t.source == "demo").map(|t| t.id).collect();
        app.player.forget(&ids);
        demo::remove(&app.db)?;
    }
    changed(&h);
    Ok(())
}

#[tauri::command(async)]
pub fn subscribe_feed(h: AppHandle, app: S, url: String) -> R<i64> {
    let id = feeds::subscribe(&app.db, &app.covers, url.trim())?;
    changed(&h);
    Ok(id)
}

#[tauri::command(async)]
pub fn refresh_feeds(h: AppHandle, app: S) -> R<Vec<String>> {
    let failed = app.db.feeds()?.iter().filter_map(|f| feeds::subscribe(&app.db, &app.covers, &f.url).err().map(|e| format!("{}: {e}", f.title))).collect();
    changed(&h);
    Ok(failed)
}

#[tauri::command(async)]
pub fn remove_feed(h: AppHandle, app: S, id: i64) -> R<()> {
    let ids: Vec<i64> = app.db.library()?.tracks.iter().filter(|t| t.feed_id == Some(id)).map(|t| t.id).collect();
    app.player.forget(&ids);
    app.db.remove_feed(id)?;
    changed(&h);
    Ok(())
}

#[tauri::command(async)]
pub fn get_lyrics(app: S, id: i64) -> R<Option<Lyrics>> {
    app.player.lyrics(id)
}

#[tauri::command(async)]
pub fn set_lyrics(h: AppHandle, app: S, id: i64, text: Option<String>, path: Option<String>) -> R<Option<Lyrics>> {
    let text = match path {
        Some(p) => Some(std::fs::read_to_string(&p).map_err(|e| format!("LRC-Datei nicht lesbar: {e}"))?),
        None => text,
    };
    if let Some(t) = &text
        && lyrics::parse(t, "").lines.is_empty()
    {
        return Err("Die Datei enthält keinen Text".into());
    }
    app.db.set_lyrics(id, text.as_deref(), "Eigener Text")?;
    let _ = h.emit("lyrics", json!({ "id": id }));
    app.player.lyrics(id)
}

#[tauri::command(async)]
pub fn lyrics_source(app: S, id: i64) -> R<String> {
    Ok(app.player.lyrics(id)?.map(|l| lyrics::to_lrc(&l)).unwrap_or_default())
}

#[tauri::command(async)]
pub fn bookmarks(app: S) -> R<Vec<Bookmark>> {
    app.db.bookmarks()
}

#[tauri::command(async)]
pub fn add_bookmark(app: S, track_id: i64, position_ms: i64, note: String) -> R<Vec<Bookmark>> {
    app.db.add_bookmark(track_id, position_ms, note.trim())?;
    app.db.bookmarks()
}

#[tauri::command(async)]
pub fn remove_bookmark(app: S, id: i64) -> R<Vec<Bookmark>> {
    app.db.remove_bookmark(id)?;
    app.db.bookmarks()
}

#[tauri::command(async)]
pub fn plays(app: S, from: i64, to: i64) -> R<Vec<Play>> {
    app.db.plays(from, to)
}

#[tauri::command(async)]
pub fn clear_plays(h: AppHandle, app: S) -> R<()> {
    app.db.clear_plays()?;
    // Spotify liefert die letzten 50 Titel weiter, Gelöschtes darf damit nicht zurückkommen.
    app.db.put("plays_cleared", &now_ms().to_string())?;
    let _ = h.emit("history", json!({}));
    Ok(())
}

#[tauri::command(async)]
pub fn set_statistics(app: S, on: bool) {
    app.player.set_statistics(on);
}

#[tauri::command(async)]
pub fn set_audio(app: S, settings: AudioSettings) {
    app.player.set_audio_settings(settings);
}

#[tauri::command(async)]
pub fn devices() -> Vec<output::DeviceInfo> {
    output::list_devices()
}

#[tauri::command(async)]
pub fn set_device(app: S, id: Option<String>) -> R<String> {
    app.player.set_device(id)
}

#[tauri::command(async)]
pub fn want_levels(app: S, on: bool) {
    app.player.want_levels(on);
    app.levels.store(on, Ordering::Relaxed);
    app.sync_loopback();
}

#[tauri::command(async)]
pub fn peaks(app: S, id: i64) -> R<tauri::ipc::Response> {
    Ok(tauri::ipc::Response::new(app.db.peaks(id)?.unwrap_or_default()))
}

#[tauri::command(async)]
pub fn get_transition(app: S, a: i64, b: i64, seconds: f64) -> R<Value> {
    Ok(json!({ "saved": app.db.transition(a, b)?, "suggested": app.player.suggest_transition(a, b, seconds)? }))
}

#[tauri::command(async)]
pub fn save_transition(app: S, a: i64, b: i64, spec: Option<Transition>) -> R<()> {
    app.player.save_transition(a, b, spec.as_ref())
}

#[tauri::command(async)]
pub fn preview_transition(app: S, a: i64, b: i64, spec: Option<Transition>) -> R<()> {
    match spec {
        Some(t) => app.player.preview(a, b, t),
        None => {
            app.player.stop_preview();
            Ok(())
        }
    }
}

#[tauri::command(async)]
pub fn preview_position(app: S) -> Option<f64> {
    app.player.preview_position()
}

#[tauri::command(async)]
pub fn palette(app: S, cover: String) -> R<Option<Palette>> {
    app.covers.palette(&app.db, &cover)
}

#[tauri::command(async)]
pub fn save_settings(w: tauri::WebviewWindow, app: S, settings: Value) -> R<()> {
    app.db.put("settings", &settings.to_string())?;
    // Der Absender steht dabei, damit sein eigener, inzwischen veralteter Stand nichts überschreibt.
    let _ = w.emit("settings", json!({ "from": w.label(), "settings": settings }));
    Ok(())
}

#[tauri::command(async)]
pub fn write_file(path: String, contents: String) -> R<()> {
    let ok = Path::new(&path).extension().is_some_and(|e| ["json", "lrc", "m3u8"].iter().any(|x| e.eq_ignore_ascii_case(x)));
    if !ok {
        return Err("Nur JSON, LRC und M3U8 lassen sich exportieren".into());
    }
    std::fs::write(path, contents).map_err(|e| format!("Speichern fehlgeschlagen: {e}"))
}

#[tauri::command(async)]
pub fn read_file(path: String) -> R<String> {
    let ok = Path::new(&path).extension().is_some_and(|e| ["json", "lrc"].iter().any(|x| e.eq_ignore_ascii_case(x)));
    if !ok {
        return Err("Nur JSON und LRC lassen sich importieren".into());
    }
    std::fs::read_to_string(path).map_err(|e| format!("Datei nicht lesbar: {e}"))
}

#[tauri::command(async)]
pub fn storage(app: S) -> R<Value> {
    let l = app.db.library()?;
    let sum = |s: &str| l.tracks.iter().filter(|t| t.source == s).map(|t| t.size).sum::<i64>();
    Ok(json!({
        "dataDir": app.data.to_string_lossy(),
        "covers": app.covers.size(),
        "episodes": dir_size(&app.player.episodes_dir),
        "database": std::fs::metadata(app.data.join("remixtify.db")).map(|m| m.len()).unwrap_or(0),
        "music": sum("local"),
    }))
}

#[tauri::command(async)]
pub fn clear_cache(app: S, what: String) -> R<u64> {
    match what.as_str() {
        "covers" => Ok(app.covers.prune(&app.db.covers_in_use()?)),
        "episodes" => {
            let dir = &app.player.episodes_dir;
            let size = dir_size(dir);
            let current = app.player.playback().track_id.and_then(|i| app.db.track(i).ok().flatten()).map(|t| feeds::cache_path(dir, &t.uri));
            for e in std::fs::read_dir(dir).into_iter().flatten().flatten() {
                if Some(e.path()) != current {
                    let _ = std::fs::remove_file(e.path());
                }
            }
            Ok(size.saturating_sub(dir_size(dir)))
        }
        _ => Err("Unbekannter Speicherbereich".into()),
    }
}

#[tauri::command(async)]
pub fn usage(app: S) -> Usage {
    app.meter.read()
}

#[tauri::command]
pub async fn mini_player(h: AppHandle, open: bool, on_top: bool, square: bool) -> R<()> {
    crate::windows::mini(&h, open, on_top, square)
}

#[tauri::command]
pub async fn ready(h: AppHandle) {
    if let Some(w) = h.get_webview_window("main") {
        crate::windows::reveal(&w);
    }
}

#[tauri::command(async)]
pub fn set_efficiency(app: S, on: bool) {
    app.quiet.store(on, Ordering::Relaxed);
}

#[tauri::command(async)]
pub fn configure_discord(app: S, app_id: Option<String>) -> R<()> {
    let id = app_id.map(|s| s.trim().to_string());
    if id.as_ref().is_some_and(String::is_empty) {
        return Err("Trage zuerst die Anwendungs-ID von Discord ein.".into());
    }
    if id.as_ref().is_some_and(|i| i.len() < 17 || !i.chars().all(|c| c.is_ascii_digit())) {
        return Err("Die Anwendungs-ID von Discord besteht aus 17 bis 20 Ziffern.".into());
    }
    app.discord.configure(id);
    app.push_discord();
    Ok(())
}

#[tauri::command(async)]
pub fn spotify_connect(h: AppHandle, app: S, client_id: String) -> R<()> {
    use tauri_plugin_opener::OpenerExt;
    app.spotify.connect(&client_id, |url| {
        // Im Test antwortet der Gegenserver selbst, es öffnet sich kein Browser.
        if crate::windows::testing() {
            let url = url.to_string();
            std::thread::spawn(move || crate::providers::feeds::agent().get(url).call().map(drop));
            return;
        }
        let _ = h.opener().open_url(url, None::<&str>);
    })
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ForeignNow {
    title: String,
    artist: String,
    album: String,
    position_ms: f64,
    duration_ms: f64,
    playing: bool,
}

/// Titel einer fremden Quelle für den Discord-Status, `null` gibt ihn an die lokale Musik zurück.
#[tauri::command(async)]
pub fn foreign_status(app: S, now: Option<ForeignNow>) {
    *app.foreign.lock().unwrap() = now.map(|n| {
        n.playing.then(|| {
            let start = now_ms() / 1000 - (n.position_ms / 1000.0) as i64;
            crate::discord::Status { title: n.title, artist: n.artist, album: n.album, start: Some(start), end: Some(start + (n.duration_ms / 1000.0) as i64) }
        })
    });
    app.push_discord();
    app.sync_loopback();
}

/// Übernimmt Wiedergaben aus dem Verlauf von Spotify, sofern der Hörverlauf geführt werden darf.
#[tauri::command(async)]
pub fn add_spotify_plays(app: S, plays: Vec<SpotifyPlay>) -> R<usize> {
    if app.db.get("statistics")?.as_deref() == Some("off") {
        return Ok(0);
    }
    let cleared: i64 = app.db.get("plays_cleared")?.and_then(|s| s.parse().ok()).unwrap_or(0);
    let fresh: Vec<SpotifyPlay> = plays.into_iter().filter(|p| p.played_at > cleared).collect();
    app.db.add_spotify_plays(&fresh)
}

#[tauri::command(async)]
pub fn spotify_plays(app: S, from: i64, to: i64) -> R<Vec<SpotifyPlay>> {
    app.db.spotify_plays(from, to)
}

#[tauri::command(async)]
pub fn spotify_disconnect(app: S) -> R<()> {
    app.db.clear_spotify_plays()?;
    app.spotify.disconnect()
}

#[tauri::command(async)]
pub fn spotify_get(app: S, path: String) -> R<Value> {
    app.spotify.get(&path).map_err(|e| e.to_string())
}

#[tauri::command(async)]
pub fn spotify_token(app: S) -> R<String> {
    app.spotify.access_token().map_err(|e| e.to_string())
}

/// Legt ein Spotify-Cover in den Arbeitsspeicher, damit Farben und Szenen damit arbeiten wie mit eigenen.
#[tauri::command(async)]
pub fn spotify_cover(app: S, url: String) -> R<Option<String>> {
    if let Some(id) = app.covers.guest_id(&url) {
        return Ok(Some(id));
    }
    let data = app.spotify.image(&url).map_err(|e| e.to_string())?;
    Ok(app.covers.add_guest(&url, data))
}

#[derive(serde::Deserialize)]
pub struct LyricsQuery {
    uri: String,
    artists: Vec<String>,
    title: String,
    album: String,
    seconds: f64,
    online: bool,
}

/// Eigener Text geht vor, danach fragt die App LRCLIB, sofern das eingeschaltet ist.
#[tauri::command(async)]
pub fn find_lyrics(app: S, q: LyricsQuery) -> R<Option<Lyrics>> {
    if let Some(text) = app.db.get(&format!("own:{}", q.uri))?.filter(|t| !t.is_empty()) {
        return Ok(Some(lyrics::parse(&text, "Eigener Text")));
    }
    if !q.online {
        return Ok(None);
    }
    crate::online::find(&app.db, &crate::online::Wanted { artists: &q.artists, title: &q.title, album: &q.album, seconds: q.seconds })
}

#[tauri::command(async)]
pub fn set_own_lyrics(h: AppHandle, app: S, id: i64, uri: String, text: Option<String>) -> R<()> {
    app.db.put(&format!("own:{uri}"), text.as_deref().unwrap_or(""))?;
    let _ = h.emit("lyrics", json!({ "id": id }));
    Ok(())
}

#[tauri::command(async)]
pub fn spotify_control(app: S, action: String, arg: Value) -> R<Value> {
    app.spotify.control(&action, &arg).map_err(|e| e.to_string())
}

#[tauri::command(async)]
pub fn open_link(h: AppHandle, url: String) -> R<()> {
    use tauri_plugin_opener::OpenerExt;
    if !url.starts_with("https://") {
        return Err("Nur https-Adressen".into());
    }
    h.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

#[tauri::command(async)]
pub fn reveal_file(h: AppHandle, app: S, id: i64) -> R<()> {
    use tauri_plugin_opener::OpenerExt;
    let t = app.db.track(id)?.filter(|t| t.source == "local").ok_or("Zu diesem Titel gibt es keine Datei")?;
    h.opener().reveal_item_in_dir(&t.uri).map_err(|e| e.to_string())
}

#[tauri::command(async)]
pub fn update_phase(app: S) -> crate::update::Phase {
    app.updates.phase()
}

#[tauri::command]
pub async fn check_update(h: AppHandle) {
    crate::update::check(&h).await;
}

#[tauri::command(async)]
pub fn install_update(h: AppHandle) -> R<()> {
    crate::update::install(&h)
}
