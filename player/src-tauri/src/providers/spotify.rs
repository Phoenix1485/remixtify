//! Spotify über die offizielle Web API. Remixtify steuert nur ein vorhandenes Spotify-Gerät fern,
//! es fließt kein Spotify-Ton durch die eigene Engine.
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

const SCOPES: &str =
    "user-read-playback-state user-modify-playback-state user-read-currently-playing playlist-read-private playlist-read-collaborative";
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
            Self::Status(403, m) => write!(f, "Spotify erlaubt das nicht: {m}. Für die Steuerung ist Premium nötig."),
            Self::Status(404, _) => write!(f, "Kein aktives Spotify-Gerät. Öffne Spotify auf einem Gerät."),
            Self::Status(429, m) => write!(f, "Zu viele Anfragen an Spotify. {m}"),
            Self::Status(c, m) => write!(f, "Spotify antwortet mit {c}: {m}"),
            Self::Network(m) => write!(f, "Spotify nicht erreichbar: {m}"),
        }
    }
}

impl Client {
    pub fn new(ends: Endpoints, store: Box<dyn TokenStore>) -> Self {
        Self { ends, access: Mutex::new(None), store }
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

    fn bearer(&self) -> Result<String, ApiError> {
        if let Some(a) = &*self.access.lock().unwrap()
            && a.expires > Instant::now()
        {
            return Ok(a.token.clone());
        }
        let s = self.store.load().ok_or(ApiError::NotConnected)?;
        self.token(&s.client_id, &[("grant_type", "refresh_token"), ("refresh_token", &s.refresh_token), ("client_id", &s.client_id)])
    }

    fn call(&self, method: &str, path: &str, body: Option<Value>) -> Result<Value, ApiError> {
        let url = format!("{}{path}", self.ends.api);
        let auth = format!("Bearer {}", self.bearer()?);
        let a = agent();
        let send = |b: ureq::RequestBuilder<ureq::typestate::WithBody>| {
            let b = b.header("Authorization", &auth).config().http_status_as_error(false).build();
            match &body {
                Some(v) => b.send_json(v),
                None => b.send_empty(),
            }
        };
        let res = match method {
            "PUT" => send(a.put(&url)),
            "POST" => send(a.post(&url)),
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

    pub fn state(&self) -> Result<Value, ApiError> {
        self.call("GET", "/me/player", None)
    }

    pub fn devices(&self) -> Result<Value, ApiError> {
        self.call("GET", "/me/player/devices", None)
    }

    pub fn playlists(&self) -> Result<Value, ApiError> {
        self.call("GET", "/me/playlists?limit=50", None)
    }

    pub fn search(&self, q: &str) -> Result<Value, ApiError> {
        self.call("GET", &format!("/search?{}", query(&[("q", q), ("type", "track,album,playlist"), ("limit", "10")])), None)
    }

    /// Einzige Steuerbefehle, die an Spotify gehen.
    pub fn control(&self, action: &str, arg: &Value) -> Result<Value, ApiError> {
        let n = |k: &str| arg[k].as_i64().unwrap_or(0);
        match action {
            "play" => {
                let mut body = serde_json::Map::new();
                if let Some(c) = arg["context"].as_str() {
                    body.insert("context_uri".into(), json!(c));
                }
                if let Some(u) = arg["uri"].as_str() {
                    body.insert("uris".into(), json!([u]));
                }
                self.call("PUT", "/me/player/play", (!body.is_empty()).then_some(Value::Object(body)))
            }
            "pause" => self.call("PUT", "/me/player/pause", None),
            "next" => self.call("POST", "/me/player/next", None),
            "previous" => self.call("POST", "/me/player/previous", None),
            "seek" => self.call("PUT", &format!("/me/player/seek?position_ms={}", n("ms").max(0)), None),
            "volume" => self.call("PUT", &format!("/me/player/volume?volume_percent={}", n("percent").clamp(0, 100)), None),
            "transfer" => self.call("PUT", "/me/player", Some(json!({ "device_ids": [arg["device"].as_str().unwrap_or("")], "play": true }))),
            _ => Err(ApiError::Status(400, "Unbekannter Befehl".into())),
        }
    }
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
        assert_eq!(c.state().unwrap_err(), ApiError::Expired);
        assert!(m.load().is_none());
        assert_eq!(c.state().unwrap_err(), ApiError::NotConnected);
    }

    #[test]
    fn bad_client_id_never_opens_the_browser() {
        let (c, _) = client("http://127.0.0.1:9", None);
        assert!(c.connect("kurz", |_| panic!("darf nicht öffnen")).is_err());
    }
}
