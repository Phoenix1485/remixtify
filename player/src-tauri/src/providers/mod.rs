pub mod demo;
pub mod feeds;
pub mod local;
pub mod spotify;

use serde::Serialize;

/// Was eine Quelle technisch und rechtlich hergibt. Die Oberfläche blendet danach Funktionen ein.
#[derive(Clone, Copy, Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Capabilities {
    /// Ton läuft durch die eigene Engine. Sonst wird nur ein fremdes Gerät ferngesteuert.
    pub local_playback: bool,
    pub audio_effects: bool,
    pub mixing: bool,
    pub lyrics: bool,
    pub synced_visuals: bool,
    pub statistics: bool,
}

pub trait Provider {
    fn id(&self) -> &'static str;
    fn capabilities(&self) -> Capabilities;
}

const FULL: Capabilities = Capabilities {
    local_playback: true,
    audio_effects: true,
    mixing: true,
    lyrics: true,
    synced_visuals: true,
    statistics: true,
};

pub struct LocalMusic;
pub struct Demo;
pub struct Spotify;

impl Provider for LocalMusic {
    fn id(&self) -> &'static str {
        "local"
    }
    fn capabilities(&self) -> Capabilities {
        FULL
    }
}

impl Provider for Demo {
    fn id(&self) -> &'static str {
        "demo"
    }
    fn capabilities(&self) -> Capabilities {
        FULL
    }
}

impl Provider for Spotify {
    fn id(&self) -> &'static str {
        "spotify"
    }
    /// Developer Policy III.5 bis III.7 und III.13: keine fremden Lyrics, keine Synchronisation mit
    /// Bildern, kein Mischen und keine Auswertung von Spotify-Inhalten.
    fn capabilities(&self) -> Capabilities {
        Capabilities {
            local_playback: false,
            audio_effects: false,
            mixing: false,
            lyrics: false,
            synced_visuals: false,
            statistics: false,
        }
    }
}

pub fn all() -> Vec<(&'static str, Capabilities)> {
    let list: [&dyn Provider; 3] = [&LocalMusic, &Demo, &Spotify];
    list.iter().map(|p| (p.id(), p.capabilities())).collect()
}

#[cfg(test)]
mod tests {
    #[test]
    fn spotify_never_enters_the_local_pipeline() {
        let s = super::all().into_iter().find(|(id, _)| *id == "spotify").unwrap().1;
        assert!(!s.mixing && !s.lyrics && !s.synced_visuals && !s.statistics && !s.audio_effects);
    }
}
