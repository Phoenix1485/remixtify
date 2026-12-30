use crate::{audio::synth::TRACKS, db::Db, model::*};

const PLAYLISTS: [&str; 3] = ["Heimweg", "Küchenradio", "Nach Mitternacht"];

/// Nimmt Stücke und ihre Playlists wieder heraus.
pub fn remove(db: &Db) -> Result<(), String> {
    db.delete_demo_playlists(&PLAYLISTS)?;
    db.delete_source("demo")
}

/// Frühere Versionen ließen beim Ausschalten leere Playlists zurück.
pub fn tidy(db: &Db) -> Result<(), String> {
    if db.track_by_uri("demo:nachtfaehre")?.is_none() { db.delete_demo_playlists(&PLAYLISTS) } else { Ok(()) }
}

/// Legt die Demobibliothek an. Vorhandene Einträge behalten Favoriten und Verlauf.
pub fn install(db: &Db) -> Result<(), String> {
    let fresh = db.track_by_uri("demo:nachtfaehre")?.is_none();
    let now = now_ms();
    let items: Vec<(Track, i64)> = TRACKS
        .iter()
        .enumerate()
        .map(|(i, t)| {
            let track = Track {
                uri: format!("demo:{}", t.key),
                source: "demo".into(),
                kind: "music".into(),
                title: t.title.into(),
                artist: t.artist.into(),
                album: t.album.into(),
                album_artist: t.artist.into(),
                genre: Some(t.genre.into()),
                year: Some(t.year),
                track_no: Some(t.track_no),
                disc_no: Some(1),
                duration_ms: (t.duration() * 1000.0) as i64,
                cover: t.cover.map(|c| format!("demo-{c}")),
                added_at: now - i as i64 * 1000,
                codec: Some("Synthese".into()),
                fingerprint: Some(format!("demo-{}", t.key)),
                credits: vec![Credit { role: "Klangerzeugung".into(), name: "Remixtify Demo Provider".into() }],
                ..Default::default()
            };
            (track, 0)
        })
        .collect();
    db.upsert(&items)?;
    if fresh {
        let id = |key: &str| db.track_by_uri(&format!("demo:{key}")).ok().flatten().map(|t| t.id);
        let ids = |keys: &[&str]| keys.iter().filter_map(|k| id(k)).collect::<Vec<_>>();
        db.create_playlist(PLAYLISTS[0], None, &ids(&["nachtfaehre", "bokeh", "ocker", "letzte-linie"]), None)?;
        db.create_playlist(PLAYLISTS[1], None, &ids(&["kiosk", "formen", "fuge", "scherbenlicht", "ocker"]), None)?;
        let night = db.create_playlist(PLAYLISTS[2], None, &ids(&["signalrot", "tiefdruck", "funkloch", "glashaus", "nachtfaehre"]), None)?;
        for (i, k) in ["nachtfaehre", "scherbenlicht", "ocker", "signalrot", "bokeh"].iter().enumerate() {
            if let Some(t) = id(k) {
                db.set_liked(t, Some(now - i as i64 * 60_000))?;
            }
        }
        let mut pins = db.library()?.pins;
        pins.push(Pin { kind: "playlist".into(), id: night.to_string() });
        db.set_pins(&pins)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn removing_takes_the_playlists_but_not_own_ones() {
        let db = Db::memory().unwrap();
        db.create_playlist("Eigene", None, &[], None).unwrap();
        for _ in 0..3 {
            install(&db).unwrap();
            remove(&db).unwrap();
        }
        db.create_playlist("Heimweg", None, &[], None).unwrap();
        tidy(&db).unwrap();
        let l = db.library().unwrap();
        assert!(l.tracks.is_empty());
        assert_eq!(l.playlists.iter().map(|p| p.name.as_str()).collect::<Vec<_>>(), ["Eigene"]);
    }

    #[test]
    fn install_twice_keeps_one_copy() {
        let db = Db::memory().unwrap();
        install(&db).unwrap();
        install(&db).unwrap();
        let l = db.library().unwrap();
        assert_eq!(l.tracks.len(), TRACKS.len());
        assert_eq!(l.playlists.len(), 3);
        assert_eq!(l.tracks.iter().filter(|t| t.cover.is_none()).count(), 1);
    }
}
