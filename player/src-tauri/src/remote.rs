//! Fernbedienung für das Handy: eine kleine Seite im eigenen WLAN. Aus, bis der Nutzer sie einschaltet.
//! Jede Anfrage braucht den Schlüssel aus dem QR-Code, die Seite selbst enthält keine Daten.
use crate::{App, control, model::*, session::Context, windows};
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use rand::Rng;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{
    io::Read,
    net::UdpSocket,
    sync::{Arc, Mutex},
};
use tauri::{AppHandle, Manager};
use tiny_http::{Header, Method, Request, Response, Server};

const PAGE: &str = include_str!("../assets/remote.html");
const PORT: u16 = 8765;
const WORKERS: usize = 3;
const CSP: &str = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src 'self' https://*.scdn.co https://*.spotifycdn.com data:";

#[derive(Serialize, Deserialize, Default, Clone)]
struct Saved {
    on: bool,
    key: String,
}

#[derive(Default)]
pub struct Remote(Mutex<Option<Arc<Server>>>);

#[derive(Serialize, Default)]
pub struct Status {
    pub on: bool,
    pub url: Option<String>,
    /// QR-Code als SVG.
    pub qr: Option<String>,
}

fn saved(app: &App) -> Saved {
    app.db.get("remote").ok().flatten().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default()
}

fn new_key() -> String {
    let mut raw = [0u8; 16];
    rand::rng().fill(&mut raw[..]);
    URL_SAFE_NO_PAD.encode(raw)
}

/// Eigene Adresse im Netz. Der Aufruf legt nur den Weg fest, es geht kein Paket hinaus.
fn address() -> Option<String> {
    let s = UdpSocket::bind("0.0.0.0:0").ok()?;
    s.connect("10.255.255.255:1").ok()?;
    let ip = s.local_addr().ok()?.ip();
    (!ip.is_unspecified() && !ip.is_loopback()).then(|| ip.to_string())
}

fn qr(url: &str) -> Option<String> {
    let code = qrcode::QrCode::new(url).ok()?;
    Some(code.render::<qrcode::render::svg::Color>().min_dimensions(200, 200).dark_color(qrcode::render::svg::Color("#101326")).light_color(qrcode::render::svg::Color("#ffffff")).build())
}

pub fn status(h: &AppHandle) -> Status {
    let app = h.state::<App>();
    let Some(s) = app.remote.0.lock().unwrap().clone() else { return Status::default() };
    let port = s.server_addr().to_ip().map_or(PORT, |a| a.port());
    let host = if windows::testing() { "127.0.0.1".to_string() } else { address().unwrap_or_else(|| "127.0.0.1".into()) };
    let url = format!("http://{host}:{port}/#{}", saved(&app).key);
    Status { on: true, qr: qr(&url), url: Some(url) }
}

/// `renew` macht den alten QR-Code ungültig.
pub fn set(h: &AppHandle, on: bool, renew: bool) -> Result<Status, String> {
    let app = h.state::<App>();
    let mut s = saved(&app);
    if renew || s.key.is_empty() {
        s.key = new_key();
    }
    s.on = on;
    app.db.put("remote", &serde_json::to_string(&s).unwrap_or_default())?;
    let mut slot = app.remote.0.lock().unwrap();
    if !on {
        if let Some(server) = slot.take() {
            (0..WORKERS).for_each(|_| server.unblock());
        }
    } else if slot.is_none() {
        // Tests bleiben auf dem Rechner, sonst fragt die Windows-Firewall nach.
        let first = if windows::testing() { "127.0.0.1:0".to_string() } else { format!("0.0.0.0:{PORT}") };
        let server = Server::http(&first).or_else(|_| Server::http("0.0.0.0:0")).map_err(|e| format!("Die Fernbedienung ließ sich nicht starten: {e}"))?;
        let server = Arc::new(server);
        for _ in 0..WORKERS {
            let (server, h) = (server.clone(), h.clone());
            std::thread::spawn(move || {
                while let Ok(r) = server.recv() {
                    handle(&h, r);
                }
            });
        }
        *slot = Some(server);
    }
    drop(slot);
    Ok(status(h))
}

pub fn resume(h: &AppHandle) {
    if saved(&h.state::<App>()).on
        && let Err(e) = set(h, true, false)
    {
        log::warn!("{e}");
    }
}

fn head(name: &str, value: &str) -> Header {
    Header::from_bytes(name, value).unwrap_or_else(|()| Header::from_bytes("X-Empty", "1").unwrap())
}

/// Vergleicht ohne vorzeitigen Abbruch, damit die Antwortzeit nichts über den Schlüssel verrät.
fn same(a: &str, b: &str) -> bool {
    a.len() == b.len() && !a.is_empty() && a.bytes().zip(b.bytes()).fold(0, |n, (x, y)| n | (x ^ y)) == 0
}

fn send(r: Request, code: u16, kind: &str, body: Vec<u8>, cache: &str) {
    let mut res = Response::from_data(body).with_status_code(code);
    for (k, v) in [("Content-Type", kind), ("Cache-Control", cache), ("X-Content-Type-Options", "nosniff"), ("Referrer-Policy", "no-referrer"), ("Content-Security-Policy", CSP)] {
        res.add_header(head(k, v));
    }
    let _ = r.respond(res);
}

fn json_reply(r: Request, v: Result<Value, String>) {
    let (code, v) = match v {
        Ok(v) => (200, v),
        Err(e) => (400, json!({ "error": e })),
    };
    send(r, code, "application/json; charset=utf-8", v.to_string().into_bytes(), "no-store");
}

#[derive(Deserialize)]
struct Order {
    name: String,
    value: Option<f64>,
    q: Option<String>,
}

fn handle(h: &AppHandle, mut r: Request) {
    let app = h.state::<App>();
    let Ok(url) = url::Url::parse(&format!("http://x{}", r.url())) else { return send(r, 400, "text/plain", vec![], "no-store") };
    let get = |k: &str| url.query_pairs().find(|x| x.0 == k).map(|x| x.1.to_string()).unwrap_or_default();
    if url.path() == "/" && *r.method() == Method::Get {
        return send(r, 200, "text/html; charset=utf-8", PAGE.as_bytes().to_vec(), "no-store");
    }
    let given = r.headers().iter().find(|x| x.field.equiv("X-Key")).map(|x| x.value.to_string()).unwrap_or_else(|| get("k"));
    if !same(&given, &saved(&app).key) {
        return send(r, 401, "application/json", b"{}".to_vec(), "no-store");
    }
    match (r.method().clone(), url.path()) {
        (Method::Get, "/state") => json_reply(r, state(&app)),
        (Method::Get, "/search") => json_reply(r, search(&app, &get("q")).map(|l| json!(l.iter().map(|t| json!({ "id": t.id, "title": t.title, "artist": t.artist, "cover": t.cover })).collect::<Vec<_>>()))),
        (Method::Get, path) if path.starts_with("/cover/") => match app.covers.get(&path[7..], get("s").parse().ok()) {
            Some((data, mime)) => send(r, 200, mime, data, "private, max-age=86400"),
            None => send(r, 404, "text/plain", vec![], "no-store"),
        },
        (Method::Post, "/do") => {
            let mut body = String::new();
            let ok = r.as_reader().take(4096).read_to_string(&mut body).is_ok();
            let reply = serde_json::from_str::<Order>(&body).map_err(|_| "Unbekannter Befehl".to_string()).and_then(|o| if ok { run(h, &app, o) } else { Err("Unbekannter Befehl".into()) });
            json_reply(r, reply.map(|()| json!({})));
        }
        _ => send(r, 404, "text/plain", vec![], "no-store"),
    }
}

fn run(h: &AppHandle, app: &App, o: Order) -> Result<(), String> {
    // Beenden und Fenster öffnen gehören an den Rechner.
    if ["quit", "show", "mini"].contains(&o.name.as_str()) {
        return Err("Unbekannter Befehl".into());
    }
    if o.name != "play-track" {
        return control::act(h, &o.name, o.value);
    }
    let q = o.q.unwrap_or_default();
    let list = search(app, &q)?;
    let id = o.value.unwrap_or(0.0) as i64;
    let at = list.iter().position(|t| t.id == id).ok_or("Titel nicht gefunden")?;
    let ids: Vec<i64> = list.iter().map(|t| t.id).collect();
    app.player.play_context(Context { kind: "search".into(), id: q.clone(), title: q }, &ids, Some(at), None);
    Ok(())
}

fn search(app: &App, q: &str) -> Result<Vec<Track>, String> {
    let words: Vec<String> = q.to_lowercase().split_whitespace().map(String::from).collect();
    if words.is_empty() {
        return Ok(vec![]);
    }
    let hit = |t: &Track| {
        let text = format!("{} {} {}", t.title, t.artist, t.album).to_lowercase();
        words.iter().all(|w| text.contains(w))
    };
    Ok(app.db.library()?.tracks.into_iter().filter(|t| t.kind == "music" && !t.missing && hit(t)).take(40).collect())
}

fn state(app: &App) -> Result<Value, String> {
    let p = app.player.playback();
    let common = json!({ "volume": p.volume, "muted": p.muted, "lang": control::settings(app)["language"] });
    let mut v = if let Some(f) = app.foreign.lock().unwrap().clone() {
        let gone = if f.playing { (now_ms() - f.at) as f64 } else { 0.0 };
        json!({
            "title": f.title, "artist": f.artist, "album": f.album, "cover": f.cover, "playing": f.playing, "liked": f.liked, "shuffle": f.shuffle, "repeat": f.repeat,
            "positionMs": (f.position_ms + gone).min(f.duration_ms), "durationMs": f.duration_ms, "next": f.next,
        })
    } else {
        let t = p.track_id.map(|i| app.db.track(i)).transpose()?.flatten();
        let mut next = vec![];
        for e in app.player.coming(12) {
            if let Some(t) = app.db.track(e.track_id)? {
                next.push(json!({ "id": e.id, "title": t.title, "artist": t.artist, "cover": t.cover }));
            }
        }
        json!({
            "title": t.as_ref().map(|t| &t.title), "artist": t.as_ref().map(|t| &t.artist), "album": t.as_ref().map(|t| &t.album), "cover": t.as_ref().and_then(|t| t.cover.as_ref()),
            "playing": p.playing, "liked": t.as_ref().is_some_and(|t| t.liked_at.is_some()), "shuffle": p.shuffle, "repeat": p.repeat,
            "positionMs": p.position_ms, "durationMs": p.duration_ms, "next": next,
        })
    };
    v.as_object_mut().unwrap().extend(common.as_object().unwrap().clone());
    Ok(v)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keys_are_long_and_compared_fully() {
        let k = new_key();
        assert!(k.len() >= 22 && k != new_key());
        assert!(same(&k, &k) && !same(&k, &k[1..]) && !same("", ""));
    }

    #[test]
    fn code_contains_an_image() {
        assert!(qr("http://192.168.0.10:8765/#abc").unwrap().contains("<svg"));
    }
}
