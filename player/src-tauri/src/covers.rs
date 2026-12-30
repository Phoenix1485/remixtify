use crate::{db::Db, palette};
use sha2::{Digest, Sha256};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
};

macro_rules! demo_covers {
    ($($name:literal),*) => { &[$(($name, include_bytes!(concat!("../assets/covers/", $name, ".webp")))),*] };
}

/// Eigene Motive des Demo Providers.
const DEMO: &[(&str, &[u8])] =
    demo_covers!("nachtfahrten", "linie", "mosaik", "duene", "signalrot", "wetterkarte", "bokeh", "formen");

/// So viele fremde Cover bleiben im Arbeitsspeicher, genug für Titel, Warteschlange und Coverreihen.
const GUESTS: usize = 60;

struct Guest {
    id: String,
    url: String,
    data: Vec<u8>,
}

pub struct Covers {
    dir: PathBuf,
    /// Cover von Spotify. Sie landen nie auf der Platte.
    guests: Mutex<Vec<Guest>>,
}

fn guest(id: &str) -> bool {
    id.starts_with("gast-")
}

fn valid(id: &str) -> bool {
    !id.is_empty() && id.len() <= 80 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

impl Covers {
    pub fn new(dir: PathBuf) -> std::io::Result<Self> {
        fs::create_dir_all(&dir)?;
        Ok(Self { dir, guests: Mutex::default() })
    }

    pub fn store(&self, data: &[u8]) -> Option<String> {
        let id: String = Sha256::digest(data)[..12].iter().map(|b| format!("{b:02x}")).collect();
        let path = self.dir.join(&id);
        if !path.exists() {
            image::guess_format(data).ok()?;
            fs::write(&path, data).ok()?;
        }
        Some(id)
    }

    pub fn guest_id(&self, url: &str) -> Option<String> {
        let mut list = self.guests.lock().unwrap();
        let at = list.iter().position(|g| g.url == url)?;
        let hit = list.remove(at);
        let id = hit.id.clone();
        list.push(hit);
        Some(id)
    }

    pub fn add_guest(&self, url: &str, data: Vec<u8>) -> Option<String> {
        image::guess_format(&data).ok()?;
        let id: String = Sha256::digest(&data)[..12].iter().map(|b| format!("{b:02x}")).collect();
        let id = format!("gast-{id}");
        let mut list = self.guests.lock().unwrap();
        list.retain(|g| g.url != url);
        list.push(Guest { id: id.clone(), url: url.into(), data });
        let extra = list.len().saturating_sub(GUESTS);
        list.drain(..extra);
        Some(id)
    }

    fn original(&self, id: &str) -> Option<Vec<u8>> {
        if let Some(name) = id.strip_prefix("demo-") {
            return DEMO.iter().find(|(n, _)| *n == name).map(|(_, d)| d.to_vec());
        }
        if guest(id) {
            return self.guests.lock().unwrap().iter().find(|g| g.id == id).map(|g| g.data.clone());
        }
        fs::read(self.dir.join(id)).ok()
    }

    /// Liefert das Cover in einer der festen Kantenlängen, verkleinerte Fassungen landen auf der Platte.
    pub fn get(&self, id: &str, size: Option<u32>) -> Option<(Vec<u8>, &'static str)> {
        if !valid(id) {
            return None;
        }
        let Some(size) = size.map(|s| [96, 192, 384, 768].into_iter().find(|x| *x >= s).unwrap_or(768)) else {
            let data = self.original(id)?;
            let mime = image::guess_format(&data).ok()?.to_mime_type();
            return Some((data, mime));
        };
        let thumb = self.dir.join(format!("{id}_{size}.jpg"));
        if let Ok(data) = fs::read(&thumb) {
            return Some((data, "image/jpeg"));
        }
        let img = image::load_from_memory(&self.original(id)?).ok()?;
        let small = if img.width().max(img.height()) > size {
            img.resize(size, size, image::imageops::FilterType::CatmullRom)
        } else {
            img
        };
        let mut out = vec![];
        image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, 88).encode_image(&small.to_rgb8()).ok()?;
        if !guest(id) {
            let _ = fs::write(&thumb, &out);
        }
        Some((out, "image/jpeg"))
    }

    /// Farbpalette als JSON, `null` bei Graustufen. Wird je Cover nur einmal berechnet.
    pub fn palette(&self, db: &Db, id: &str) -> Result<Option<palette::Palette>, String> {
        if let Some(s) = db.palette(id)? {
            return serde_json::from_str(&s).map_err(|e| e.to_string());
        }
        let (data, _) = self.get(id, Some(96)).ok_or("Cover nicht gefunden")?;
        let img = image::load_from_memory(&data).map_err(|e| e.to_string())?.to_rgb8();
        let p = palette::extract(&img);
        if !guest(id) {
            db.put_palette(id, &serde_json::to_string(&p).unwrap_or_default())?;
        }
        Ok(p)
    }

    pub fn size(&self) -> u64 {
        dir_size(&self.dir)
    }

    /// Entfernt Vorschaubilder und nicht mehr benutzte Originale.
    pub fn prune(&self, used: &[String]) -> u64 {
        let before = self.size();
        for e in fs::read_dir(&self.dir).into_iter().flatten().flatten() {
            let name = e.file_name().to_string_lossy().to_string();
            if name.ends_with(".jpg") || !used.contains(&name) {
                let _ = fs::remove_file(e.path());
            }
        }
        before.saturating_sub(self.size())
    }
}

pub fn dir_size(dir: &Path) -> u64 {
    walkdir::WalkDir::new(dir)
        .into_iter()
        .flatten()
        .filter_map(|e| e.metadata().ok())
        .filter(|m| m.is_file())
        .map(|m| m.len())
        .sum()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stores_scales_and_rejects_paths() {
        let dir = tempfile::tempdir().unwrap();
        let c = Covers::new(dir.path().into()).unwrap();
        let mut png = vec![];
        image::RgbImage::from_pixel(500, 400, image::Rgb([20, 90, 200]))
            .write_to(&mut std::io::Cursor::new(&mut png), image::ImageFormat::Png)
            .unwrap();
        let id = c.store(&png).unwrap();
        assert_eq!(c.store(&png).unwrap(), id);
        let (small, mime) = c.get(&id, Some(100)).unwrap();
        assert_eq!(mime, "image/jpeg");
        assert_eq!(image::load_from_memory(&small).unwrap().width(), 192);
        assert!(c.get("../secret", None).is_none());
        assert!(c.store(b"kein bild").is_none());
        assert!(c.prune(&[]) > 0 && c.get(&id, None).is_none());
    }

    #[test]
    fn guest_covers_stay_in_memory() {
        let dir = tempfile::tempdir().unwrap();
        let c = Covers::new(dir.path().into()).unwrap();
        let png = |v: u8| {
            let mut out = vec![];
            image::RgbImage::from_pixel(300, 300, image::Rgb([v, 90, 200])).write_to(&mut std::io::Cursor::new(&mut out), image::ImageFormat::Png).unwrap();
            out
        };
        let id = c.add_guest("u0", png(0)).unwrap();
        assert_eq!(c.guest_id("u0").unwrap(), id);
        assert!(c.guest_id("fremd").is_none());
        assert!(c.get(&id, Some(96)).is_some() && c.size() == 0);
        assert!(c.palette(&Db::memory().unwrap(), &id).unwrap().is_some());
        for i in 1..=GUESTS as u8 {
            c.add_guest(&format!("u{i}"), png(i)).unwrap();
        }
        assert!(c.guest_id("u0").is_none() && c.get(&id, None).is_none());
    }

    #[test]
    fn demo_covers_have_palettes() {
        let dir = tempfile::tempdir().unwrap();
        let c = Covers::new(dir.path().into()).unwrap();
        let db = Db::memory().unwrap();
        for (name, _) in DEMO {
            assert!(c.palette(&db, &format!("demo-{name}")).unwrap().is_some(), "{name}");
        }
    }
}
