use discord_rich_presence::{DiscordIpc, DiscordIpcClient, activity};
use std::sync::mpsc::{Receiver, Sender, channel};

#[derive(Clone, Debug, PartialEq)]
pub struct Status {
    pub title: String,
    pub artist: String,
    pub album: String,
    /// Unix-Sekunden, nur während der Wiedergabe gesetzt.
    pub start: Option<i64>,
    pub end: Option<i64>,
}

enum Msg {
    Configure(Option<String>),
    Update(Option<Status>),
}

/// Läuft in einem eigenen Thread, damit ein fehlendes Discord die Wiedergabe nie bremst.
pub struct Discord(Sender<Msg>);

impl Discord {
    pub fn new(report: impl Fn(Result<(), String>) + Send + 'static) -> Self {
        let (tx, rx) = channel();
        std::thread::spawn(move || run(rx, report));
        Self(tx)
    }
    /// Ohne ID wird die Verbindung getrennt und der Status gelöscht.
    pub fn configure(&self, app_id: Option<String>) {
        let _ = self.0.send(Msg::Configure(app_id));
    }
    pub fn update(&self, s: Option<Status>) {
        let _ = self.0.send(Msg::Update(s));
    }
}

fn run(rx: Receiver<Msg>, report: impl Fn(Result<(), String>)) {
    let mut id: Option<String> = None;
    let mut client: Option<DiscordIpcClient> = None;
    let mut last: Option<Status> = None;
    while let Ok(m) = rx.recv() {
        match m {
            Msg::Configure(new) => {
                if let Some(mut c) = client.take() {
                    let _ = c.clear_activity();
                    let _ = c.close();
                }
                id = new;
            }
            Msg::Update(s) => last = s,
        }
        let Some(app) = &id else { continue };
        if client.is_none() {
            let mut c = DiscordIpcClient::new(app);
            match c.connect() {
                Ok(()) => {
                    report(Ok(()));
                    client = Some(c);
                }
                Err(e) => {
                    report(Err(format!("Discord nicht erreichbar: {e}")));
                    continue;
                }
            }
        }
        let c = client.as_mut().unwrap();
        let sent = match &last {
            Some(s) => {
                let mut a = activity::Activity::new()
                    .activity_type(activity::ActivityType::Listening)
                    .details(&s.title)
                    .state(&s.artist);
                if let (Some(start), Some(end)) = (s.start, s.end) {
                    a = a.timestamps(activity::Timestamps::new().start(start).end(end));
                }
                c.set_activity(a).map(drop)
            }
            None => c.clear_activity().map(drop),
        };
        if sent.is_err() {
            client = None;
        }
    }
}
