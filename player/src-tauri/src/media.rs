use crate::player::{Playback, Player};
use souvlaki::{MediaControlEvent, MediaControls, MediaMetadata, MediaPlayback, MediaPosition, PlatformConfig, SeekDirection};
use std::{sync::Weak, time::Duration};

/// Mediensteuerung des Betriebssystems: SMTC, Now Playing oder MPRIS.
pub struct Media {
    controls: MediaControls,
    track: Option<i64>,
}

pub struct Now<'a> {
    pub title: &'a str,
    pub artist: &'a str,
    pub album: &'a str,
    pub cover: Option<&'a str>,
}

impl Media {
    pub fn new(hwnd: Option<*mut std::ffi::c_void>, player: Weak<Player>) -> Option<Self> {
        let mut controls = MediaControls::new(PlatformConfig { dbus_name: "remixtify", display_name: "Remixtify", hwnd })
            .map_err(|e| log::warn!("Mediensteuerung: {e:?}"))
            .ok()?;
        controls
            .attach(move |e| {
                let Some(p) = player.upgrade() else { return };
                // Der Rückruf läuft im Fensterthread, Befehle dürfen ihn nicht blockieren.
                std::thread::spawn(move || {
                    let pos = p.playback().position_ms / 1000.0;
                    match e {
                        MediaControlEvent::Play => p.toggle(Some(true)),
                        MediaControlEvent::Pause | MediaControlEvent::Stop => p.toggle(Some(false)),
                        MediaControlEvent::Toggle => p.toggle(None),
                        MediaControlEvent::Next => p.next(),
                        MediaControlEvent::Previous => p.previous(),
                        MediaControlEvent::SetPosition(MediaPosition(t)) => p.seek(t.as_secs_f64()),
                        MediaControlEvent::Seek(d) => p.seek(pos + if d == SeekDirection::Forward { 10.0 } else { -10.0 }),
                        MediaControlEvent::SeekBy(d, t) => {
                            p.seek(pos + t.as_secs_f64() * if d == SeekDirection::Forward { 1.0 } else { -1.0 })
                        }
                        _ => {}
                    }
                });
            })
            .ok()?;
        Some(Self { controls, track: None })
    }

    pub fn update(&mut self, p: &Playback, now: Option<Now>) {
        if self.track != p.track_id {
            self.track = p.track_id;
            let n = now.unwrap_or(Now { title: "", artist: "", album: "", cover: None });
            let _ = self.controls.set_metadata(MediaMetadata {
                title: Some(n.title),
                artist: Some(n.artist),
                album: Some(n.album),
                cover_url: n.cover,
                duration: Some(Duration::from_millis(p.duration_ms.max(0.0) as u64)),
            });
        }
        let progress = Some(MediaPosition(Duration::from_millis(p.position_ms.max(0.0) as u64)));
        let _ = self.controls.set_playback(match (p.track_id, p.playing) {
            (None, _) => MediaPlayback::Stopped,
            (_, true) => MediaPlayback::Playing { progress },
            (_, false) => MediaPlayback::Paused { progress },
        });
    }
}
