//! Befehle, die von außerhalb des Hauptfensters kommen: Infobereich, globale Tasten und Handy.
use crate::{App, model::now_ms, session::Repeat, windows};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use tauri::{AppHandle, Emitter, Manager};

/// Titel einer fremden Quelle, gemeldet von der Oberfläche. Nur dort lebt deren Player.
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ForeignNow {
    pub title: String,
    pub artist: String,
    pub album: String,
    pub position_ms: f64,
    pub duration_ms: f64,
    pub playing: bool,
    #[serde(default)]
    pub cover: Option<String>,
    #[serde(default)]
    pub liked: bool,
    #[serde(default)]
    pub shuffle: bool,
    #[serde(default)]
    pub repeat: Repeat,
    #[serde(default)]
    pub next: Vec<Next>,
    /// Zeitpunkt der Meldung, daraus folgt die laufende Position.
    #[serde(default)]
    pub at: i64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Next {
    pub id: i64,
    pub title: String,
    pub artist: String,
    pub cover: Option<String>,
}

pub fn settings(app: &App) -> Value {
    app.db.get("settings").ok().flatten().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(Value::Null)
}

pub fn playing(app: &App) -> bool {
    match &*app.foreign.lock().unwrap() {
        Some(f) => f.playing,
        None => app.player.playback().playing,
    }
}

fn order(h: &AppHandle, name: &str, value: Option<f64>) {
    let _ = h.emit_to("main", "order", json!({ "name": name, "value": value }));
}

/// Führt einen Befehl an der Quelle aus, die gerade die Wiedergabe belegt.
pub fn act(h: &AppHandle, name: &str, value: Option<f64>) -> Result<(), String> {
    let app = h.state::<App>();
    let p = &app.player;
    let v = value.unwrap_or(0.0);
    let foreign = app.foreign.lock().unwrap().is_some();
    let s = p.playback();
    match name {
        "show" => windows::show_main(h),
        "mini" => {
            let on = |k: &str, d: bool| settings(&app)[k].as_bool().unwrap_or(d);
            windows::mini(h, h.get_webview_window("mini").is_none(), on("miniOnTop", true), on("miniSquare", false))?;
        }
        "quit" => windows::quit(h),
        "volume" => p.set_volume(v as f32, false),
        "volumeUp" => p.set_volume(s.volume + 0.05, false),
        "volumeDown" => p.set_volume(s.volume - 0.05, false),
        "mute" => p.set_volume(s.volume, !s.muted),
        "toggle" | "play" | "pause" | "next" | "previous" | "seek" | "jump" | "like" | "shuffle" | "repeat" => {
            // Ohne geladenen Titel sucht die Oberfläche einen aus.
            if foreign || s.track_id.is_none() {
                order(h, name, value);
                return Ok(());
            }
            match name {
                "toggle" => p.toggle(None),
                "play" => p.toggle(Some(true)),
                "pause" => p.toggle(Some(false)),
                "next" => p.next(),
                "previous" => p.previous(),
                "seek" => p.seek(v / 1000.0),
                "jump" => p.jump(v as u64),
                "shuffle" => p.set_modes(Some(!s.shuffle), None),
                "repeat" => {
                    let next = match s.repeat {
                        Repeat::Off => Repeat::All,
                        Repeat::All => Repeat::One,
                        Repeat::One => Repeat::Off,
                    };
                    p.set_modes(None, Some(next));
                }
                _ => {
                    let id = s.track_id.unwrap_or_default();
                    let t = app.db.track(id)?.ok_or("Titel nicht gefunden")?;
                    app.db.set_liked(id, t.liked_at.is_none().then(now_ms))?;
                    let _ = h.emit("track", app.db.track(id)?);
                }
            }
        }
        _ => return Err("Unbekannter Befehl".into()),
    }
    Ok(())
}

/// Aus Rückrufen des Fensterthreads heraus, der darf nicht warten.
pub fn act_later(h: &AppHandle, name: &str) {
    let (h, name) = (h.clone(), name.to_string());
    std::thread::spawn(move || {
        if let Err(e) = act(&h, &name, None) {
            log::warn!("{name}: {e}");
        }
    });
}
