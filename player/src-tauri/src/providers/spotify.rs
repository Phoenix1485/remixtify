//! Spotify über die offizielle Web API. Den Ton spielt das Web Playback SDK in der WebView,
//! durch die eigene Engine fließt nichts davon.
use super::feeds::agent;
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use rand::Rng;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use std::{
    io::{Read, Write},
    net::TcpListener,
    sync::Mutex,
    time::{Duration, Instant},
};

const SCOPES: &str = "streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state \
     user-read-currently-playing user-read-recently-played user-top-read user-library-read user-library-modify user-follow-read \
     playlist-read-private playlist-read-collaborative playlist-modify-private playlist-modify-public";
const SERVICE: &str = "dev.remixtify.player";

#[derive(Clone)]
pub struct Endpoints {
    pub accounts: String,
    pub api: String,
}

impl Default for Endpoints {
    fn default() -> Self {
        Self { accounts: "https://accounts.spotify.com".into(), api: "https://api.spotify.com/v1".into() }
    }
}

struct Access {
    token: String,
    expires: Instant,
}

pub struct Client {
    ends: Endpoints,
    access: Mutex<Option<Access>>,
    /// Nur eine Erneuerung zur Zeit. Spotify tauscht das Refresh-Token aus, eine zweite liefe ins Leere.
    renew: Mutex<()>,
    store: Box<dyn TokenStore>,
}

pub trait TokenStore: Send + Sync {
    fn load(&self) -> Option<Saved>;
    fn save(&self, s: Option<&Saved>) -> Result<(), String>;
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct Saved {
    pub client_id: String,
    pub refresh_token: String,
}

/// Anmeldeinformationsspeicher des Betriebssystems, unter Windows der Credential Manager.
pub struct Keyring;

impl TokenStore for Keyring {
    fn load(&self) -> Option<Saved> {
        let e = keyring::Entry::new(SERVICE, "spotify").ok()?;
        serde_json::from_str(&e.get_password().ok()?).ok()
    }
    fn save(&self, s: Option<&Saved>) -> Result<(), String> {
        let e = keyring::Entry::new(SERVICE, "spotify").map_err(|e| e.to_string())?;
        match s {
            Some(s) => e.set_password(&serde_json::to_string(s).unwrap_or_default()).map_err(|e| e.to_string()),
            None => match e.delete_credential() {
                Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
                Err(e) => Err(e.to_string()),
            },
        }
    }
}

pub struct Pkce {
    pub verifier: String,
    pub challenge: String,
    pub state: String,
}

impl Pkce {
    pub fn new() -> Self {
        let mut raw = [0u8; 64];
        rand::rng().fill(&mut raw[..]);
        let verifier = URL_SAFE_NO_PAD.encode(raw);
        let mut s = [0u8; 16];
        rand::rng().fill(&mut s[..]);
        Self { challenge: challenge(&verifier), verifier, state: URL_SAFE_NO_PAD.encode(s) }
    }
}

impl Default for Pkce {
    fn default() -> Self {
        Self::new()
    }
}

pub fn challenge(verifier: &str) -> String {
    URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()))
}

fn query(pairs: &[(&str, &str)]) -> String {
    url::form_urlencoded::Serializer::new(String::new()).extend_pairs(pairs).finish()
}

/// Wartet auf die Rückleitung im Browser. Der Port wird je Anmeldung vom System vergeben.
fn wait_for_code(listener: &TcpListener, state: &str, timeout: Duration) -> Result<String, String> {
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let until = Instant::now() + timeout;
    loop {
        if Instant::now() > until {
            return Err("Anmeldung abgelaufen. Bitte erneut verbinden.".into());
        }
        let Ok((mut s, _)) = listener.accept() else {
            std::thread::sleep(Duration::from_millis(120));
            continue;
        };
        let _ = s.set_nonblocking(false);
        let _ = s.set_read_timeout(Some(Duration::from_secs(3)));
        let mut buf = [0u8; 4096];
        let n = s.read(&mut buf).unwrap_or(0);
        let head = String::from_utf8_lossy(&buf[..n]).to_string();
        let path = head.split_whitespace().nth(1).unwrap_or("/");
        let Ok(u) = url::Url::parse(&format!("http://127.0.0.1{path}")) else { continue };
        if u.path() != "/callback" {
            let _ = s.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
            continue;
        }
        let get = |k: &str| u.query_pairs().find(|(a, _)| a == k).map(|(_, v)| v.to_string());
        let result = if get("state").as_deref() != Some(state) {
            Err("Antwort passt nicht zur Anfrage. Bitte erneut verbinden.".to_string())
        } else if let Some(c) = get("code") {
            Ok(c)
        } else {
            Err("Spotify hat die Freigabe abgelehnt.".to_string())
        };
        let text = if result.is_ok() { "Verbunden. Du kannst dieses Fenster schließen." } else { "Verbindung nicht möglich. Details stehen in Remixtify." };
        let body = format!("<!doctype html><html lang=\"de\"><meta charset=\"utf-8\"><title>Remixtify</title><body style=\"font:18px system-ui;background:#101326;color:#faf9ff;display:grid;place-items:center;height:100vh;margin:0\">{text}</body></html>");
        let _ = write!(s, "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len());
        return result;
    }
}

#[derive(Debug, PartialEq)]
pub enum ApiError {
    NotConnected,
    Expired,
    Status(u16, String),
    Network(String),
}

impl std::fmt::Display for ApiError {
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
        match self {
            Self::NotConnected => write!(f, "Spotify ist nicht verbunden"),
            Self::Expired => write!(f, "Die Verbindung zu Spotify ist abgelaufen. Bitte neu verbinden."),
            Self::Status(403, m) if m.contains("scope") => write!(f, "Dafür fehlt der Verbindung noch eine Freigabe."),
            Self::Status(403, m) if m.contains("registered") => write!(f, "Dieses Konto ist in deiner Spotify-App nicht freigegeben. Trage es dort unter User Management ein."),
            Self::Status(403, m) => write!(f, "Spotify erlaubt das nicht: {m}. Zum Abspielen ist Premium nötig."),
            Self::Status(404, _) => write!(f, "Kein aktives Spotify-Gerät. Öffne Spotify auf einem Gerät."),
            Self::Status(429, m) => write!(f, "Zu viele Anfragen an Spotify. {m}"),
            Self::Status(c, m) => write!(f, "Spotify antwortet mit {c}: {m}"),
            Self::Network(m) => write!(f, "Spotify nicht erreichbar: {m}"),
        }
    }
}

impl Client {
    pub fn new(ends: Endpoints, store: Box<dyn TokenStore>) -> Self {
        Self { ends, access: Mutex::new(None), renew: Mutex::new(()), store }
    }

    pub fn connected(&self) -> bool {
        self.store.load().is_some()
    }

    pub fn connect(&self, client_id: &str, open: impl FnOnce(&str)) -> Result<(), String> {
        let id = client_id.trim();
        if id.len() != 32 || !id.chars().all(|c| c.is_ascii_hexdigit()) {
            return Err("Die Client-ID besteht aus 32 Zeichen von 0 bis 9 und a bis f.".into());
        }
        let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
        let port = listener.local_addr().map_err(|e| e.to_string())?.port();
        let redirect = format!("http://127.0.0.1:{port}/callback");
        let pkce = Pkce::new();
        let q = query(&[
            ("client_id", id),
            ("response_type", "code"),
            ("redirect_uri", &redirect),
            ("code_challenge_method", "S256"),
            ("code_challenge", &pkce.challenge),
            ("state", &pkce.state),
            ("scope", SCOPES),
        ]);
        open(&format!("{}/authorize?{q}", self.ends.accounts));
        let code = wait_for_code(&listener, &pkce.state, Duration::from_secs(180))?;
        self.token(id, &[
            ("grant_type", "authorization_code"),
            ("code", &code),
            ("redirect_uri", &redirect),
            ("client_id", id),
            ("code_verifier", &pkce.verifier),
        ])
        .map(drop)
        .map_err(|e| e.to_string())
    }

    pub fn disconnect(&self) -> Result<(), String> {
        *self.access.lock().unwrap() = None;
        self.store.save(None)
    }

    fn token(&self, client_id: &str, form: &[(&str, &str)]) -> Result<String, ApiError> {
        let res = agent()
            .post(format!("{}/api/token", self.ends.accounts))
            .config()
            .http_status_as_error(false)
            .build()
            .content_type("application/x-www-form-urlencoded")
            .send(query(form))
            .map_err(|e| ApiError::Network(e.to_string()))?;
        let status = res.status().as_u16();
        let v: Value = res.into_body().read_json().map_err(|e| ApiError::Network(e.to_string()))?;
        if status == 400 && v["error"] == "invalid_grant" {
            let _ = self.store.save(None);
            return Err(ApiError::Expired);
        }
        let Some(token) = v["access_token"].as_str().filter(|_| status == 200) else {
            return Err(ApiError::Status(status, v["error_description"].as_str().unwrap_or("unbekannt").into()));
        };
        // Spotify kann das Refresh-Token austauschen, dann gilt nur noch das neue.
        if let Some(r) = v["refresh_token"].as_str() {
            self.store
                .save(Some(&Saved { client_id: client_id.into(), refresh_token: r.into() }))
                .map_err(ApiError::Network)?;
        }
        let secs = v["expires_in"].as_u64().unwrap_or(3600).saturating_sub(60);
        *self.access.lock().unwrap() = Some(Access { token: token.into(), expires: Instant::now() + Duration::from_secs(secs) });
        Ok(token.into())
    }

    fn valid(&self) -> Option<String> {
        self.access.lock().unwrap().as_ref().filter(|a| a.expires > Instant::now()).map(|a| a.token.clone())
    }

    fn bearer(&self) -> Result<String, ApiError> {
        if let Some(t) = self.valid() {
            return Ok(t);
        }
        let _one = self.renew.lock().unwrap();
        if let Some(t) = self.valid() {
            return Ok(t);
        }
        let s = self.store.load().ok_or(ApiError::NotConnected)?;
        self.token(&s.client_id, &[("grant_type", "refresh_token"), ("refresh_token", &s.refresh_token), ("client_id", &s.client_id)])
    }

    /// Ein abgelehnter Zugang wird einmal erneuert, erst danach gilt die Verbindung als abgelaufen.
    fn call(&self, method: &str, path: &str, body: Option<Value>) -> Result<Value, ApiError> {
        match self.send(method, path, &body) {
            Err(ApiError::Expired) if self.connected() => self.send(method, path, &body),
            r => r,
        }
    }

    fn send(&self, method: &str, path: &str, body: &Option<Value>) -> Result<Value, ApiError> {
        let url = format!("{}{path}", self.ends.api);
        let auth = format!("Bearer {}", self.bearer()?);
        let a = agent();
        let send = |b: ureq::RequestBuilder<ureq::typestate::WithBody>| {
            let b = b.header("Authorization", &auth).config().http_status_as_error(false).build();
            match body {
                Some(v) => b.send_json(v),
                None => b.send_empty(),
            }
        };
        let res = match method {
            "PUT" => send(a.put(&url)),
            "POST" => send(a.post(&url)),
            "DELETE" => a.delete(&url).header("Authorization", &auth).config().http_status_as_error(false).build().call(),
            _ => a.get(&url).header("Authorization", &auth).config().http_status_as_error(false).build().call(),
        }
        .map_err(|e| ApiError::Network(e.to_string()))?;
        let status = res.status().as_u16();
        let retry = res.headers().get("Retry-After").and_then(|v| v.to_str().ok()).map(String::from);
        if status == 401 {
            *self.access.lock().unwrap() = None;
            return Err(ApiError::Expired);
        }
        let text = res.into_body().read_to_string().unwrap_or_default();
        let v: Value = serde_json::from_str(&text).unwrap_or(Value::Null);
        match status {
            200..=299 => Ok(v),
            429 => Err(ApiError::Status(429, retry.map_or(String::new(), |r| format!("Wieder möglich in {r} s.")))),
            _ => Err(ApiError::Status(status, v["error"]["message"].as_str().unwrap_or("unbekannt").into())),
        }
    }

    /// Liest nur die Bereiche, die die Oberfläche braucht.
    pub fn get(&self, path: &str) -> Result<Value, ApiError> {
        if !readable(path) {
            return Err(ApiError::Status(400, "Unbekannte Anfrage".into()));
        }
        self.call("GET", path, None)
    }

    /// Zugang für das Web Playback SDK, das ihn beim Verbinden und nach Ablauf anfordert.
    pub fn access_token(&self) -> Result<String, ApiError> {
        self.bearer()
    }

    /// Holt ein Coverbild, nur von den Bildservern von Spotify.
    pub fn image(&self, link: &str) -> Result<Vec<u8>, ApiError> {
        let host = url::Url::parse(link).ok().filter(|u| u.scheme() == "https").and_then(|u| u.host_str().map(String::from)).unwrap_or_default();
        let own = [".scdn.co", ".spotifycdn.com"].iter().any(|d| host.ends_with(d));
        let test = crate::windows::testing() && link.starts_with(&self.ends.api);
        if !own && !test {
            return Err(ApiError::Status(400, "Unbekannte Bildadresse".into()));
        }
        agent().get(link).call().and_then(|r| r.into_body().read_to_vec()).map_err(|e| ApiError::Network(e.to_string()))
    }

    /// Einzige Befehle, die bei Spotify etwas ändern.
    pub fn control(&self, action: &str, arg: &Value) -> Result<Value, ApiError> {
        let n = |k: &str| arg[k].as_i64().unwrap_or(0);
        let text = |k: &str| arg[k].as_str().unwrap_or("");
        let on = |k: &str| arg[k].as_bool().unwrap_or(false);
        // Ohne Angabe gilt ein Befehl dem Gerät, das gerade spielt.
        let to = |path: &str, pairs: &[(&str, &str)]| {
            let mut all = pairs.to_vec();
            if !text("device").is_empty() {
                all.push(("device_id", text("device")));
            }
            if all.is_empty() { path.to_string() } else { format!("{path}?{}", query(&all)) }
        };
        match action {
            "play" => {
                let mut body = serde_json::Map::new();
                if let Some(c) = arg["context"].as_str() {
                    body.insert("context_uri".into(), json!(c));
                    if let Some(u) = arg["uri"].as_str() {
                        body.insert("offset".into(), json!({ "uri": u }));
                    }
                } else if arg["uris"].is_array() {
                    body.insert("uris".into(), arg["uris"].clone());
                }
                self.call("PUT", &to("/me/player/play", &[]), (!body.is_empty()).then_some(Value::Object(body)))
            }
            "pause" => self.call("PUT", "/me/player/pause", None),
            "next" => self.call("POST", "/me/player/next", None),
            "previous" => self.call("POST", "/me/player/previous", None),
            "volume" => self.call("PUT", &format!("/me/player/volume?volume_percent={}", n("percent").clamp(0, 100)), None),
            "shuffle" => self.call("PUT", &to("/me/player/shuffle", &[("state", if on("on") { "true" } else { "false" })]), None),
            "repeat" => {
                let mode = match text("mode") {
                    "all" => "context",
                    "one" => "track",
                    _ => "off",
                };
                self.call("PUT", &to("/me/player/repeat", &[("state", mode)]), None)
            }
            "queue" => self.call("POST", &to("/me/player/queue", &[("uri", text("uri"))]), None),
            "like" => {
                let path = format!("/me/library?{}", query(&[("uris", text("uri"))]));
                self.call(if on("on") { "PUT" } else { "DELETE" }, &path, None)
            }
            "add" => {
                let id = text("playlist");
                if id.is_empty() || !id.chars().all(|c| c.is_ascii_alphanumeric()) {
                    return Err(ApiError::Status(400, "Unbekannte Playlist".into()));
                }
                self.call("POST", &format!("/playlists/{id}/items"), Some(json!({ "uris": arg["uris"] })))
            }
            "create" => {
                let body = json!({ "name": text("name"), "description": text("description"), "public": false });
                self.call("POST", "/me/playlists", Some(body))
            }
            "transfer" => self.call("PUT", "/me/player", Some(json!({ "device_ids": [text("device")], "play": on("play") }))),
            _ => Err(ApiError::Status(400, "Unbekannter Befehl".into())),
        }
    }
}

fn readable(path: &str) -> bool {
    const ROOTS: [&str; 5] = ["/me", "/playlists/", "/albums/", "/artists/", "/search?"];
    let clean = path.split('?').next().unwrap_or("");
    ROOTS.iter().any(|r| path.starts_with(r)) && clean.chars().all(|c| c.is_ascii_alphanumeric() || "/-_".contains(c)) && !clean.contains("//")
}

/// Hält die Anmeldung nur im Arbeitsspeicher. Testläufe berühren so nie das echte Konto.
pub struct Volatile(pub Mutex<Option<Saved>>);

impl TokenStore for Volatile {
    fn load(&self) -> Option<Saved> {
        self.0.lock().unwrap().clone()
    }
    fn save(&self, s: Option<&Saved>) -> Result<(), String> {
        *self.0.lock().unwrap() = s.cloned();
        Ok(())
    }
}

/// Im Test zeigt `REMIXTIFY_SPOTIFY` auf einen Gegenserver.
pub fn client(testing: bool) -> Client {
    if !testing {
        return Client::new(Endpoints::default(), Box::new(Keyring));
    }
    let ends = std::env::var("REMIXTIFY_SPOTIFY").map_or_else(|_| Endpoints::default(), |b| Endpoints { accounts: b.clone(), api: b });
    Client::new(ends, Box::new(Volatile(Mutex::new(None))))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Arc;

    #[derive(Default, Clone)]
    struct Memory(Arc<Mutex<Option<Saved>>>);
    impl TokenStore for Memory {
        fn load(&self) -> Option<Saved> {
            self.0.lock().unwrap().clone()
        }
        fn save(&self, s: Option<&Saved>) -> Result<(), String> {
            *self.0.lock().unwrap() = s.cloned();
            Ok(())
        }
    }

    /// Kleiner Gegenserver, der die Anfragen protokolliert und feste Antworten gibt.
    fn server(replies: Vec<(u16, &'static str)>) -> (String, Arc<Mutex<Vec<String>>>) {
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = format!("http://{}", l.local_addr().unwrap());
        let log = Arc::new(Mutex::new(vec![]));
        let out = log.clone();
        std::thread::spawn(move || {
            for (code, body) in replies {
                let (mut s, _) = l.accept().unwrap();
                s.set_read_timeout(Some(Duration::from_millis(300))).unwrap();
                let mut req = vec![];
                let mut buf = [0u8; 4096];
                while let Ok(n) = s.read(&mut buf) {
                    req.extend(&buf[..n]);
                    let t = String::from_utf8_lossy(&req).to_string();
                    let done = t.split_once("\r\n\r\n").is_some_and(|(h, b)| {
                        let len = h.lines().find_map(|l| l.to_lowercase().strip_prefix("content-length: ").and_then(|v| v.parse::<usize>().ok()));
                        b.len() >= len.unwrap_or(0)
                    });
                    if n == 0 || done {
                        break;
                    }
                }
                log.lock().unwrap().push(String::from_utf8_lossy(&req).to_string());
                write!(s, "HTTP/1.1 {code} X\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len()).unwrap();
            }
        });
        (addr, out)
    }

    fn client(addr: &str, saved: Option<Saved>) -> (Client, Memory) {
        let m = Memory(Arc::new(Mutex::new(saved)));
        (Client::new(Endpoints { accounts: addr.into(), api: addr.into() }, Box::new(m.clone())), m)
    }

    fn saved() -> Option<Saved> {
        Some(Saved { client_id: "a".repeat(32), refresh_token: "alt".into() })
    }

    #[test]
    fn challenge_matches_rfc7636() {
        assert_eq!(challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"), "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
        let p = Pkce::new();
        assert!((43..=128).contains(&p.verifier.len()) && p.verifier != Pkce::new().verifier);
    }

    #[test]
    fn full_login_stores_only_the_refresh_token() {
        let (addr, log) = server(vec![(200, r#"{"access_token":"AT","refresh_token":"RT","expires_in":3600}"#)]);
        let (c, m) = client(&addr, None);
        c.connect(&"b".repeat(32), |u| {
            let u = url::Url::parse(u).unwrap();
            let get = |k: &str| u.query_pairs().find(|(a, _)| a == k).unwrap().1.to_string();
            assert_eq!(get("code_challenge_method"), "S256");
            let target = format!("{}?code=C0DE&state={}", get("redirect_uri"), get("state"));
            std::thread::spawn(move || agent().get(target).call().unwrap());
        })
        .unwrap();
        assert_eq!(m.load().unwrap().refresh_token, "RT");
        let req = log.lock().unwrap()[0].clone();
        assert!(req.contains("code=C0DE") && req.contains("code_verifier=") && !req.contains("client_secret"));
    }

    #[test]
    fn forged_state_is_rejected() {
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let target = format!("http://{}/callback?code=x&state=falsch", l.local_addr().unwrap());
        std::thread::spawn(move || agent().get(target).call());
        assert!(wait_for_code(&l, "richtig", Duration::from_secs(3)).is_err());
    }

    #[test]
    fn refresh_rotates_token_and_calls_api() {
        let (addr, log) = server(vec![(200, r#"{"access_token":"AT","refresh_token":"neu","expires_in":3600}"#), (204, "")]);
        let (c, m) = client(&addr, saved());
        c.control("pause", &Value::Null).unwrap();
        assert_eq!(m.load().unwrap().refresh_token, "neu");
        let l = log.lock().unwrap();
        assert!(l[1].starts_with("PUT /me/player/pause") && l[1].to_lowercase().contains("authorization: bearer at"));
    }

    #[test]
    fn revoked_grant_disconnects() {
        let (addr, _) = server(vec![(400, r#"{"error":"invalid_grant"}"#)]);
        let (c, m) = client(&addr, saved());
        assert_eq!(c.get("/me").unwrap_err(), ApiError::Expired);
        assert!(m.load().is_none());
        assert_eq!(c.get("/me").unwrap_err(), ApiError::NotConnected);
    }

    #[test]
    fn rejected_token_is_renewed_once() {
        let token = r#"{"access_token":"AT","expires_in":3600}"#;
        let (addr, log) = server(vec![(200, token), (401, "{}"), (200, token), (200, r#"{"id":"ich"}"#)]);
        let (c, _) = client(&addr, saved());
        assert_eq!(c.get("/me").unwrap()["id"], "ich");
        assert_eq!(log.lock().unwrap().len(), 4);
    }

    #[test]
    fn parallel_requests_share_one_renewal() {
        let (addr, log) = server(vec![(200, r#"{"access_token":"AT","refresh_token":"neu","expires_in":3600}"#)]);
        let (c, _) = client(&addr, saved());
        std::thread::scope(|s| {
            for _ in 0..6 {
                s.spawn(|| assert_eq!(c.access_token().unwrap(), "AT"));
            }
        });
        assert_eq!(log.lock().unwrap().len(), 1);
    }

    #[test]
    fn playback_targets_device_context_and_track() {
        let (addr, log) = server(vec![(200, r#"{"access_token":"AT","expires_in":3600}"#), (204, ""), (200, "")]);
        let (c, _) = client(&addr, saved());
        c.control("play", &json!({ "device": "D1", "context": "spotify:album:x", "uri": "spotify:track:y" })).unwrap();
        c.control("like", &json!({ "uri": "spotify:track:y", "on": false })).unwrap();
        let l = log.lock().unwrap();
        assert!(l[1].starts_with("PUT /me/player/play?device_id=D1 "));
        let body: Value = serde_json::from_str(l[1].split_once("\r\n\r\n").unwrap().1).unwrap();
        assert_eq!(body, json!({ "context_uri": "spotify:album:x", "offset": { "uri": "spotify:track:y" } }));
        assert!(l[2].starts_with("DELETE /me/library?uris=spotify%3Atrack%3Ay "));
    }

    #[test]
    fn only_known_areas_are_readable() {
        for ok in ["/me", "/me/playlists?limit=50", "/playlists/37i9/items?offset=50", "/search?q=a%2Fb"] {
            assert!(readable(ok), "{ok}");
        }
        for bad in ["/users/x", "me", "/playlists/../me", "//example.org", "/me@example.org/", "/albums/a b"] {
            assert!(!readable(bad), "{bad}");
        }
    }

    #[test]
    fn bad_client_id_never_opens_the_browser() {
        let (c, _) = client("http://127.0.0.1:9", None);
        assert!(c.connect("kurz", |_| panic!("darf nicht öffnen")).is_err());
    }
}
