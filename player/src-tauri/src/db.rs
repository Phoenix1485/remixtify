use crate::audio::{analysis::Analysis, mixer::Transition};
use crate::model::*;
use rusqlite::{Connection, OptionalExtension, Row, params};
use std::{path::Path, sync::Mutex};

pub struct Db(Mutex<Connection>);

type R<T> = Result<T, String>;

fn err(e: rusqlite::Error) -> String {
    format!("Datenbank: {e}")
}

const MIGRATIONS: &[&str] = &[
    "CREATE TABLE tracks(
        id INTEGER PRIMARY KEY, uri TEXT NOT NULL UNIQUE, source TEXT NOT NULL, kind TEXT NOT NULL,
        title TEXT NOT NULL, artist TEXT NOT NULL, album TEXT NOT NULL, album_artist TEXT NOT NULL,
        genre TEXT, year INTEGER, track_no INTEGER, disc_no INTEGER, duration_ms INTEGER NOT NULL DEFAULT 0,
        cover TEXT, added_at INTEGER NOT NULL, missing INTEGER NOT NULL DEFAULT 0, size INTEGER NOT NULL DEFAULT 0,
        mtime INTEGER NOT NULL DEFAULT 0, fingerprint TEXT, codec TEXT, bitrate INTEGER,
        credits TEXT NOT NULL DEFAULT '[]', chapters TEXT NOT NULL DEFAULT '[]',
        bpm REAL, bpm_confidence REAL, first_beat REAL, key TEXT, key_name TEXT, lufs REAL,
        analysed INTEGER NOT NULL DEFAULT 0, liked_at INTEGER, position_ms INTEGER NOT NULL DEFAULT 0,
        finished INTEGER NOT NULL DEFAULT 0, description TEXT, published_at INTEGER,
        feed_id INTEGER REFERENCES feeds(id) ON DELETE CASCADE);
     CREATE TABLE peaks(track_id INTEGER PRIMARY KEY REFERENCES tracks(id) ON DELETE CASCADE, data BLOB NOT NULL);
     CREATE TABLE lyrics(track_id INTEGER PRIMARY KEY REFERENCES tracks(id) ON DELETE CASCADE, lrc TEXT NOT NULL, source TEXT NOT NULL);
     CREATE TABLE playlists(id INTEGER PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', folder TEXT, created_at INTEGER NOT NULL);
     CREATE TABLE playlist_items(id INTEGER PRIMARY KEY, playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
        track_id INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE, pos INTEGER NOT NULL, added_at INTEGER NOT NULL);
     CREATE INDEX playlist_order ON playlist_items(playlist_id, pos);
     CREATE TABLE feeds(id INTEGER PRIMARY KEY, url TEXT NOT NULL UNIQUE, title TEXT NOT NULL, author TEXT NOT NULL, description TEXT NOT NULL, cover TEXT, updated_at INTEGER NOT NULL);
     CREATE TABLE folders(path TEXT PRIMARY KEY, kind TEXT NOT NULL DEFAULT 'auto', scanned_at INTEGER);
     CREATE TABLE pins(kind TEXT NOT NULL, id TEXT NOT NULL, pos INTEGER NOT NULL, PRIMARY KEY(kind, id));
     CREATE TABLE plays(id INTEGER PRIMARY KEY, track_id INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE, started_at INTEGER NOT NULL, ms INTEGER NOT NULL, context TEXT);
     CREATE INDEX plays_time ON plays(started_at);
     CREATE TABLE bookmarks(id INTEGER PRIMARY KEY, track_id INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE, position_ms INTEGER NOT NULL, note TEXT NOT NULL, created_at INTEGER NOT NULL);
     CREATE TABLE transitions(a INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE, b INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE, spec TEXT NOT NULL, PRIMARY KEY(a, b));
     CREATE TABLE palettes(cover TEXT PRIMARY KEY, data TEXT NOT NULL);
     CREATE TABLE kv(key TEXT PRIMARY KEY, value TEXT NOT NULL);",
    "CREATE TABLE spotify_plays(uri TEXT NOT NULL, played_at INTEGER NOT NULL, ms INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY(uri, played_at)) WITHOUT ROWID;
     CREATE INDEX spotify_plays_time ON spotify_plays(played_at);",
    "ALTER TABLE playlists ADD COLUMN rules TEXT;",
];

const COLS: &str = "id,uri,source,kind,title,artist,album,album_artist,genre,year,track_no,disc_no,duration_ms,cover,added_at,missing,size,fingerprint,codec,bitrate,credits,chapters,bpm,bpm_confidence,first_beat,key,key_name,lufs,analysed,liked_at,position_ms,finished,description,published_at,feed_id";

fn rules(s: Option<String>) -> Option<serde_json::Value> {
    s.and_then(|s| serde_json::from_str(&s).ok())
}

fn track(r: &Row) -> rusqlite::Result<Track> {
    let json = |s: String| s;
    Ok(Track {
        id: r.get(0)?,
        uri: r.get(1)?,
        source: r.get(2)?,
        kind: r.get(3)?,
        title: r.get(4)?,
        artist: r.get(5)?,
        album: r.get(6)?,
        album_artist: r.get(7)?,
        genre: r.get(8)?,
        year: r.get(9)?,
        track_no: r.get(10)?,
        disc_no: r.get(11)?,
        duration_ms: r.get(12)?,
        cover: r.get(13)?,
        added_at: r.get(14)?,
        missing: r.get(15)?,
        size: r.get(16)?,
        fingerprint: r.get(17)?,
        codec: r.get(18)?,
        bitrate: r.get(19)?,
        credits: serde_json::from_str(&json(r.get(20)?)).unwrap_or_default(),
        chapters: serde_json::from_str(&json(r.get(21)?)).unwrap_or_default(),
        bpm: r.get(22)?,
        bpm_confidence: r.get(23)?,
        first_beat: r.get(24)?,
        key: r.get(25)?,
        key_name: r.get(26)?,
        lufs: r.get(27)?,
        analysed: r.get(28)?,
        liked_at: r.get(29)?,
        position_ms: r.get(30)?,
        finished: r.get(31)?,
        description: r.get(32)?,
        published_at: r.get(33)?,
        feed_id: r.get(34)?,
    })
}

impl Db {
    pub fn open(path: &Path) -> R<Self> {
        Self::init(Connection::open(path).map_err(err)?)
    }

    pub fn memory() -> R<Self> {
        Self::init(Connection::open_in_memory().map_err(err)?)
    }

    fn init(mut c: Connection) -> R<Self> {
        c.execute_batch("PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA foreign_keys=ON; PRAGMA cache_size=-4000;")
            .map_err(err)?;
        let version: usize = c.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0)).map_err(err)? as usize;
        for (i, sql) in MIGRATIONS.iter().enumerate().skip(version) {
            let tx = c.transaction().map_err(err)?;
            tx.execute_batch(sql).map_err(err)?;
            tx.pragma_update(None, "user_version", i as i64 + 1).map_err(err)?;
            tx.commit().map_err(err)?;
        }
        Ok(Self(Mutex::new(c)))
    }

    pub(crate) fn with<T>(&self, f: impl FnOnce(&mut Connection) -> rusqlite::Result<T>) -> R<T> {
        f(&mut self.0.lock().unwrap_or_else(|p| p.into_inner())).map_err(err)
    }

    pub fn library(&self) -> R<Library> {
        self.with(|c| {
            let tracks = c
                .prepare(&format!("SELECT {COLS} FROM tracks ORDER BY album_artist, album, disc_no, track_no, title"))?
                .query_map([], track)?
                .collect::<Result<_, _>>()?;
            let mut playlists: Vec<Playlist> = c
                .prepare("SELECT id,name,description,folder,created_at,rules FROM playlists ORDER BY created_at DESC, id DESC")?
                .query_map([], |r| {
                    Ok(Playlist { id: r.get(0)?, name: r.get(1)?, description: r.get(2)?, folder: r.get(3)?, created_at: r.get(4)?, items: vec![], rules: rules(r.get(5)?) })
                })?
                .collect::<Result<_, _>>()?;
            let mut items = c.prepare("SELECT id,track_id,added_at FROM playlist_items WHERE playlist_id=? ORDER BY pos")?;
            for p in &mut playlists {
                p.items = items
                    .query_map([p.id], |r| Ok(PlaylistItem { id: r.get(0)?, track_id: r.get(1)?, added_at: r.get(2)? }))?
                    .collect::<Result<_, _>>()?;
            }
            drop(items);
            let feeds = c
                .prepare("SELECT id,url,title,author,description,cover,updated_at FROM feeds ORDER BY title")?
                .query_map([], |r| {
                    Ok(Feed { id: r.get(0)?, url: r.get(1)?, title: r.get(2)?, author: r.get(3)?, description: r.get(4)?, cover: r.get(5)?, updated_at: r.get(6)? })
                })?
                .collect::<Result<_, _>>()?;
            let folders = c
                .prepare("SELECT path,kind,scanned_at FROM folders ORDER BY path")?
                .query_map([], |r| Ok(Folder { path: r.get(0)?, kind: r.get(1)?, scanned_at: r.get(2)? }))?
                .collect::<Result<_, _>>()?;
            let pins = c
                .prepare("SELECT kind,id FROM pins ORDER BY pos")?
                .query_map([], |r| Ok(Pin { kind: r.get(0)?, id: r.get(1)? }))?
                .collect::<Result<_, _>>()?;
            let heard = c
                .prepare("SELECT track_id,COUNT(*),MAX(started_at) FROM plays GROUP BY track_id")?
                .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?
                .collect::<Result<_, _>>()?;
            Ok(Library { tracks, playlists, feeds, folders, pins, heard })
        })
    }

    pub fn track(&self, id: i64) -> R<Option<Track>> {
        self.with(|c| c.query_row(&format!("SELECT {COLS} FROM tracks WHERE id=?"), [id], track).optional())
    }

    pub fn track_by_uri(&self, uri: &str) -> R<Option<Track>> {
        self.with(|c| c.query_row(&format!("SELECT {COLS} FROM tracks WHERE uri=?"), [uri], track).optional())
    }

    pub fn known_file(&self, uri: &str) -> R<Option<(i64, i64, bool)>> {
        self.with(|c| {
            c.query_row("SELECT size,mtime,missing FROM tracks WHERE uri=?", [uri], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?))).optional()
        })
    }

    /// Legt Titel an oder aktualisiert Metadaten. Favorit, Verlauf und Position bleiben unberührt.
    pub fn upsert(&self, items: &[(Track, i64)]) -> R<()> {
        self.with(|c| {
            let tx = c.transaction()?;
            {
                let mut q = tx.prepare(
                    "INSERT INTO tracks(uri,source,kind,title,artist,album,album_artist,genre,year,track_no,disc_no,duration_ms,cover,added_at,size,mtime,fingerprint,codec,bitrate,credits,chapters,description,published_at,feed_id)
                     VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19,?20,?21,?22,?23,?24)
                     ON CONFLICT(uri) DO UPDATE SET kind=excluded.kind,title=excluded.title,artist=excluded.artist,album=excluded.album,album_artist=excluded.album_artist,
                       genre=excluded.genre,year=excluded.year,track_no=excluded.track_no,disc_no=excluded.disc_no,
                       duration_ms=CASE WHEN excluded.duration_ms>0 THEN excluded.duration_ms ELSE duration_ms END,
                       cover=excluded.cover,size=excluded.size,mtime=excluded.mtime,codec=excluded.codec,bitrate=excluded.bitrate,credits=excluded.credits,chapters=excluded.chapters,
                       description=excluded.description,published_at=excluded.published_at,missing=0,
                       analysed=CASE WHEN fingerprint IS excluded.fingerprint THEN analysed ELSE 0 END, fingerprint=excluded.fingerprint",
                )?;
                for (t, mtime) in items {
                    q.execute(params![
                        t.uri, t.source, t.kind, t.title, t.artist, t.album, t.album_artist, t.genre, t.year, t.track_no, t.disc_no,
                        t.duration_ms, t.cover, t.added_at, t.size, mtime, t.fingerprint, t.codec, t.bitrate,
                        serde_json::to_string(&t.credits).unwrap_or_default(),
                        serde_json::to_string(&t.chapters).unwrap_or_default(),
                        t.description, t.published_at, t.feed_id
                    ])?;
                }
            }
            tx.commit()
        })
    }

    pub fn local_uris(&self) -> R<Vec<(i64, String, bool)>> {
        self.with(|c| {
            c.prepare("SELECT id,uri,missing FROM tracks WHERE source='local'")?
                .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?
                .collect()
        })
    }

    pub fn set_missing(&self, id: i64, missing: bool) -> R<()> {
        self.with(|c| c.execute("UPDATE tracks SET missing=? WHERE id=?", params![missing, id]).map(drop))
    }

    /// Titel mit gleichem Inhalt, dessen Datei am bekannten Ort nicht mehr liegt.
    pub fn moved_from(&self, fingerprint: &str) -> R<Option<i64>> {
        let same: Vec<(i64, String)> = self.with(|c| {
            c.prepare("SELECT id,uri FROM tracks WHERE source='local' AND fingerprint=?")?.query_map([fingerprint], |r| Ok((r.get(0)?, r.get(1)?)))?.collect()
        })?;
        Ok(same.into_iter().find(|(_, uri)| !Path::new(uri).exists()).map(|x| x.0))
    }

    /// Nach dem Schreiben von Tags ist die Datei eine andere, die Musik darin dieselbe. Die Analyse bleibt gültig.
    pub fn set_fingerprint(&self, id: i64, fingerprint: Option<&str>) -> R<()> {
        self.with(|c| c.execute("UPDATE tracks SET fingerprint=? WHERE id=?", params![fingerprint, id]).map(drop))
    }

    pub fn relink(&self, id: i64, uri: &str) -> R<()> {
        self.with(|c| {
            let tx = c.transaction()?;
            // Der Scan kann die verschobene Datei schon als neuen Titel angelegt haben.
            tx.execute("DELETE FROM tracks WHERE uri=? AND id<>?", params![uri, id])?;
            tx.execute("UPDATE tracks SET uri=?, missing=0, mtime=0 WHERE id=?", params![uri, id])?;
            tx.commit()
        })
    }

    pub fn delete_tracks(&self, ids: &[i64]) -> R<()> {
        self.with(|c| {
            let tx = c.transaction()?;
            for id in ids {
                tx.execute("DELETE FROM tracks WHERE id=?", [id])?;
            }
            tx.commit()
        })
    }

    pub fn delete_source(&self, source: &str) -> R<()> {
        self.with(|c| c.execute("DELETE FROM tracks WHERE source=?", [source]).map(drop))
    }

    pub fn set_liked(&self, id: i64, at: Option<i64>) -> R<()> {
        let n = self.with(|c| c.execute("UPDATE tracks SET liked_at=? WHERE id=?", params![at, id]))?;
        if n == 1 { Ok(()) } else { Err("Titel nicht gefunden".into()) }
    }

    pub fn set_progress(&self, id: i64, position_ms: i64, finished: bool) -> R<()> {
        self.with(|c| c.execute("UPDATE tracks SET position_ms=?, finished=? WHERE id=?", params![position_ms, finished, id]).map(drop))
    }

    pub fn set_kind(&self, ids: &[i64], kind: &str) -> R<()> {
        self.with(|c| {
            for id in ids {
                c.execute("UPDATE tracks SET kind=? WHERE id=?", params![kind, id])?;
            }
            Ok(())
        })
    }

    pub fn save_analysis(&self, id: i64, a: &Analysis) -> R<()> {
        self.with(|c| {
            let tx = c.transaction()?;
            tx.execute(
                "UPDATE tracks SET bpm=?,bpm_confidence=?,first_beat=?,key=?,key_name=?,lufs=?,analysed=1,duration_ms=? WHERE id=?",
                params![a.bpm, a.bpm_confidence, a.first_beat, a.key, a.key_name, a.lufs, (a.duration * 1000.0) as i64, id],
            )?;
            tx.execute("INSERT OR REPLACE INTO peaks(track_id,data) VALUES(?,?)", params![id, a.peaks])?;
            tx.commit()
        })
    }

    pub fn mark_analysed(&self, id: i64) -> R<()> {
        self.with(|c| c.execute("UPDATE tracks SET analysed=1 WHERE id=?", [id]).map(drop))
    }

    pub fn next_unanalysed(&self) -> R<Option<Track>> {
        self.with(|c| {
            c.query_row(
                &format!("SELECT {COLS} FROM tracks WHERE analysed=0 AND missing=0 AND kind='music' ORDER BY source='demo' DESC, id LIMIT 1"),
                [],
                track,
            )
            .optional()
        })
    }

    pub fn peaks(&self, id: i64) -> R<Option<Vec<u8>>> {
        self.with(|c| c.query_row("SELECT data FROM peaks WHERE track_id=?", [id], |r| r.get(0)).optional())
    }

    pub fn lyrics(&self, id: i64) -> R<Option<(String, String)>> {
        self.with(|c| c.query_row("SELECT lrc,source FROM lyrics WHERE track_id=?", [id], |r| Ok((r.get(0)?, r.get(1)?))).optional())
    }

    pub fn set_lyrics(&self, id: i64, lrc: Option<&str>, source: &str) -> R<()> {
        self.with(|c| match lrc {
            Some(l) => c.execute("INSERT OR REPLACE INTO lyrics(track_id,lrc,source) VALUES(?,?,?)", params![id, l, source]).map(drop),
            None => c.execute("DELETE FROM lyrics WHERE track_id=?", [id]).map(drop),
        })
    }

    pub fn create_playlist(&self, name: &str, folder: Option<&str>, tracks: &[i64], rules: Option<&serde_json::Value>) -> R<i64> {
        let id = self.with(|c| {
            c.execute("INSERT INTO playlists(name,folder,created_at,rules) VALUES(?,?,?,?)", params![name, folder, now_ms(), rules.map(|r| r.to_string())])?;
            Ok(c.last_insert_rowid())
        })?;
        let items: Vec<PlaylistItem> = tracks.iter().map(|t| PlaylistItem { id: 0, track_id: *t, added_at: now_ms() }).collect();
        self.set_playlist_items(id, &items)?;
        Ok(id)
    }

    pub fn update_playlist(&self, id: i64, name: &str, description: &str, folder: Option<&str>) -> R<()> {
        self.with(|c| c.execute("UPDATE playlists SET name=?,description=?,folder=? WHERE id=?", params![name, description, folder, id]).map(drop))
    }

    pub fn set_playlist_rules(&self, id: i64, rules: &serde_json::Value) -> R<()> {
        self.with(|c| c.execute("UPDATE playlists SET rules=? WHERE id=? AND rules IS NOT NULL", params![rules.to_string(), id]).map(drop))
    }

    pub fn delete_playlist(&self, id: i64) -> R<()> {
        self.with(|c| {
            c.execute("DELETE FROM pins WHERE kind='playlist' AND id=?", [id.to_string()])?;
            c.execute("DELETE FROM playlists WHERE id=?", [id]).map(drop)
        })
    }

    pub fn restore_playlist(&self, p: &Playlist) -> R<()> {
        self.with(|c| {
            c.execute(
                "INSERT OR REPLACE INTO playlists(id,name,description,folder,created_at,rules) VALUES(?,?,?,?,?,?)",
                params![p.id, p.name, p.description, p.folder, p.created_at, p.rules.as_ref().map(|r| r.to_string())],
            )
            .map(drop)
        })?;
        self.set_playlist_items(p.id, &p.items)
    }

    /// Ersetzt die Reihenfolge vollständig. Vorhandene Eintrags-IDs bleiben erhalten.
    pub fn set_playlist_items(&self, id: i64, items: &[PlaylistItem]) -> R<()> {
        self.with(|c| {
            let tx = c.transaction()?;
            tx.execute("DELETE FROM playlist_items WHERE playlist_id=?", [id])?;
            {
                let mut q = tx.prepare("INSERT INTO playlist_items(id,playlist_id,track_id,pos,added_at) VALUES(?,?,?,?,?)")?;
                for (pos, i) in items.iter().enumerate() {
                    q.execute(params![(i.id > 0).then_some(i.id), id, i.track_id, pos as i64, i.added_at])?;
                }
            }
            tx.commit()
        })
    }

    pub fn set_pins(&self, pins: &[Pin]) -> R<()> {
        self.with(|c| {
            let tx = c.transaction()?;
            tx.execute("DELETE FROM pins", [])?;
            for (i, p) in pins.iter().enumerate() {
                tx.execute("INSERT OR IGNORE INTO pins(kind,id,pos) VALUES(?,?,?)", params![p.kind, p.id, i as i64])?;
            }
            tx.commit()
        })
    }

    pub fn add_folder(&self, path: &str, kind: &str) -> R<()> {
        self.with(|c| {
            c.execute("INSERT INTO folders(path,kind) VALUES(?,?) ON CONFLICT(path) DO UPDATE SET kind=excluded.kind", params![path, kind]).map(drop)
        })
    }

    pub fn folder_scanned(&self, path: &str) -> R<()> {
        self.with(|c| c.execute("UPDATE folders SET scanned_at=? WHERE path=?", params![now_ms(), path]).map(drop))
    }

    pub fn remove_folder(&self, path: &str) -> R<()> {
        self.with(|c| {
            c.execute("DELETE FROM folders WHERE path=?", [path])?;
            let prefix = format!("{}{}", path.trim_end_matches(['/', '\\']), std::path::MAIN_SEPARATOR);
            c.execute("DELETE FROM tracks WHERE source='local' AND substr(uri,1,length(?1))=?1", [prefix]).map(drop)
        })
    }

    pub fn save_feed(&self, f: &Feed) -> R<i64> {
        self.with(|c| {
            c.execute(
                "INSERT INTO feeds(url,title,author,description,cover,updated_at) VALUES(?,?,?,?,?,?)
                 ON CONFLICT(url) DO UPDATE SET title=excluded.title,author=excluded.author,description=excluded.description,cover=excluded.cover,updated_at=excluded.updated_at",
                params![f.url, f.title, f.author, f.description, f.cover, f.updated_at],
            )?;
            c.query_row("SELECT id FROM feeds WHERE url=?", [&f.url], |r| r.get(0))
        })
    }

    pub fn remove_feed(&self, id: i64) -> R<()> {
        self.with(|c| c.execute("DELETE FROM feeds WHERE id=?", [id]).map(drop))
    }

    pub fn feeds(&self) -> R<Vec<Feed>> {
        Ok(self.library()?.feeds)
    }

    pub fn add_play(&self, track_id: i64, started_at: i64, ms: i64, context: Option<&str>) -> R<()> {
        self.with(|c| c.execute("INSERT INTO plays(track_id,started_at,ms,context) VALUES(?,?,?,?)", params![track_id, started_at, ms, context]).map(drop))
    }

    pub fn plays(&self, from: i64, to: i64) -> R<Vec<Play>> {
        self.with(|c| {
            c.prepare("SELECT id,track_id,started_at,ms,context FROM plays WHERE started_at>=? AND started_at<? ORDER BY started_at DESC LIMIT 20000")?
                .query_map([from, to], |r| Ok(Play { id: r.get(0)?, track_id: r.get(1)?, started_at: r.get(2)?, ms: r.get(3)?, context: r.get(4)? }))?
                .collect()
        })
    }

    pub fn clear_plays(&self) -> R<()> {
        self.with(|c| c.execute_batch("DELETE FROM plays; DELETE FROM spotify_plays;"))
    }

    /// Spotify meldet dieselbe Wiedergabe mehrfach, Uhrzeit und Titel machen sie eindeutig.
    pub fn add_spotify_plays(&self, list: &[SpotifyPlay]) -> R<usize> {
        self.with(|c| {
            let tx = c.transaction()?;
            let mut n = 0;
            for p in list {
                n += tx.execute("INSERT OR IGNORE INTO spotify_plays(uri,played_at,ms,data) VALUES(?,?,?,?)", params![p.uri, p.played_at, p.ms, p.data.to_string()])?;
            }
            tx.commit()?;
            Ok(n)
        })
    }

    pub fn spotify_plays(&self, from: i64, to: i64) -> R<Vec<SpotifyPlay>> {
        self.with(|c| {
            c.prepare("SELECT uri,played_at,ms,data FROM spotify_plays WHERE played_at>=? AND played_at<? ORDER BY played_at DESC LIMIT 20000")?
                .query_map([from, to], |r| Ok(SpotifyPlay { uri: r.get(0)?, played_at: r.get(1)?, ms: r.get(2)?, data: serde_json::from_str(&r.get::<_, String>(3)?).unwrap_or_default() }))?
                .collect()
        })
    }

    pub fn clear_spotify_plays(&self) -> R<()> {
        self.with(|c| c.execute("DELETE FROM spotify_plays", []).map(drop))
    }

    /// Schreibt das Protokoll in die Hauptdatei, damit nach dem Beenden alles an einer Stelle liegt.
    pub fn settle(&self) -> R<()> {
        self.with(|c| c.query_row("PRAGMA wal_checkpoint(TRUNCATE)", [], |_| Ok(())))
    }

    /// Entfernt Playlists, die ausschließlich Demostücke enthalten, und leere Reste früherer Demos.
    pub fn delete_demo_playlists(&self, names: &[&str]) -> R<()> {
        self.with(|c| {
            c.execute(
                "DELETE FROM playlists WHERE id IN (SELECT i.playlist_id FROM playlist_items i JOIN tracks t ON t.id=i.track_id GROUP BY i.playlist_id HAVING SUM(t.source<>'demo')=0)",
                [],
            )?;
            for name in names {
                c.execute("DELETE FROM playlists WHERE name=? AND description='' AND id NOT IN (SELECT playlist_id FROM playlist_items)", [name])?;
            }
            Ok(())
        })
    }

    pub fn bookmarks(&self) -> R<Vec<Bookmark>> {
        self.with(|c| {
            c.prepare("SELECT id,track_id,position_ms,note,created_at FROM bookmarks ORDER BY track_id,position_ms")?
                .query_map([], |r| Ok(Bookmark { id: r.get(0)?, track_id: r.get(1)?, position_ms: r.get(2)?, note: r.get(3)?, created_at: r.get(4)? }))?
                .collect()
        })
    }

    pub fn add_bookmark(&self, track_id: i64, ms: i64, note: &str) -> R<()> {
        self.with(|c| c.execute("INSERT INTO bookmarks(track_id,position_ms,note,created_at) VALUES(?,?,?,?)", params![track_id, ms, note, now_ms()]).map(drop))
    }

    pub fn remove_bookmark(&self, id: i64) -> R<()> {
        self.with(|c| c.execute("DELETE FROM bookmarks WHERE id=?", [id]).map(drop))
    }

    pub fn transition(&self, a: i64, b: i64) -> R<Option<Transition>> {
        let s: Option<String> =
            self.with(|c| c.query_row("SELECT spec FROM transitions WHERE a=? AND b=?", [a, b], |r| r.get(0)).optional())?;
        Ok(s.and_then(|s| serde_json::from_str(&s).ok()))
    }

    pub fn set_transition(&self, a: i64, b: i64, t: Option<&Transition>) -> R<()> {
        self.with(|c| match t {
            Some(t) => c
                .execute("INSERT OR REPLACE INTO transitions(a,b,spec) VALUES(?,?,?)", params![a, b, serde_json::to_string(t).unwrap_or_default()])
                .map(drop),
            None => c.execute("DELETE FROM transitions WHERE a=? AND b=?", [a, b]).map(drop),
        })
    }

    pub fn get(&self, key: &str) -> R<Option<String>> {
        self.with(|c| c.query_row("SELECT value FROM kv WHERE key=?", [key], |r| r.get(0)).optional())
    }

    pub fn put(&self, key: &str, value: &str) -> R<()> {
        self.with(|c| c.execute("INSERT OR REPLACE INTO kv(key,value) VALUES(?,?)", [key, value]).map(drop))
    }

    pub fn palette(&self, cover: &str) -> R<Option<String>> {
        self.with(|c| c.query_row("SELECT data FROM palettes WHERE cover=?", [cover], |r| r.get(0)).optional())
    }

    pub fn put_palette(&self, cover: &str, data: &str) -> R<()> {
        self.with(|c| c.execute("INSERT OR REPLACE INTO palettes(cover,data) VALUES(?,?)", [cover, data]).map(drop))
    }

    pub fn covers_in_use(&self) -> R<Vec<String>> {
        self.with(|c| {
            c.prepare("SELECT cover FROM tracks WHERE cover IS NOT NULL UNION SELECT cover FROM feeds WHERE cover IS NOT NULL")?
                .query_map([], |r| r.get(0))?
                .collect()
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn spotify_plays_count_once_and_vanish_with_the_history() {
        let db = Db::memory().unwrap();
        let p = |at| SpotifyPlay { uri: "spotify:track:a".into(), played_at: at, ms: 9, data: serde_json::json!({ "name": "A" }) };
        assert_eq!(db.add_spotify_plays(&[p(5), p(7)]).unwrap(), 2);
        assert_eq!(db.add_spotify_plays(&[p(5), p(9)]).unwrap(), 1);
        let l = db.spotify_plays(0, 9).unwrap();
        assert_eq!(l.iter().map(|x| x.played_at).collect::<Vec<_>>(), [7, 5]);
        assert_eq!(l[0].data["name"], "A");
        db.clear_plays().unwrap();
        assert!(db.spotify_plays(0, 99).unwrap().is_empty());
    }

    #[test]
    fn data_of_older_versions_survives_the_update() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("remixtify.db");
        {
            let c = Connection::open(&path).unwrap();
            c.execute_batch(MIGRATIONS[0]).unwrap();
            c.pragma_update(None, "user_version", 1).unwrap();
            c.execute("INSERT INTO kv VALUES('settings','{\"spotifyId\":\"abc\"}')", []).unwrap();
        }
        let db = Db::open(&path).unwrap();
        assert_eq!(db.get("settings").unwrap().unwrap(), "{\"spotifyId\":\"abc\"}");
        assert!(db.spotify_plays(0, 1).unwrap().is_empty());
        db.put("settings", "neu").unwrap();
        db.settle().unwrap();
        drop(db);
        assert_eq!(Db::open(&path).unwrap().get("settings").unwrap().unwrap(), "neu");
    }

    fn t(uri: &str) -> (Track, i64) {
        (Track { uri: uri.into(), source: "local".into(), kind: "music".into(), title: uri.into(), added_at: 1, ..Default::default() }, 5)
    }

    #[test]
    fn rescan_keeps_likes_and_progress() {
        let db = Db::memory().unwrap();
        db.upsert(&[t("a")]).unwrap();
        let id = db.track_by_uri("a").unwrap().unwrap().id;
        db.set_liked(id, Some(42)).unwrap();
        db.set_progress(id, 900, false).unwrap();
        let mut again = t("a");
        again.0.title = "Neu".into();
        db.upsert(&[again]).unwrap();
        let x = db.track(id).unwrap().unwrap();
        assert_eq!((x.title.as_str(), x.liked_at, x.position_ms), ("Neu", Some(42), 900));
        assert!(db.set_liked(999, None).is_err());
    }

    #[test]
    fn playlist_order_duplicates_and_restore_survive() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("x.db");
        let (pid, before) = {
            let db = Db::open(&path).unwrap();
            db.upsert(&[t("a"), t("b")]).unwrap();
            let lib = db.library().unwrap();
            let (a, b) = (lib.tracks[0].id, lib.tracks[1].id);
            let pid = db.create_playlist("Test", None, &[a, b, a], None).unwrap();
            let mut items = db.library().unwrap().playlists[0].items.clone();
            items.swap(1, 2);
            db.set_playlist_items(pid, &items).unwrap();
            db.set_pins(&[Pin { kind: "playlist".into(), id: pid.to_string() }]).unwrap();
            (pid, items)
        };
        let db = Db::open(&path).unwrap();
        let lib = db.library().unwrap();
        assert_eq!(lib.playlists[0].items, before);
        assert_eq!(lib.pins.len(), 1);
        db.delete_playlist(pid).unwrap();
        assert!(db.library().unwrap().playlists.is_empty() && db.library().unwrap().pins.is_empty());
        db.restore_playlist(&lib.playlists[0]).unwrap();
        assert_eq!(db.library().unwrap().playlists[0].items, before);
    }

    #[test]
    fn removing_a_folder_only_hits_its_own_files() {
        let db = Db::memory().unwrap();
        let s = std::path::MAIN_SEPARATOR;
        db.add_folder("Musik", "auto").unwrap();
        db.upsert(&[t(&format!("Musik{s}x")), t(&format!("Musik2{s}y"))]).unwrap();
        db.remove_folder("Musik").unwrap();
        assert_eq!(db.library().unwrap().tracks.len(), 1);
    }

    #[test]
    fn deleting_a_track_cascades() {
        let db = Db::memory().unwrap();
        db.upsert(&[t("a")]).unwrap();
        let id = db.track_by_uri("a").unwrap().unwrap().id;
        db.create_playlist("P", None, &[id], None).unwrap();
        db.add_play(id, 1, 1000, None).unwrap();
        db.add_bookmark(id, 5, "x").unwrap();
        db.delete_tracks(&[id]).unwrap();
        assert!(db.plays(0, 10).unwrap().is_empty());
        assert!(db.bookmarks().unwrap().is_empty());
        assert!(db.library().unwrap().playlists[0].items.is_empty());
    }
}
