use crate::audio::source::Chapter;
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Track {
    pub id: i64,
    pub uri: String,
    /// local, demo oder feed.
    pub source: String,
    /// music, episode oder chapter.
    pub kind: String,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub album_artist: String,
    pub genre: Option<String>,
    pub year: Option<i32>,
    pub track_no: Option<i32>,
    pub disc_no: Option<i32>,
    pub duration_ms: i64,
    pub cover: Option<String>,
    pub added_at: i64,
    pub missing: bool,
    pub size: i64,
    pub fingerprint: Option<String>,
    pub codec: Option<String>,
    pub bitrate: Option<i64>,
    pub credits: Vec<Credit>,
    pub chapters: Vec<Chapter>,
    pub bpm: Option<f64>,
    pub bpm_confidence: Option<f64>,
    pub first_beat: Option<f64>,
    pub key: Option<String>,
    pub key_name: Option<String>,
    pub lufs: Option<f64>,
    pub analysed: bool,
    pub liked_at: Option<i64>,
    pub position_ms: i64,
    pub finished: bool,
    pub description: Option<String>,
    pub published_at: Option<i64>,
    pub feed_id: Option<i64>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Credit {
    pub role: String,
    pub name: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Playlist {
    pub id: i64,
    pub name: String,
    pub description: String,
    pub folder: Option<String>,
    pub created_at: i64,
    pub items: Vec<PlaylistItem>,
    /// Regeln einer intelligenten Playlist. Ihren Inhalt bestimmt die Oberfläche, `items` bleibt leer.
    #[serde(default)]
    pub rules: Option<serde_json::Value>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PlaylistItem {
    pub id: i64,
    pub track_id: i64,
    pub added_at: i64,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Feed {
    pub id: i64,
    pub url: String,
    pub title: String,
    pub author: String,
    pub description: String,
    pub cover: Option<String>,
    pub updated_at: i64,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Folder {
    pub path: String,
    /// auto, music, episode oder chapter.
    pub kind: String,
    pub scanned_at: Option<i64>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Bookmark {
    pub id: i64,
    pub track_id: i64,
    pub position_ms: i64,
    pub note: String,
    pub created_at: i64,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Play {
    pub id: i64,
    pub track_id: i64,
    pub started_at: i64,
    pub ms: i64,
    pub context: Option<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Pin {
    pub kind: String,
    pub id: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Library {
    pub tracks: Vec<Track>,
    pub playlists: Vec<Playlist>,
    pub feeds: Vec<Feed>,
    pub folders: Vec<Folder>,
    pub pins: Vec<Pin>,
    /// Titel, Anzahl der Wiedergaben und letzte Wiedergabe.
    pub heard: Vec<(i64, i64, i64)>,
}

pub fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |d| d.as_millis() as i64)
}

/// Wiedergabe laut Spotify. `data` enthält Titel, Interpreten, Album und Bildadressen.
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpotifyPlay {
    pub uri: String,
    pub played_at: i64,
    pub ms: i64,
    pub data: serde_json::Value,
}
