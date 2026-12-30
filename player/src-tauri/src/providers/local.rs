use crate::{audio::source::read_chapters, covers::Covers, db::Db, model::*};
use lofty::{
    config::WriteOptions,
    file::{AudioFile, TaggedFileExt},
    picture::{MimeType, Picture, PictureType},
    prelude::{Accessor, TagExt},
    tag::{ItemKey, Tag},
};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{
    collections::HashSet,
    fs,
    io::{Read, Seek, SeekFrom},
    path::Path,
};

pub const EXTENSIONS: &[&str] = &["mp3", "flac", "wav", "m4a", "m4b", "aac", "mp4", "ogg", "oga"];

#[derive(Clone, Debug, Serialize, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ScanReport {
    pub found: usize,
    pub added: usize,
    pub updated: usize,
    pub missing: usize,
    pub failed: Vec<String>,
}

pub fn is_audio(p: &Path) -> bool {
    p.extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| EXTENSIONS.contains(&e.to_lowercase().as_str()))
}

fn mtime(m: &fs::Metadata) -> i64 {
    m.modified()
        .ok()
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map_or(0, |d| d.as_millis() as i64)
}

/// Größe plus Anfang und Ende der Datei. Reicht für Duplikate, ohne alles zu lesen.
fn fingerprint(path: &Path, size: u64) -> std::io::Result<String> {
    let mut f = fs::File::open(path)?;
    let mut h = Sha256::new();
    h.update(size.to_le_bytes());
    let mut buf = vec![0; 65536];
    let n = f.read(&mut buf)?;
    h.update(&buf[..n]);
    if size > 131_072 {
        f.seek(SeekFrom::End(-65536))?;
        let n = f.read(&mut buf)?;
        h.update(&buf[..n]);
    }
    Ok(h.finalize()[..12].iter().map(|b| format!("{b:02x}")).collect())
}

fn guess_kind(path: &Path, genre: Option<&str>, folder_kind: &str) -> String {
    if folder_kind != "auto" {
        return folder_kind.into();
    }
    let g = genre.unwrap_or("").to_lowercase();
    let book = path.extension().is_some_and(|e| e.eq_ignore_ascii_case("m4b"));
    if book || ["audiobook", "hörbuch", "hoerbuch", "speech"].iter().any(|k| g.contains(k)) {
        "chapter".into()
    } else if g.contains("podcast") {
        "episode".into()
    } else {
        "music".into()
    }
}

/// „01 - Titel“ oder „Interpret - Titel“ aus dem Dateinamen, wenn Tags fehlen.
fn from_name(path: &Path) -> (Option<String>, String) {
    let stem = path.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
    match stem.split_once(" - ") {
        Some((a, t)) if a.trim().chars().all(|c| c.is_ascii_digit() || c == '.') => (None, t.trim().into()),
        Some((a, t)) => (Some(a.trim().into()), t.trim().into()),
        None => (None, stem),
    }
}

pub fn read_track(path: &Path, covers: &Covers, folder_kind: &str) -> Result<(Track, i64), String> {
    let meta = fs::metadata(path).map_err(|e| e.to_string())?;
    let file = lofty::read_from_path(path).map_err(|e| e.to_string())?;
    let tag: Option<&Tag> = file.primary_tag().or_else(|| file.first_tag());
    let props = file.properties();
    let text = |k: ItemKey| tag.and_then(|t| t.get_string(k)).map(str::trim).filter(|s| !s.is_empty()).map(String::from);
    let (name_artist, name_title) = from_name(path);
    let artist = text(ItemKey::TrackArtist).or(name_artist).unwrap_or_else(|| "Unbekannt".into());
    let album = text(ItemKey::AlbumTitle).unwrap_or_else(|| {
        path.parent().and_then(|p| p.file_name()).map(|s| s.to_string_lossy().to_string()).unwrap_or_default()
    });
    let genre = text(ItemKey::Genre);
    let kind = guess_kind(path, genre.as_deref(), folder_kind);
    let picture = tag.and_then(|t| t.get_picture_type(PictureType::CoverFront).or_else(|| t.pictures().first()));
    let cover = picture.and_then(|p| covers.store(p.data())).or_else(|| {
        let dir = path.parent()?;
        ["cover.jpg", "folder.jpg", "cover.png", "folder.png", "front.jpg"]
            .iter()
            .find_map(|n| fs::read(dir.join(n)).ok())
            .and_then(|d| covers.store(&d))
    });
    let credits = [
        (ItemKey::Composer, "Komposition"),
        (ItemKey::Lyricist, "Text"),
        (ItemKey::Producer, "Produktion"),
        (ItemKey::Performer, "Mitwirkung"),
        (ItemKey::MixEngineer, "Mischung"),
        (ItemKey::Remixer, "Remix"),
        (ItemKey::Conductor, "Leitung"),
        (ItemKey::Label, "Label"),
    ]
    .into_iter()
    .filter_map(|(k, role)| text(k).map(|name| Credit { role: role.into(), name }))
    .collect();
    let chapters = if kind == "music" { vec![] } else { read_chapters(path) };
    let track = Track {
        uri: path.to_string_lossy().to_string(),
        source: "local".into(),
        title: text(ItemKey::TrackTitle).unwrap_or(name_title),
        album_artist: text(ItemKey::AlbumArtist).unwrap_or_else(|| artist.clone()),
        artist,
        album,
        genre,
        year: tag.and_then(|t| t.date()).map(|d| d.year as i32),
        track_no: tag.and_then(|t| t.track()).map(|n| n as i32),
        disc_no: tag.and_then(|t| t.disk()).map(|n| n as i32),
        duration_ms: props.duration().as_millis() as i64,
        cover,
        added_at: now_ms(),
        size: meta.len() as i64,
        fingerprint: fingerprint(path, meta.len()).ok(),
        codec: path.extension().map(|e| e.to_string_lossy().to_uppercase()),
        bitrate: props.audio_bitrate().map(|b| b as i64),
        credits,
        chapters,
        description: text(ItemKey::Description).or_else(|| text(ItemKey::Comment)),
        kind,
        ..Default::default()
    };
    Ok((track, mtime(&meta)))
}

/// Liest einen Ordner ein. Unveränderte Dateien werden übersprungen, verschwundene markiert.
pub fn scan(
    db: &Db,
    covers: &Covers,
    folder: &Folder,
    cancelled: impl Fn() -> bool,
    mut progress: impl FnMut(usize, usize),
) -> Result<ScanReport, String> {
    let root = Path::new(&folder.path);
    if !root.is_dir() {
        return Err(format!("Ordner nicht erreichbar: {}", folder.path));
    }
    let files: Vec<_> = walkdir::WalkDir::new(root)
        .into_iter()
        .filter_map(Result::ok)
        .filter(|e| e.file_type().is_file() && is_audio(e.path()))
        .map(|e| e.into_path())
        .collect();
    let mut report = ScanReport { found: files.len(), ..Default::default() };
    let mut batch = vec![];
    let mut seen = HashSet::new();
    for (i, path) in files.iter().enumerate() {
        if cancelled() {
            break;
        }
        let uri = path.to_string_lossy().to_string();
        seen.insert(uri.clone());
        if i % 20 == 0 {
            progress(i, files.len());
        }
        let known = db.known_file(&uri)?;
        if let (Some((size, time, false)), Ok(m)) = (known, fs::metadata(path))
            && size == m.len() as i64
            && time == mtime(&m)
        {
            continue;
        }
        match read_track(path, covers, &folder.kind) {
            Ok(t) => {
                // Verschobene Dateien behalten Herz, Playlists und Verlauf.
                let moved = if known.is_none() { t.0.fingerprint.as_deref().map(|f| db.moved_from(f)).transpose()?.flatten() } else { None };
                if let Some(id) = moved {
                    db.relink(id, &uri)?;
                }
                if known.is_some() || moved.is_some() { report.updated += 1 } else { report.added += 1 }
                batch.push(t);
            }
            Err(e) => report.failed.push(format!("{uri}: {e}")),
        }
        if batch.len() >= 100 {
            db.upsert(&batch)?;
            batch.clear();
        }
    }
    db.upsert(&batch)?;
    if !cancelled() {
        for (id, uri, missing) in db.local_uris()? {
            let gone = Path::new(&uri).starts_with(root) && !seen.contains(&uri);
            if gone && !missing {
                db.set_missing(id, true)?;
                report.missing += 1;
            }
        }
        db.folder_scanned(&folder.path)?;
    }
    progress(files.len(), files.len());
    Ok(report)
}

/// Änderungen an den Tags. `None` lässt ein Feld unverändert, ein leerer Text entfernt es.
#[derive(serde::Deserialize, Default, Clone, Debug)]
#[serde(rename_all = "camelCase", default)]
pub struct TagPatch {
    pub title: Option<String>,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub album_artist: Option<String>,
    pub genre: Option<String>,
    pub year: Option<String>,
    pub track_no: Option<String>,
    pub disc_no: Option<String>,
}

pub enum CoverEdit {
    Keep,
    Remove,
    Set(Vec<u8>),
}

/// MP3 und M4A kennen nur JPEG und PNG, alles andere wird umgewandelt.
fn picture(data: Vec<u8>) -> Result<Picture, String> {
    let (data, mime) = match image::guess_format(&data) {
        Ok(image::ImageFormat::Jpeg) => (data, MimeType::Jpeg),
        Ok(image::ImageFormat::Png) => (data, MimeType::Png),
        _ => {
            let img = image::load_from_memory(&data).map_err(|_| "Das Bild ist nicht lesbar")?;
            let mut out = vec![];
            image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, 92).encode_image(&img.to_rgb8()).map_err(|e| e.to_string())?;
            (out, MimeType::Jpeg)
        }
    };
    Ok(Picture::unchecked(data).pic_type(PictureType::CoverFront).mime_type(mime).build())
}

/// Schreibt in eine Kopie und tauscht sie erst aus, wenn alles geklappt hat. Bricht etwas ab, bleibt das Original.
pub fn write_tags(path: &Path, patch: &TagPatch, cover: CoverEdit) -> Result<(), String> {
    let ext = path.extension().and_then(|e| e.to_str()).unwrap_or("");
    let copy = path.with_file_name(format!(".remixtify-{}.{ext}", std::process::id()));
    let work = || -> Result<(), String> {
        if fs::metadata(path).map_err(|e| e.to_string())?.permissions().readonly() {
            return Err("Die Datei ist schreibgeschützt".into());
        }
        fs::copy(path, &copy).map_err(|e| format!("Der Ordner lässt sich nicht beschreiben: {e}"))?;
        let mut file = lofty::read_from_path(&copy).map_err(|e| e.to_string())?;
        if file.primary_tag().is_none() {
            // Vorhandene Angaben aus einem älteren Tag-Format ziehen mit um.
            let kind = file.primary_tag_type();
            let mut tag = file.first_tag().cloned().unwrap_or_else(|| Tag::new(kind));
            tag.re_map(kind);
            file.insert_tag(tag);
        }
        let tag = file.primary_tag_mut().ok_or("Dieses Format kann keine Tags speichern")?;
        let mut text = |key: ItemKey, v: &Option<String>| match v.as_deref().map(str::trim) {
            Some("") => tag.remove_key(key),
            Some(v) => drop(tag.insert_text(key, v.into())),
            None => {}
        };
        text(ItemKey::TrackTitle, &patch.title);
        text(ItemKey::TrackArtist, &patch.artist);
        text(ItemKey::AlbumTitle, &patch.album);
        text(ItemKey::AlbumArtist, &patch.album_artist);
        text(ItemKey::Genre, &patch.genre);
        if patch.year.is_some() {
            text(ItemKey::Year, &Some(String::new()));
            text(ItemKey::RecordingDate, &patch.year);
        }
        let number = |v: &Option<String>| match v.as_deref().map(str::trim) {
            Some("") => Ok(Some(None)),
            Some(v) => v.parse::<u32>().map(|n| Some(Some(n))).map_err(|_| format!("„{v}“ ist keine Zahl")),
            None => Ok(None),
        };
        if patch.year.as_deref().is_some_and(|y| !y.trim().is_empty() && !(y.trim().len() == 4 && y.trim().bytes().all(|c| c.is_ascii_digit()))) {
            return Err("Das Jahr hat vier Ziffern".into());
        }
        match number(&patch.track_no)? {
            Some(Some(n)) => tag.set_track(n),
            Some(None) => tag.remove_track(),
            None => {}
        }
        match number(&patch.disc_no)? {
            Some(Some(n)) => tag.set_disk(n),
            Some(None) => tag.remove_disk(),
            None => {}
        }
        if !matches!(cover, CoverEdit::Keep) {
            while !tag.pictures().is_empty() {
                tag.remove_picture(0);
            }
        }
        if let CoverEdit::Set(data) = cover {
            tag.push_picture(picture(data)?);
        }
        tag.save_to_path(&copy, WriteOptions::default()).map_err(|e| format!("Tags nicht geschrieben: {e}"))?;
        fs::rename(&copy, path).map_err(|e| format!("Die Datei ist gerade in Benutzung: {e}"))
    };
    let r = work();
    if r.is_err() {
        let _ = fs::remove_file(&copy);
    }
    r
}

/// Text aus Begleitdatei oder Tag, in dieser Reihenfolge.
pub fn sidecar_lyrics(path: &Path) -> Option<(String, String)> {
    let lrc = path.with_extension("lrc");
    if let Ok(bytes) = fs::read(&lrc) {
        let text = String::from_utf8(bytes).unwrap_or_else(|e| e.into_bytes().iter().map(|b| *b as char).collect());
        return Some((text, "LRC-Datei neben dem Titel".into()));
    }
    let file = lofty::read_from_path(path).ok()?;
    let tag = file.primary_tag().or_else(|| file.first_tag())?;
    let text = tag.get_string(ItemKey::Lyrics).or_else(|| tag.get_string(ItemKey::UnsyncLyrics))?;
    Some((text.to_string(), "Text aus den Dateitags".into()))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Minimale WAV-Datei, 16 Bit mono.
    pub fn wav(path: &Path, seconds: f64, freq: f64) {
        let n = (8000.0 * seconds) as u32;
        let mut b = vec![];
        b.extend(b"RIFF");
        b.extend((36 + n * 2).to_le_bytes());
        b.extend(b"WAVEfmt ");
        b.extend(16u32.to_le_bytes());
        b.extend([1, 0, 1, 0]);
        b.extend(8000u32.to_le_bytes());
        b.extend(16000u32.to_le_bytes());
        b.extend([2, 0, 16, 0]);
        b.extend(b"data");
        b.extend((n * 2).to_le_bytes());
        for i in 0..n {
            let v = ((i as f64 * freq * std::f64::consts::TAU / 8000.0).sin() * 9000.0) as i16;
            b.extend(v.to_le_bytes());
        }
        fs::write(path, b).unwrap();
    }

    #[test]
    fn tags_are_written_and_moved_files_keep_their_place() {
        let dir = tempfile::tempdir().unwrap();
        let (a, b) = (dir.path().join("a.wav"), dir.path().join("sub").join("b.wav"));
        wav(&a, 1.0, 440.0);
        let covers = Covers::new(dir.path().join("covers")).unwrap();
        let mut png = vec![];
        image::RgbImage::from_pixel(40, 40, image::Rgb([20, 90, 200])).write_to(&mut std::io::Cursor::new(&mut png), image::ImageFormat::Png).unwrap();
        let set = |s: &str| Some(s.to_string());
        let patch = TagPatch { title: set("Neu"), artist: set("Mira"), year: set("2024"), track_no: set("7"), genre: set("House"), ..Default::default() };
        write_tags(&a, &patch, CoverEdit::Set(png)).unwrap();
        let t = read_track(&a, &covers, "music").unwrap().0;
        assert_eq!((t.title.as_str(), t.artist.as_str(), t.year, t.track_no, t.genre.as_deref()), ("Neu", "Mira", Some(2024), Some(7), Some("House")));
        assert!(t.cover.is_some());
        write_tags(&a, &TagPatch { genre: set(""), ..Default::default() }, CoverEdit::Remove).unwrap();
        let t = read_track(&a, &covers, "music").unwrap().0;
        assert_eq!((t.title.as_str(), t.genre, t.cover), ("Neu", None, None));
        let before = fs::read(&a).unwrap();
        assert!(write_tags(&a, &TagPatch { title: set("X"), track_no: set("drei"), ..Default::default() }, CoverEdit::Keep).is_err());
        assert!(fs::read(&a).unwrap() == before && fs::read_dir(dir.path()).unwrap().count() == 2);

        let db = Db::memory().unwrap();
        let folder = Folder { path: dir.path().to_string_lossy().into(), kind: "auto".into(), scanned_at: None };
        scan(&db, &covers, &folder, || false, |_, _| {}).unwrap();
        let id = db.library().unwrap().tracks[0].id;
        db.set_liked(id, Some(3)).unwrap();
        fs::create_dir(dir.path().join("sub")).unwrap();
        fs::rename(&a, &b).unwrap();
        scan(&db, &covers, &folder, || false, |_, _| {}).unwrap();
        let all = db.library().unwrap().tracks;
        assert_eq!((all.len(), all[0].id, all[0].liked_at, all[0].missing), (1, id, Some(3), false));
        assert!(all[0].uri.ends_with("b.wav"));
    }

    #[test]
    fn scan_finds_changes_and_missing_files() {
        let dir = tempfile::tempdir().unwrap();
        let music = dir.path().join("Musik");
        fs::create_dir_all(music.join("Album")).unwrap();
        wav(&music.join("Album/01 - Eins.wav"), 0.5, 200.0);
        wav(&music.join("Album/Kontor - Zwei.wav"), 0.5, 300.0);
        fs::write(music.join("Album/03 - Kaputt.mp3"), b"kein audio").unwrap();
        fs::write(music.join("notiz.txt"), b"x").unwrap();
        fs::copy(music.join("Album/01 - Eins.wav"), music.join("Album/01 - Kopie.wav")).unwrap();
        let db = Db::memory().unwrap();
        let covers = Covers::new(dir.path().join("covers")).unwrap();
        let folder = Folder { path: music.to_string_lossy().into(), kind: "auto".into(), scanned_at: None };
        db.add_folder(&folder.path, "auto").unwrap();
        let r = scan(&db, &covers, &folder, || false, |_, _| {}).unwrap();
        assert_eq!((r.found, r.added), (4, 3));
        assert_eq!(r.failed.len(), 1);
        let lib = db.library().unwrap();
        let zwei = lib.tracks.iter().find(|t| t.title == "Zwei").unwrap();
        assert_eq!((zwei.artist.as_str(), zwei.album.as_str()), ("Kontor", "Album"));
        let prints: Vec<_> = lib.tracks.iter().filter(|t| t.title != "Zwei").map(|t| t.fingerprint.clone()).collect();
        assert_eq!(prints[0], prints[1]);

        let r = scan(&db, &covers, &folder, || false, |_, _| {}).unwrap();
        assert_eq!((r.added, r.updated, r.missing), (0, 0, 0));
        fs::rename(music.join("Album/Kontor - Zwei.wav"), dir.path().join("weg.wav")).unwrap();
        let r = scan(&db, &covers, &folder, || false, |_, _| {}).unwrap();
        assert_eq!(r.missing, 1);
        let moved = dir.path().join("weg.wav");
        db.relink(zwei.id, &moved.to_string_lossy()).unwrap();
        assert!(!db.track(zwei.id).unwrap().unwrap().missing);
    }

    #[test]
    fn unreachable_folder_does_not_mark_tracks_missing() {
        let dir = tempfile::tempdir().unwrap();
        let db = Db::memory().unwrap();
        let covers = Covers::new(dir.path().join("c")).unwrap();
        let folder = Folder { path: dir.path().join("abgezogen").to_string_lossy().into(), kind: "auto".into(), scanned_at: None };
        assert!(scan(&db, &covers, &folder, || false, |_, _| {}).is_err());
    }

    #[test]
    fn kinds_follow_genre_extension_and_folder() {
        let p = Path::new("a.mp3");
        assert_eq!(guess_kind(p, Some("Podcast"), "auto"), "episode");
        assert_eq!(guess_kind(p, Some("Hörbuch"), "auto"), "chapter");
        assert_eq!(guess_kind(Path::new("a.M4B"), None, "auto"), "chapter");
        assert_eq!(guess_kind(p, Some("Podcast"), "music"), "music");
        assert_eq!(guess_kind(p, None, "auto"), "music");
    }

    #[test]
    fn file_source_reads_and_seeks_wav() {
        use crate::audio::source::{FileSource, Source};
        let dir = tempfile::tempdir().unwrap();
        let p = dir.path().join("t.wav");
        wav(&p, 2.0, 250.0);
        let mut s = FileSource::open(&p).unwrap();
        assert!((s.duration() - 2.0).abs() < 0.01);
        let mut all = vec![[0.0; 2]; 20000];
        assert_eq!(s.read(&mut all), 16000);
        s.seek(1.25).unwrap();
        let mut part = vec![[0.0; 2]; 100];
        s.read(&mut part);
        assert_eq!(part[..], all[10000..10100]);
    }
}
