//! Meldet gehörte Titel an ListenBrainz. Aus, bis der Nutzer einen Zugang einträgt.
use crate::{db::Db, model::Track, providers::feeds::agent};
use serde::Serialize;
use serde_json::{Value, json};
use std::{
    sync::{
        Arc, Mutex, MutexGuard,
        mpsc::{Receiver, RecvTimeoutError, Sender, channel},
    },
    time::Duration,
};

const QUEUE: &str = "listenbrainz_queue";
const USER: &str = "listenbrainz_user";
/// Ohne Netz sammeln sich höchstens so viele Meldungen an.
const LIMIT: usize = 2000;
const BATCH: usize = 100;

pub trait Secret: Send + Sync {
    fn load(&self) -> Option<String>;
    fn save(&self, token: Option<&str>) -> Result<(), String>;
}

/// Anmeldeinformationsspeicher des Betriebssystems.
pub struct Keyring;
impl Secret for Keyring {
    fn load(&self) -> Option<String> {
        keyring::Entry::new("dev.remixtify.player", "listenbrainz").ok()?.get_password().ok()
    }
    fn save(&self, token: Option<&str>) -> Result<(), String> {
        let e = keyring::Entry::new("dev.remixtify.player", "listenbrainz").map_err(|e| e.to_string())?;
        match token {
            Some(t) => e.set_password(t).map_err(|e| e.to_string()),
            None => match e.delete_credential() {
                Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
                Err(e) => Err(e.to_string()),
            },
        }
    }
}

#[derive(Default)]
pub struct Volatile(Mutex<Option<String>>);
impl Secret for Volatile {
    fn load(&self) -> Option<String> {
        self.0.lock().unwrap().clone()
    }
    fn save(&self, token: Option<&str>) -> Result<(), String> {
        *self.0.lock().unwrap() = token.map(String::from);
        Ok(())
    }
}

#[derive(Clone, Debug, Default, Serialize, PartialEq)]
pub struct Status {
    pub user: Option<String>,
    pub pending: usize,
    pub error: Option<String>,
}

enum Msg {
    Playing(Box<Track>),
    Listen(Box<Track>, i64),
    Retry,
}

struct Inner {
    db: Arc<Db>,
    base: String,
    secret: Box<dyn Secret>,
    error: Mutex<Option<String>>,
    /// Schützt die gespeicherte Warteschlange zwischen Lesen und Schreiben.
    queue: Mutex<()>,
    report: Box<dyn Fn(Status) + Send + Sync>,
}

#[derive(Clone)]
pub struct Scrobbler {
    inner: Arc<Inner>,
    tx: Sender<Msg>,
}

/// Regel von ListenBrainz: die halbe Länge oder vier Minuten, je nachdem, was zuerst erreicht ist.
pub fn counts(ms: i64, duration_ms: i64) -> bool {
    duration_ms > 0 && ms >= (duration_ms / 2).min(240_000)
}

fn listen(t: &Track, at: Option<i64>) -> Value {
    let mut meta = json!({
        "artist_name": t.artist, "track_name": t.title,
        "additional_info": { "media_player": "Remixtify", "submission_client": "Remixtify", "duration_ms": t.duration_ms },
    });
    if !t.album.is_empty() {
        meta["release_name"] = json!(t.album);
    }
    match at {
        Some(at) => json!({ "listened_at": at / 1000, "track_metadata": meta }),
        None => json!({ "track_metadata": meta }),
    }
}

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|p| p.into_inner())
}

enum Sent {
    Ok,
    Rejected,
    Unauthorized,
    Later(String),
}

impl Inner {
    fn pending(&self) -> Vec<Value> {
        self.db.get(QUEUE).ok().flatten().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default()
    }

    fn store(&self, list: &[Value]) {
        let _ = self.db.put(QUEUE, &serde_json::to_string(list).unwrap_or_default());
    }

    fn status(&self) -> Status {
        let user = self.secret.load().and(self.db.get(USER).ok().flatten()).filter(|u| !u.is_empty());
        Status { pending: if user.is_some() { self.pending().len() } else { 0 }, user, error: lock(&self.error).clone() }
    }

    fn post(&self, token: &str, kind: &str, payload: &[Value]) -> Sent {
        let r = agent()
            .post(format!("{}/1/submit-listens", self.base))
            .header("Authorization", format!("Token {token}"))
            .config()
            .http_status_as_error(false)
            .build()
            .send_json(json!({ "listen_type": kind, "payload": payload }));
        match r.map(|r| r.status().as_u16()) {
            Ok(200..=299) => Sent::Ok,
            Ok(400) => Sent::Rejected,
            Ok(401) => Sent::Unauthorized,
            Ok(code) => Sent::Later(format!("ListenBrainz antwortet mit {code}")),
            Err(_) => Sent::Later("ListenBrainz ist nicht erreichbar".into()),
        }
    }

    fn flush(&self) {
        let Some(token) = self.secret.load() else { return };
        loop {
            let batch: Vec<Value> = self.pending().into_iter().take(BATCH).collect();
            if batch.is_empty() {
                *lock(&self.error) = None;
                break;
            }
            let kind = if batch.len() == 1 { "single" } else { "import" };
            match self.post(&token, kind, &batch) {
                // Eine abgelehnte Meldung wird nie angenommen, sie blockiert sonst alle folgenden.
                Sent::Ok | Sent::Rejected => {
                    let _one = lock(&self.queue);
                    let rest: Vec<Value> = self.pending().into_iter().skip(batch.len()).collect();
                    self.store(&rest);
                }
                Sent::Unauthorized => {
                    *lock(&self.error) = Some("ListenBrainz lehnt den Zugang ab. Trage ihn neu ein.".into());
                    break;
                }
                Sent::Later(e) => {
                    *lock(&self.error) = Some(format!("{e}. Die Titel werden nachgereicht."));
                    break;
                }
            }
        }
        (self.report)(self.status());
    }
}

impl Scrobbler {
    pub fn new(db: Arc<Db>, base: String, secret: Box<dyn Secret>, report: impl Fn(Status) + Send + Sync + 'static) -> Self {
        let (tx, rx) = channel();
        let inner = Arc::new(Inner { db, base, secret, error: Mutex::default(), queue: Mutex::default(), report: Box::new(report) });
        let me = inner.clone();
        std::thread::spawn(move || run(&me, rx));
        let _ = tx.send(Msg::Retry);
        Self { inner, tx }
    }

    pub fn status(&self) -> Status {
        self.inner.status()
    }

    pub fn connect(&self, token: &str) -> Result<Status, String> {
        let token = token.trim();
        if token.is_empty() || token.len() > 100 || !token.chars().all(|c| c.is_ascii_alphanumeric() || c == '-') {
            return Err("Das sieht nicht nach einem Zugang von ListenBrainz aus.".into());
        }
        let v: Value = agent()
            .get(format!("{}/1/validate-token", self.inner.base))
            .header("Authorization", format!("Token {token}"))
            .call()
            .map_err(|_| "ListenBrainz ist nicht erreichbar")?
            .into_body()
            .read_json()
            .map_err(|_| "ListenBrainz antwortet nicht wie erwartet")?;
        let user = v["user_name"].as_str().filter(|_| v["valid"] == true).ok_or("ListenBrainz kennt diesen Zugang nicht.")?;
        self.inner.secret.save(Some(token))?;
        self.inner.db.put(USER, user)?;
        *lock(&self.inner.error) = None;
        let _ = self.tx.send(Msg::Retry);
        Ok(self.status())
    }

    /// Noch nicht gemeldete Titel verfallen, sie gehörten zum getrennten Konto.
    pub fn disconnect(&self) -> Result<Status, String> {
        self.inner.secret.save(None)?;
        self.inner.db.put(USER, "")?;
        let _one = lock(&self.inner.queue);
        self.inner.store(&[]);
        *lock(&self.inner.error) = None;
        Ok(self.status())
    }

    pub fn playing(&self, t: Track) {
        let _ = self.tx.send(Msg::Playing(Box::new(t)));
    }

    pub fn heard(&self, t: Track, started_at: i64, ms: i64) {
        if counts(ms, t.duration_ms) {
            let _ = self.tx.send(Msg::Listen(Box::new(t), started_at));
        }
    }
}

fn run(me: &Inner, rx: Receiver<Msg>) {
    loop {
        match rx.recv_timeout(Duration::from_secs(600)) {
            Ok(Msg::Playing(t)) => {
                if let Some(token) = me.secret.load() {
                    let _ = me.post(&token, "playing_now", &[listen(&t, None)]);
                }
            }
            Ok(Msg::Listen(t, at)) => {
                if me.secret.load().is_none() {
                    continue;
                }
                {
                    let _one = lock(&me.queue);
                    let mut all = me.pending();
                    all.push(listen(&t, Some(at)));
                    let extra = all.len().saturating_sub(LIMIT);
                    me.store(&all[extra..]);
                }
                me.flush();
            }
            Ok(Msg::Retry) => me.flush(),
            Err(RecvTimeoutError::Timeout) if !me.pending().is_empty() => me.flush(),
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Instant;

    type Log = Arc<Mutex<Vec<(String, String)>>>;

    /// Gegenserver mit festen Antworten, der die Anfragen mitschreibt.
    fn server(codes: Vec<u16>) -> (String, Log) {
        let s = tiny_http::Server::http("127.0.0.1:0").unwrap();
        let base = format!("http://{}", s.server_addr());
        let log = Arc::new(Mutex::new(vec![]));
        let out = log.clone();
        std::thread::spawn(move || {
            let mut codes = codes.into_iter();
            for mut r in s.incoming_requests() {
                let mut body = String::new();
                let _ = r.as_reader().read_to_string(&mut body);
                let path = r.url().to_string();
                out.lock().unwrap().push((path.clone(), body));
                let answer = if path.ends_with("validate-token") { (200, r#"{"valid":true,"user_name":"mira"}"#) } else { (codes.next().unwrap_or(200), "{}") };
                let _ = r.respond(tiny_http::Response::from_string(answer.1).with_status_code(answer.0));
            }
        });
        (base, log)
    }

    fn until(f: impl Fn() -> bool) {
        let t = Instant::now();
        while !f() {
            assert!(t.elapsed() < Duration::from_secs(5), "Zeitüberschreitung");
            std::thread::sleep(Duration::from_millis(10));
        }
    }

    fn song(title: &str) -> Track {
        Track { title: title.into(), artist: "Mira".into(), album: "Nacht".into(), duration_ms: 200_000, ..Default::default() }
    }

    #[test]
    fn half_or_four_minutes_count() {
        assert!(counts(100_000, 200_000) && !counts(99_999, 200_000));
        assert!(counts(240_000, 3_600_000) && !counts(10, 0));
    }

    #[test]
    fn failed_listens_are_kept_and_sent_later() {
        let (base, log) = server(vec![503, 200, 200]);
        let s = Scrobbler::new(Arc::new(Db::memory().unwrap()), base, Box::new(Volatile::default()), |_| {});
        s.heard(song("Vorher"), 1_700_000_000_000, 150_000);
        assert_eq!(s.connect("abc-123").unwrap().user.as_deref(), Some("mira"));
        s.heard(song("Eins"), 1_700_000_000_000, 150_000);
        until(|| s.status().error.is_some());
        assert_eq!(s.status().pending, 1);
        s.heard(song("Kurz"), 1_700_000_100_000, 20_000);
        s.heard(song("Zwei"), 1_700_000_200_000, 150_000);
        until(|| s.status().pending == 0 && s.status().error.is_none());
        let sent = log.lock().unwrap().clone();
        let last: Value = serde_json::from_str(&sent.last().unwrap().1).unwrap();
        assert_eq!(last["listen_type"], "import");
        assert_eq!(last["payload"].as_array().unwrap().len(), 2);
        assert_eq!(last["payload"][0]["listened_at"], 1_700_000_000);
        assert_eq!(last["payload"][1]["track_metadata"]["track_name"], "Zwei");
        assert!(!sent.iter().any(|x| x.1.contains("Vorher") || x.1.contains("Kurz")));
        assert!(s.disconnect().unwrap().user.is_none());
    }

    #[test]
    fn strange_tokens_never_leave_the_machine() {
        let (base, log) = server(vec![]);
        let s = Scrobbler::new(Arc::new(Db::memory().unwrap()), base, Box::new(Volatile::default()), |_| {});
        assert!(s.connect("a b\r\nX: y").is_err() && log.lock().unwrap().is_empty());
    }
}
