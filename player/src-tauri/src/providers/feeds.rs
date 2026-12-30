use crate::{covers::Covers, db::Db, model::*};
use quick_xml::{Reader, events::Event};
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::{Read, Write},
    path::{Path, PathBuf},
    time::Duration,
};

const AGENT: &str = "Mozilla/5.0 (compatible; Podcast client)";

pub fn agent() -> ureq::Agent {
    ureq::Agent::config_builder()
        .timeout_connect(Some(Duration::from_secs(10)))
        .timeout_recv_response(Some(Duration::from_secs(20)))
        .user_agent(AGENT)
        .build()
        .into()
}

#[derive(Debug, Default, PartialEq)]
pub struct Parsed {
    pub title: String,
    pub author: String,
    pub description: String,
    pub image: Option<String>,
    pub episodes: Vec<Episode>,
}

#[derive(Debug, Default, PartialEq, Clone)]
pub struct Episode {
    pub title: String,
    pub url: String,
    pub guid: String,
    pub description: String,
    pub duration_ms: i64,
    pub published_at: Option<i64>,
}

fn strip_html(s: &str) -> String {
    let mut out = String::new();
    let mut tag = false;
    for c in s.chars() {
        match c {
            '<' => tag = true,
            '>' => tag = false,
            c if !tag => out.push(c),
            _ => {}
        }
    }
    let out = out.replace("&nbsp;", " ").replace("&amp;", "&").replace("&quot;", "\"").replace("&#39;", "'");
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn duration(s: &str) -> i64 {
    s.split(':').try_fold(0f64, |a, p| p.trim().parse::<f64>().map(|v| a * 60.0 + v)).map_or(0, |v| (v * 1000.0) as i64)
}

/// RFC 2822, ohne Zusatzabhängigkeit: `Tue, 03 Mar 2026 06:00:00 +0100`.
pub fn date(s: &str) -> Option<i64> {
    let s = s.split_once(',').map_or(s, |v| v.1);
    let p: Vec<&str> = s.split_whitespace().collect();
    let day: i64 = p.first()?.parse().ok()?;
    let month = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
        .iter()
        .position(|m| p.get(1).is_some_and(|x| x.to_lowercase().starts_with(m)))? as i64
        + 1;
    let year: i64 = p.get(2)?.parse().ok()?;
    let mut t = p.get(3)?.split(':').map(|v| v.parse::<i64>().unwrap_or(0));
    let (h, m, sec) = (t.next()?, t.next().unwrap_or(0), t.next().unwrap_or(0));
    let zone = p.get(4).copied().unwrap_or("GMT");
    let offset = zone.get(1..5).and_then(|z| z.parse::<i64>().ok()).map_or(0, |z| {
        (z / 100 * 60 + z % 100) * if zone.starts_with('-') { -1 } else { 1 }
    });
    let y = if month <= 2 { year - 1 } else { year };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let doy = (153 * (month + if month > 2 { -3 } else { 9 }) + 2) / 5 + day - 1;
    let days = era * 146_097 + yoe * 365 + yoe / 4 - yoe / 100 + doy - 719_468;
    Some((((days * 24 + h) * 60 + m - offset) * 60 + sec) * 1000)
}

pub fn parse(xml: &str) -> Result<Parsed, String> {
    let mut r = Reader::from_str(xml);
    let mut out = Parsed::default();
    let mut item: Option<Episode> = None;
    let mut path: Vec<String> = vec![];
    let mut text = String::new();
    let mut rss = false;
    loop {
        match r.read_event().map_err(|e| format!("Feed ist kein gültiges XML: {e}"))? {
            Event::Start(e) | Event::Empty(e) if e.name().as_ref() == b"enclosure" || e.name().as_ref() == b"itunes:image" => {
                let attr = |k: &[u8]| {
                    e.attributes().flatten().find(|a| a.key.as_ref() == k).and_then(|a| a.unescape_value().ok()).map(|v| v.to_string())
                };
                if e.name().as_ref() == b"enclosure" {
                    if let (Some(i), Some(url)) = (&mut item, attr(b"url")) {
                        i.url = url;
                    }
                } else if item.is_none() {
                    out.image = attr(b"href").or(out.image.take());
                }
            }
            Event::Start(e) => {
                let name = String::from_utf8_lossy(e.name().as_ref()).to_string();
                rss |= name == "rss" || name == "rdf:RDF";
                if name == "item" {
                    item = Some(Episode::default());
                }
                path.push(name);
                text.clear();
            }
            Event::Text(t) => text += &t.decode().unwrap_or_default(),
            Event::CData(t) => text += &String::from_utf8_lossy(&t),
            Event::GeneralRef(g) => {
                let name = String::from_utf8_lossy(&g).to_string();
                match g.resolve_char_ref() {
                    Ok(Some(c)) => text.push(c),
                    _ => text += quick_xml::escape::resolve_predefined_entity(&name).unwrap_or(""),
                }
            }
            Event::End(e) => {
                let name = String::from_utf8_lossy(e.name().as_ref()).to_string();
                if path.last() != Some(&name) {
                    continue;
                }
                path.pop();
                let parent = path.last().map(String::as_str);
                let value = text.trim().to_string();
                text.clear();
                if name == "item" {
                    if let Some(mut i) = item.take().filter(|i| i.url.starts_with("http")) {
                        if i.guid.is_empty() {
                            i.guid = i.url.clone();
                        }
                        out.episodes.push(i);
                    }
                } else if let (Some(i), Some("item")) = (&mut item, parent) {
                    match name.as_str() {
                        "title" => i.title = strip_html(&value),
                        "guid" => i.guid = value,
                        "description" | "itunes:summary" if i.description.is_empty() => i.description = strip_html(&value),
                        "itunes:duration" => i.duration_ms = duration(&value),
                        "pubDate" => i.published_at = date(&value),
                        _ => {}
                    }
                } else if parent == Some("channel") {
                    match name.as_str() {
                        "title" => out.title = strip_html(&value),
                        "itunes:author" => out.author = value,
                        "description" => out.description = strip_html(&value),
                        _ => {}
                    }
                } else if parent == Some("image") && name == "url" && out.image.is_none() {
                    out.image = Some(value);
                }
            }
            Event::Eof => break,
            _ => {}
        }
    }
    if !rss || out.title.is_empty() {
        return Err("Unter dieser Adresse liegt kein Podcast-Feed".into());
    }
    Ok(out)
}

pub fn subscribe(db: &Db, covers: &Covers, url: &str) -> Result<i64, String> {
    let parsed_url = url::Url::parse(url).map_err(|_| "Ungültige Adresse")?;
    if !matches!(parsed_url.scheme(), "http" | "https") {
        return Err("Nur http- und https-Adressen sind möglich".into());
    }
    let xml = agent()
        .get(url)
        .call()
        .map_err(|e| format!("Feed nicht erreichbar: {e}"))?
        .body_mut()
        .with_config()
        .limit(20 * 1024 * 1024)
        .lossy_utf8(true)
        .read_to_string()
        .map_err(|e| e.to_string())?;
    let p = parse(&xml)?;
    let cover = p
        .image
        .as_deref()
        .and_then(|u| agent().get(u).call().ok())
        .and_then(|mut r| r.body_mut().with_config().limit(10 * 1024 * 1024).read_to_vec().ok())
        .and_then(|d| covers.store(&d));
    store(db, url, p, cover)
}

fn store(db: &Db, url: &str, p: Parsed, cover: Option<String>) -> Result<i64, String> {
    let id = db.save_feed(&Feed {
        id: 0,
        url: url.into(),
        title: p.title.clone(),
        author: p.author.clone(),
        description: p.description,
        cover: cover.clone(),
        updated_at: now_ms(),
    })?;
    let items: Vec<(Track, i64)> = p
        .episodes
        .into_iter()
        .map(|e| {
            let t = Track {
                uri: e.url,
                source: "feed".into(),
                kind: "episode".into(),
                title: e.title,
                artist: if p.author.is_empty() { p.title.clone() } else { p.author.clone() },
                album: p.title.clone(),
                album_artist: p.author.clone(),
                duration_ms: e.duration_ms,
                cover: cover.clone(),
                added_at: now_ms(),
                fingerprint: Some(e.guid),
                description: Some(e.description),
                published_at: e.published_at,
                feed_id: Some(id),
                ..Default::default()
            };
            (t, 0)
        })
        .collect();
    db.upsert(&items)?;
    Ok(id)
}

pub fn cache_path(dir: &Path, url: &str) -> PathBuf {
    let name: String = Sha256::digest(url.as_bytes())[..12].iter().map(|b| format!("{b:02x}")).collect();
    let clean = url.split(['?', '#']).next().unwrap_or("");
    let ext = Path::new(clean).extension().and_then(|e| e.to_str()).filter(|e| e.len() <= 4).unwrap_or("mp3");
    dir.join(format!("{name}.{ext}"))
}

/// Lädt eine Folge vollständig, danach läuft sie wie eine lokale Datei.
pub fn download(dir: &Path, url: &str, mut progress: impl FnMut(u64, Option<u64>)) -> Result<PathBuf, String> {
    let target = cache_path(dir, url);
    if target.exists() {
        return Ok(target);
    }
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let mut res = agent().get(url).call().map_err(|e| format!("Folge nicht erreichbar: {e}"))?;
    let total = res.body().content_length();
    let part = target.with_extension("part");
    let mut file = fs::File::create(&part).map_err(|e| e.to_string())?;
    let mut reader = res.body_mut().with_config().limit(2 * 1024 * 1024 * 1024).reader();
    let mut buf = vec![0; 256 * 1024];
    let mut done = 0;
    loop {
        let n = reader.read(&mut buf).map_err(|e| format!("Download abgebrochen: {e}"))?;
        if n == 0 {
            break;
        }
        file.write_all(&buf[..n]).map_err(|e| e.to_string())?;
        done += n as u64;
        progress(done, total);
    }
    drop(file);
    fs::rename(&part, &target).map_err(|e| e.to_string())?;
    Ok(target)
}

#[cfg(test)]
mod tests {
    use super::*;

    const FEED: &str = r#"<?xml version="1.0"?><rss xmlns:itunes="x"><channel><title>Hafen &amp; Stadt</title>
      <itunes:author>Studio</itunes:author><description><![CDATA[<p>Über <b>Wasser</b></p>]]></description>
      <itunes:image href="https://example.org/c.jpg"/>
      <item><title>Folge 1</title><guid>g1</guid><enclosure url="https://example.org/1.mp3?a=1&amp;b=2" type="audio/mpeg"/>
        <itunes:duration>1:02:03</itunes:duration><pubDate>Tue, 03 Mar 2026 06:00:00 +0100</pubDate></item>
      <item><title>Ohne Ton</title></item></channel></rss>"#;

    #[test]
    fn parses_feed() {
        let p = parse(FEED).unwrap();
        assert_eq!((p.title.as_str(), p.author.as_str(), p.description.as_str()), ("Hafen & Stadt", "Studio", "Über Wasser"));
        assert_eq!(p.image.as_deref(), Some("https://example.org/c.jpg"));
        assert_eq!(p.episodes.len(), 1);
        let e = &p.episodes[0];
        assert_eq!((e.url.as_str(), e.duration_ms), ("https://example.org/1.mp3?a=1&b=2", 3_723_000));
        assert_eq!(e.published_at, Some(1_772_514_000_000));
    }

    #[test]
    fn rejects_html() {
        assert!(parse("<html><body>Hallo</body></html>").is_err());
        assert!(parse("").is_err());
    }

    #[test]
    fn refresh_keeps_episode_progress() {
        let db = Db::memory().unwrap();
        store(&db, "https://x/f", parse(FEED).unwrap(), None).unwrap();
        let id = db.library().unwrap().tracks[0].id;
        db.set_progress(id, 5000, false).unwrap();
        store(&db, "https://x/f", parse(FEED).unwrap(), None).unwrap();
        let l = db.library().unwrap();
        assert_eq!((l.tracks.len(), l.tracks[0].position_ms), (1, 5000));
        db.remove_feed(l.feeds[0].id).unwrap();
        assert!(db.library().unwrap().tracks.is_empty());
    }

    #[test]
    fn cache_name_has_clean_extension() {
        let p = cache_path(Path::new("x"), "https://a/b.m4a?token=1.2");
        assert_eq!(p.extension().unwrap(), "m4a");
    }
}
