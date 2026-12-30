//! Sicherung in einer Datei. Titel stehen darin mit Pfad, Fingerabdruck und Namen, damit sie sich
//! auch auf einem anderen Rechner wiederfinden. Zugänge und Schlüssel sind nie enthalten.
use crate::{db::Db, model::*};
use rusqlite::{Connection, OptionalExtension, params};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;

pub const FORMAT: &str = "remixtify-backup";

#[derive(Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Backup {
    pub format: String,
    pub version: u32,
    pub created_at: i64,
    pub settings: Value,
    pub audio: Value,
    pub folders: Vec<Folder>,
    pub feeds: Vec<String>,
    tracks: Vec<Ref>,
    liked: Vec<(usize, i64)>,
    progress: Vec<(usize, i64, bool)>,
    playlists: Vec<List>,
    pins: Vec<Pin>,
    plays: Vec<(usize, i64, i64, Option<String>)>,
    spotify_plays: Vec<SpotifyPlay>,
    bookmarks: Vec<(usize, i64, String, i64)>,
    transitions: Vec<(usize, usize, String)>,
    lyrics: Vec<(usize, String, String)>,
    own_lyrics: Vec<(String, String)>,
}

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(rename_all = "camelCase", default)]
struct Ref {
    uri: String,
    source: String,
    kind: String,
    title: String,
    artist: String,
    album: String,
    album_artist: String,
    genre: Option<String>,
    year: Option<i32>,
    track_no: Option<i32>,
    disc_no: Option<i32>,
    duration_ms: i64,
    size: i64,
    fingerprint: Option<String>,
}

#[derive(Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
struct List {
    /// Nummer auf dem alten Rechner, nur für angeheftete Playlists.
    id: i64,
    name: String,
    description: String,
    folder: Option<String>,
    created_at: i64,
    rules: Option<Value>,
    items: Vec<(usize, i64)>,
}

#[derive(Serialize, Default, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Report {
    pub playlists: usize,
    pub liked: usize,
    pub plays: usize,
    /// Titel, deren Datei auf diesem Rechner noch fehlt.
    pub missing: usize,
}

/// Sammelt die Titel, auf die sich die Sicherung bezieht.
struct Refs<'a> {
    all: HashMap<i64, &'a Track>,
    at: HashMap<i64, usize>,
    out: Vec<Ref>,
}

impl Refs<'_> {
    fn of(&mut self, id: i64) -> Option<usize> {
        if let Some(i) = self.at.get(&id) {
            return Some(*i);
        }
        let t = *self.all.get(&id)?;
        self.out.push(Ref {
            uri: t.uri.clone(), source: t.source.clone(), kind: t.kind.clone(), title: t.title.clone(), artist: t.artist.clone(), album: t.album.clone(),
            album_artist: t.album_artist.clone(), genre: t.genre.clone(), year: t.year, track_no: t.track_no, disc_no: t.disc_no, duration_ms: t.duration_ms,
            size: t.size, fingerprint: t.fingerprint.clone(),
        });
        self.at.insert(id, self.out.len() - 1);
        Some(self.out.len() - 1)
    }
}

fn rows<T>(c: &Connection, sql: &str, f: impl FnMut(&rusqlite::Row) -> rusqlite::Result<T>) -> rusqlite::Result<Vec<T>> {
    c.prepare(sql)?.query_map([], f)?.collect()
}

pub fn export(db: &Db) -> Result<Backup, String> {
    let lib = db.library()?;
    let json = |k: &str| -> Result<Value, String> { Ok(db.get(k)?.and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(Value::Null)) };
    let mut refs = Refs { all: lib.tracks.iter().map(|t| (t.id, t)).collect(), at: HashMap::new(), out: vec![] };
    let mut b = Backup {
        format: FORMAT.into(),
        version: 1,
        created_at: now_ms(),
        settings: json("settings")?,
        audio: json("audio")?,
        feeds: lib.feeds.iter().map(|f| f.url.clone()).collect(),
        spotify_plays: db.spotify_plays(0, i64::MAX)?,
        ..Default::default()
    };
    for t in &lib.tracks {
        if let Some(at) = t.liked_at {
            b.liked.extend(refs.of(t.id).map(|i| (i, at)));
        }
        if t.position_ms > 0 || t.finished {
            b.progress.extend(refs.of(t.id).map(|i| (i, t.position_ms, t.finished)));
        }
    }
    for p in &lib.playlists {
        let items = p.items.iter().filter_map(|x| refs.of(x.track_id).map(|i| (i, x.added_at))).collect();
        b.playlists.push(List { id: p.id, name: p.name.clone(), description: p.description.clone(), folder: p.folder.clone(), created_at: p.created_at, rules: p.rules.clone(), items });
    }
    for p in db.plays(0, i64::MAX)? {
        b.plays.extend(refs.of(p.track_id).map(|i| (i, p.started_at, p.ms, p.context)));
    }
    for m in db.bookmarks()? {
        b.bookmarks.extend(refs.of(m.track_id).map(|i| (i, m.position_ms, m.note, m.created_at)));
    }
    let (pairs, texts, own) = db.with(|c| {
        Ok((
            rows(c, "SELECT a,b,spec FROM transitions", |r| Ok((r.get::<_, i64>(0)?, r.get::<_, i64>(1)?, r.get::<_, String>(2)?)))?,
            rows(c, "SELECT track_id,lrc,source FROM lyrics", |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?)))?,
            rows(c, "SELECT key,value FROM kv WHERE key LIKE 'own:%' AND value<>''", |r| Ok((r.get(0)?, r.get(1)?)))?,
        ))
    })?;
    for (x, y, spec) in pairs {
        if let (Some(x), Some(y)) = (refs.of(x), refs.of(y)) {
            b.transitions.push((x, y, spec));
        }
    }
    for (id, lrc, source) in texts {
        b.lyrics.extend(refs.of(id).map(|i| (i, lrc, source)));
    }
    b.own_lyrics = own;
    b.tracks = refs.out;
    b.folders = lib.folders;
    b.pins = lib.pins;
    Ok(b)
}

pub fn parse(text: &str) -> Result<Backup, String> {
    let b: Backup = serde_json::from_str(text).map_err(|_| "Die Datei ist keine lesbare Sicherung")?;
    if b.format != FORMAT {
        return Err("Das ist keine Sicherung von Remixtify".into());
    }
    if b.version > 1 {
        return Err("Die Sicherung stammt aus einer neueren Version. Aktualisiere Remixtify zuerst.".into());
    }
    Ok(b)
}

fn find(all: &[Track], x: &Ref) -> Option<i64> {
    let close = |t: &&Track| t.title == x.title && t.artist == x.artist && (t.duration_ms - x.duration_ms).abs() < 2500;
    all.iter()
        .find(|t| t.uri == x.uri)
        .or_else(|| all.iter().find(|t| x.fingerprint.is_some() && t.fingerprint == x.fingerprint))
        .or_else(|| all.iter().find(close))
        .map(|t| t.id)
}

/// Führt die Sicherung mit dem vorhandenen Bestand zusammen. Zweimal einlesen ändert nichts mehr.
/// Titel ohne Datei bleiben als fehlend stehen und finden sich, sobald ihr Ordner eingelesen wird.
pub fn import(db: &Db, b: &Backup) -> Result<Report, String> {
    let mut all = db.library()?.tracks;
    let lost: Vec<(Track, i64)> = b
        .tracks
        .iter()
        .filter(|x| x.source == "local" && find(&all, x).is_none())
        .map(|x| {
            let t = Track {
                uri: x.uri.clone(), source: "local".into(), kind: x.kind.clone(), title: x.title.clone(), artist: x.artist.clone(), album: x.album.clone(),
                album_artist: x.album_artist.clone(), genre: x.genre.clone(), year: x.year, track_no: x.track_no, disc_no: x.disc_no, duration_ms: x.duration_ms,
                size: x.size, fingerprint: x.fingerprint.clone(), added_at: now_ms(), ..Default::default()
            };
            (t, 0)
        })
        .collect();
    if !lost.is_empty() {
        db.upsert(&lost)?;
        for (t, _) in &lost {
            if let Some(t) = db.track_by_uri(&t.uri)? {
                db.set_missing(t.id, true)?;
            }
        }
        all = db.library()?.tracks;
    }
    let ids: Vec<Option<i64>> = b.tracks.iter().map(|x| find(&all, x)).collect();
    let id = |i: usize| ids.get(i).copied().flatten();
    let mut r = Report { missing: lost.len(), ..Default::default() };
    db.with(|c| {
        let tx = c.transaction()?;
        for (i, at) in &b.liked {
            if let Some(t) = id(*i) {
                r.liked += tx.execute("UPDATE tracks SET liked_at=? WHERE id=? AND liked_at IS NULL", params![at, t])?;
            }
        }
        for (i, ms, done) in &b.progress {
            if let Some(t) = id(*i) {
                tx.execute("UPDATE tracks SET position_ms=?, finished=? WHERE id=? AND position_ms=0 AND finished=0", params![ms, done, t])?;
            }
        }
        let mut lists = HashMap::new();
        for p in &b.playlists {
            let old: Option<i64> = tx.query_row("SELECT id FROM playlists WHERE name=? AND created_at=?", params![p.name, p.created_at], |r| r.get(0)).optional()?;
            let rules = p.rules.as_ref().map(Value::to_string);
            let new = match old {
                Some(n) => {
                    tx.execute("UPDATE playlists SET description=?,folder=?,rules=? WHERE id=?", params![p.description, p.folder, rules, n])?;
                    tx.execute("DELETE FROM playlist_items WHERE playlist_id=?", [n])?;
                    n
                }
                None => {
                    tx.execute("INSERT INTO playlists(name,description,folder,created_at,rules) VALUES(?,?,?,?,?)", params![p.name, p.description, p.folder, p.created_at, rules])?;
                    tx.last_insert_rowid()
                }
            };
            for (pos, (i, added)) in p.items.iter().enumerate() {
                if let Some(t) = id(*i) {
                    tx.execute("INSERT INTO playlist_items(playlist_id,track_id,pos,added_at) VALUES(?,?,?,?)", params![new, t, pos as i64, added])?;
                }
            }
            lists.insert(p.id.to_string(), new.to_string());
            r.playlists += 1;
        }
        let mut pos: i64 = tx.query_row("SELECT COALESCE(MAX(pos),-1)+1 FROM pins", [], |r| r.get(0))?;
        for p in &b.pins {
            // Playlists bekommen hier neue Nummern, die von Spotify behalten ihre.
            let target = if p.kind == "playlist" { lists.get(&p.id).cloned().or_else(|| p.id.contains(':').then(|| p.id.clone())) } else { Some(p.id.clone()) };
            if let Some(target) = target {
                pos += tx.execute("INSERT OR IGNORE INTO pins(kind,id,pos) VALUES(?,?,?)", params![p.kind, target, pos])? as i64;
            }
        }
        for (i, at, ms, ctx) in &b.plays {
            if let Some(t) = id(*i) {
                r.plays += tx.execute(
                    "INSERT INTO plays(track_id,started_at,ms,context) SELECT ?1,?2,?3,?4 WHERE NOT EXISTS(SELECT 1 FROM plays WHERE track_id=?1 AND started_at=?2)",
                    params![t, at, ms, ctx],
                )?;
            }
        }
        for (i, ms, note, at) in &b.bookmarks {
            if let Some(t) = id(*i) {
                tx.execute(
                    "INSERT INTO bookmarks(track_id,position_ms,note,created_at) SELECT ?1,?2,?3,?4 WHERE NOT EXISTS(SELECT 1 FROM bookmarks WHERE track_id=?1 AND position_ms=?2 AND note=?3)",
                    params![t, ms, note, at],
                )?;
            }
        }
        for (x, y, spec) in &b.transitions {
            if let (Some(x), Some(y)) = (id(*x), id(*y)) {
                tx.execute("INSERT OR IGNORE INTO transitions(a,b,spec) VALUES(?,?,?)", params![x, y, spec])?;
            }
        }
        for (i, lrc, source) in &b.lyrics {
            if let Some(t) = id(*i) {
                tx.execute("INSERT OR IGNORE INTO lyrics(track_id,lrc,source) VALUES(?,?,?)", params![t, lrc, source])?;
            }
        }
        for (k, v) in b.own_lyrics.iter().filter(|x| x.0.starts_with("own:")) {
            tx.execute("INSERT OR IGNORE INTO kv(key,value) VALUES(?,?)", params![k, v])?;
        }
        tx.commit()
    })?;
    r.plays += db.add_spotify_plays(&b.spotify_plays)?;
    Ok(r)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn song(uri: &str, print: &str, title: &str) -> (Track, i64) {
        let t = Track {
            uri: uri.into(), source: "local".into(), kind: "music".into(), title: title.into(), artist: "A".into(), album: "B".into(), album_artist: "A".into(),
            duration_ms: 1000, fingerprint: Some(print.into()), ..Default::default()
        };
        (t, 1)
    }

    fn old() -> Db {
        let db = Db::memory().unwrap();
        db.upsert(&[song("C:/alt/1.mp3", "f1", "Eins"), song("C:/alt/2.mp3", "f2", "Zwei")]).unwrap();
        let id = |u: &str| db.track_by_uri(u).unwrap().unwrap().id;
        let (a, b) = (id("C:/alt/1.mp3"), id("C:/alt/2.mp3"));
        db.set_liked(a, Some(5)).unwrap();
        let p = db.create_playlist("Mix", Some("Ordner"), &[b, a, b], None).unwrap();
        db.create_playlist("Klug", None, &[], Some(&json!({ "limit": 5 }))).unwrap();
        db.set_pins(&[Pin { kind: "playlist".into(), id: p.to_string() }, Pin { kind: "playlist".into(), id: "playlist:xyz".into() }]).unwrap();
        db.add_play(a, 100, 9000, Some("album:x")).unwrap();
        db.add_bookmark(b, 50, "Merken").unwrap();
        db.set_lyrics(a, Some("[00:01]Text"), "Eigener Text").unwrap();
        db.put("own:spotify:track:1", "Zeile").unwrap();
        db.put("listenbrainz_user", "geheim").unwrap();
        db
    }

    #[test]
    fn moves_to_another_machine_and_can_be_repeated() {
        let text = serde_json::to_string(&export(&old()).unwrap()).unwrap();
        assert!(!text.contains("geheim"));
        let b = parse(&text).unwrap();
        let new = Db::memory().unwrap();
        // Eine der Dateien liegt hier schon unter einem anderen Pfad.
        new.create_playlist("Vorhanden", None, &[], None).unwrap();
        new.upsert(&[song("D:/neu/eins.mp3", "f1", "Eins")]).unwrap();
        let r = import(&new, &b).unwrap();
        assert_eq!(r, Report { playlists: 2, liked: 1, plays: 1, missing: 1 });
        let again = import(&new, &b).unwrap();
        assert_eq!((again.liked, again.plays, again.missing), (0, 0, 0));
        let lib = new.library().unwrap();
        assert_eq!((lib.tracks.len(), lib.playlists.len()), (2, 3));
        let mix = lib.playlists.iter().find(|p| p.name == "Mix").unwrap();
        let titles: Vec<_> = mix.items.iter().map(|i| lib.tracks.iter().find(|t| t.id == i.track_id).unwrap().title.as_str()).collect();
        assert_eq!(titles, ["Zwei", "Eins", "Zwei"]);
        assert_eq!(lib.playlists.iter().find(|p| p.name == "Klug").unwrap().rules, Some(json!({ "limit": 5 })));
        assert!(lib.pins.iter().any(|p| p.id == mix.id.to_string()) && lib.pins.iter().any(|p| p.id == "playlist:xyz"));
        assert_eq!(new.bookmarks().unwrap().len(), 1);
        assert_eq!(new.get("own:spotify:track:1").unwrap().as_deref(), Some("Zeile"));
        assert!(lib.tracks.iter().find(|t| t.title == "Zwei").unwrap().missing);
    }

    #[test]
    fn foreign_files_are_rejected() {
        assert!(parse("{").is_err());
        assert!(parse(r#"{"format":"remixtify-theme"}"#).is_err());
        assert!(parse(r#"{"format":"remixtify-backup","version":9}"#).is_err());
    }
}
