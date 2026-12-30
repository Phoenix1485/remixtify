//! Songtexte aus der freien Datenbank LRCLIB. Gesendet werden nur Interpret, Titel, Album und Dauer.
use crate::{
    db::Db,
    lyrics::{self, Line, Lyrics, Word},
};
use serde::Deserialize;
use std::time::Duration;

const SOURCE: &str = "LRCLIB";
/// Weicht die Dauer stärker ab, ist es eine andere Fassung und die Zeitmarken passen nicht.
const TOLERANCE: f64 = 3.0;
/// Abstand zwischen zwei Anfragen, wie ihn die Datenbank erbittet.
const PAUSE: Duration = Duration::from_millis(200);

#[derive(Deserialize, Default, Debug)]
#[serde(rename_all = "camelCase", default)]
struct Record {
    track_name: String,
    artist_name: String,
    duration: f64,
    instrumental: bool,
    plain_lyrics: Option<String>,
    synced_lyrics: Option<String>,
    lyricsfile: Option<String>,
}

pub struct Wanted<'a> {
    pub artists: &'a [String],
    pub title: &'a str,
    pub album: &'a str,
    pub seconds: f64,
}

impl Wanted<'_> {
    fn key(&self) -> String {
        format!("lrc:{}|{}|{}", self.artists.first().map_or(String::new(), |a| a.to_lowercase()), self.title.to_lowercase(), self.seconds.round())
    }
}

/// Im Test fragt die App nur den Gegenserver aus `REMIXTIFY_LYRICS`, ohne ihn gar nichts.
fn base() -> Option<String> {
    if crate::windows::testing() { std::env::var("REMIXTIFY_LYRICS").ok() } else { Some("https://lrclib.net".into()) }
}

pub fn find(db: &Db, w: &Wanted) -> Result<Option<Lyrics>, String> {
    if let Some(l) = db.get(&w.key())?.and_then(|s| serde_json::from_str(&s).ok()) {
        return Ok(Some(l));
    }
    let Some(base) = base() else { return Ok(None) };
    let found = fetch(&base, w)?;
    if let Some(l) = &found {
        db.put(&w.key(), &serde_json::to_string(l).unwrap_or_default())?;
    }
    Ok(found)
}

/// Fragt vom Genauen zum Ungefähren und hört auf, sobald ein Text mit passenden Zeitmarken da ist.
fn fetch(base: &str, w: &Wanted) -> Result<Option<Lyrics>, String> {
    let secs = w.seconds.round().to_string();
    let first = w.artists.first().map_or("", String::as_str);
    let exact = get::<Record>(base, "get", &[("artist_name", first), ("track_name", w.title), ("album_name", w.album), ("duration", &secs)])?;
    if exact.as_ref().is_some_and(|r| r.instrumental) {
        return Ok(None);
    }
    let mut found: Vec<Record> = exact.into_iter().collect();
    let (title, root) = (plain_title(w.title), root_title(w.title));
    let (free, loose) = (format!("{title} {first}"), format!("{root} {first}"));
    let mut asks: Vec<Vec<(&str, &str)>> = vec![vec![("artist_name", first), ("track_name", title)], vec![("track_name", title)], vec![("q", &free)]];
    // Bei Remixen und Gemeinschaftstiteln steht oft ein anderer der Interpreten vorn.
    asks.extend(w.artists.iter().skip(1).take(3).map(|a| vec![("artist_name", a.as_str()), ("track_name", root)]));
    if root != title {
        asks.push(vec![("track_name", root)]);
        asks.push(vec![("q", &loose)]);
    }
    // Die Datenbank hält „ß“ und „ss“ für verschieden.
    let other = other_spelling(root);
    if let Some(o) = &other {
        asks.push(vec![("track_name", o)]);
    }
    for ask in asks {
        if let Some(l) = best(&found, w, true) {
            return Ok(Some(l));
        }
        std::thread::sleep(PAUSE);
        let list = get::<Vec<Record>>(base, "search", &ask)?.unwrap_or_default();
        found.extend(list.into_iter().filter(|r| !r.instrumental && matches(r, w)));
    }
    Ok(best(&found, w, true).or_else(|| best(&found, w, false)))
}

/// Buchstaben und Ziffern ohne Akzente, damit „Weißer Hai“ und „WEISSER HAI“ gleich sind.
fn plain(s: &str) -> String {
    let mut out = String::new();
    for c in s.to_lowercase().chars() {
        match c {
            'ß' => out.push_str("ss"),
            'æ' => out.push_str("ae"),
            'ä' | 'à' | 'á' | 'â' | 'ã' | 'å' => out.push('a'),
            'é' | 'è' | 'ê' | 'ë' => out.push('e'),
            'í' | 'ì' | 'î' | 'ï' => out.push('i'),
            'ö' | 'ó' | 'ò' | 'ô' | 'õ' | 'ø' => out.push('o'),
            'ü' | 'ú' | 'ù' | 'û' => out.push('u'),
            'ç' => out.push('c'),
            'ñ' => out.push('n'),
            c if c.is_alphanumeric() => out.push(c),
            _ => {}
        }
    }
    out
}

/// Der Titel muss vorkommen und mindestens ein Interpret übereinstimmen.
fn matches(r: &Record, w: &Wanted) -> bool {
    let (name, root, by) = (plain(&r.track_name), plain(root_title(w.title)), plain(&r.artist_name));
    let known = |a: &String| {
        let a = plain(a);
        a.len() > 1 && by.len() > 1 && (by.contains(&a) || a.contains(&by))
    };
    !root.is_empty() && name.contains(&root) && w.artists.iter().any(known)
}

/// `timed` lässt nur Texte zu, deren Zeitmarken zur Dauer des Titels passen.
fn best(found: &[Record], w: &Wanted, timed: bool) -> Option<Lyrics> {
    let all: Vec<Lyrics> = found.iter().filter_map(|r| convert(r, w.seconds)).collect();
    if timed {
        return all.iter().find(|l| l.word_synced).or_else(|| all.iter().find(|l| l.synced)).cloned();
    }
    // Die gleiche Fassung geht vor, danach irgendeine andere mit demselben Text.
    let same = found.iter().filter(|r| plain(&r.track_name) == plain(w.title)).find_map(|r| convert(r, w.seconds));
    same.or_else(|| all.into_iter().next().map(|l| Lyrics { source: "LRCLIB, andere Fassung".into(), ..l }))
}

fn get<T: serde::de::DeserializeOwned>(base: &str, what: &str, query: &[(&str, &str)]) -> Result<Option<T>, String> {
    let q = url::form_urlencoded::Serializer::new(String::new()).extend_pairs(query.iter().filter(|(_, v)| !v.is_empty())).finish();
    let agent: ureq::Agent = ureq::Agent::config_builder()
        .timeout_global(Some(Duration::from_secs(15)))
        .user_agent("Desktop music player/2.0")
        .http_status_as_error(false)
        .build()
        .into();
    let res = agent.get(format!("{base}/api/{what}?{q}")).call().map_err(|e| format!("Songtexte nicht erreichbar: {e}"))?;
    match res.status().as_u16() {
        200 => res.into_body().read_json().map(Some).map_err(|e| e.to_string()),
        400 | 404 => Ok(None),
        c => Err(format!("Songtexte nicht erreichbar, Antwort {c}")),
    }
}

/// Zusätze wie „(feat. …)“ oder „- Remastered 2011“ stehen in der Datenbank oft nicht im Titel.
fn plain_title(t: &str) -> &str {
    let low = t.to_ascii_lowercase();
    let cut = [" (feat", " (with ", " [feat", " feat. ", " - remaster", " (remaster", " - single version", " - radio edit"].iter().filter_map(|m| low.find(m));
    t[..cut.min().unwrap_or(t.len())].trim()
}

/// Titel ohne jede Angabe zur Fassung.
fn root_title(t: &str) -> &str {
    let cut = [" - ", " (", " ["].iter().filter_map(|m| t.find(m)).min();
    t[..cut.unwrap_or(t.len())].trim()
}

fn other_spelling(t: &str) -> Option<String> {
    let low = t.to_lowercase();
    if low.contains('ß') { Some(low.replace('ß', "ss")) } else { low.contains("ss").then(|| low.replace("ss", "ß")) }
}

fn convert(r: &Record, seconds: f64) -> Option<Lyrics> {
    if (r.duration - seconds).abs() <= TOLERANCE {
        if let Some(l) = r.lyricsfile.as_deref().and_then(words) {
            return Some(l);
        }
        if let Some(l) = r.synced_lyrics.as_deref().map(|s| lyrics::parse(s, SOURCE)).filter(|l| !l.lines.is_empty()) {
            return Some(l);
        }
    }
    r.plain_lyrics.as_deref().map(|s| lyrics::parse(s, SOURCE)).filter(|l| !l.lines.is_empty())
}

fn scalar(s: &str) -> String {
    if s.starts_with('"') {
        return serde_json::from_str(s).unwrap_or_else(|_| s.trim_matches('"').to_string());
    }
    s.strip_prefix('\'').and_then(|x| x.strip_suffix('\'')).map_or_else(|| s.to_string(), |x| x.replace("''", "'"))
}

/// Liest aus dem Lyricsfile nur den Block `lines` mit seinen Wortzeiten.
fn words(file: &str) -> Option<Lyrics> {
    let mut lines: Vec<Line> = vec![];
    let mut inside = false;
    for raw in file.lines() {
        let row = raw.trim_start();
        let depth = raw.len() - row.len();
        if depth == 0 && !row.starts_with('-') {
            inside = row.starts_with("lines:");
            continue;
        }
        if !inside {
            continue;
        }
        let (item, row) = row.strip_prefix("- ").map_or((false, row), |r| (true, r));
        let Some((name, value)) = row.split_once(':') else { continue };
        let (value, ms) = (value.trim(), value.trim().parse::<i64>().ok());
        let word = if item { depth > 0 } else { depth > 2 };
        match (word, name) {
            (false, "text") => lines.push(Line { start_ms: 0, end_ms: 0, text: scalar(value).trim().into(), words: vec![], translation: None, voice: 0 }),
            (false, "start_ms") => lines.last_mut()?.start_ms = ms?,
            (false, "end_ms") => lines.last_mut()?.end_ms = ms?,
            (true, "text") => lines.last_mut()?.words.push(Word { start_ms: 0, end_ms: 0, text: scalar(value).trim().into() }),
            (true, "start_ms") => lines.last_mut()?.words.last_mut()?.start_ms = ms?,
            (true, "end_ms") => lines.last_mut()?.words.last_mut()?.end_ms = ms?,
            _ => {}
        }
    }
    lines.retain(|l| !l.text.is_empty());
    for l in &mut lines {
        l.words.retain(|w| !w.text.is_empty());
    }
    // Zweitstimmen stehen im Dokument teils nach der Zeile, die sie überlappen.
    lines.sort_by_key(|l| l.start_ms);
    lines.iter().any(|l| !l.words.is_empty()).then(|| Lyrics { synced: true, word_synced: true, source: SOURCE.into(), lines })
}

#[cfg(test)]
mod tests {
    use super::*;

    const FILE: &str = "version: \"1.0\"\nmetadata:\n  title: X\n  duration_ms: 9000\nlines:\n- text: \"Hallo \\\"Welt\\\"\"\n  start_ms: 1000\n  end_ms: 2500\n  words:\n  - text: \"Hallo \"\n    start_ms: 1000\n    end_ms: 1500\n  - text: \"\\\"Welt\\\"\"\n    start_ms: 1500\n    end_ms: 2500\n- text: 'Geht''s'\n  start_ms: 3000\n  end_ms: 4000\nplain: |\n  Hallo: x\n";

    #[test]
    fn reads_word_times() {
        let l = words(FILE).unwrap();
        assert_eq!(l.lines.len(), 2);
        assert_eq!(l.lines[0].text, "Hallo \"Welt\"");
        assert_eq!(l.lines[0].words[1], Word { start_ms: 1500, end_ms: 2500, text: "\"Welt\"".into() });
        assert_eq!((l.lines[1].text.as_str(), l.lines[1].start_ms), ("Geht's", 3000));
        let swapped = words("lines:\n- text: b\n  start_ms: 9\n  words:\n  - text: b\n    start_ms: 9\n- text: a\n  start_ms: 1\n").unwrap();
        assert_eq!(swapped.lines[0].text, "a");
        assert!(words("lines:\n- text: a\n  start_ms: 1\n").is_none());
    }

    #[test]
    fn other_versions_lose_their_time_marks() {
        let r = Record { duration: 180.0, synced_lyrics: Some("[00:01.00]Eins".into()), plain_lyrics: Some("Eins".into()), ..Default::default() };
        assert!(convert(&r, 181.5).unwrap().synced);
        assert!(!convert(&r, 200.0).unwrap().synced);
    }

    #[test]
    fn spelling_and_order_of_artists_do_not_matter() {
        let artists = ["LOCO ERNO".to_string(), "TekkSchuster".into()];
        let w = Wanted { artists: &artists, title: "WEISSER HAI - Dr Donk Remix", album: "", seconds: 158.0 };
        let r = |track: &str, by: &str| Record { track_name: track.into(), artist_name: by.into(), ..Default::default() };
        assert!(matches(&r("Weißer Hai (TekkSchuster Remix)", "TekkSchuster"), &w));
        assert!(matches(&r("Weisser Hai", "Loco Erno & Freunde"), &w));
        assert!(!matches(&r("Weisser Hai", "Jemand anderes"), &w));
        assert!(!matches(&r("Hai", "LOCO ERNO"), &w));
    }

    #[test]
    fn right_length_wins_over_other_versions() {
        let artists = ["A".to_string() + "bc"];
        let w = Wanted { artists: &artists, title: "Lied - Remix", album: "", seconds: 100.0 };
        let r = |track: &str, duration: f64| Record { track_name: track.into(), artist_name: "Abc".into(), duration, synced_lyrics: Some("[00:01.00]Zeile".into()), plain_lyrics: Some("Zeile".into()), ..Default::default() };
        assert!(best(&[r("Lied", 200.0), r("Lied", 101.0)], &w, true).unwrap().synced);
        let other = [r("Lied", 200.0)];
        assert!(best(&other, &w, true).is_none());
        let l = best(&other, &w, false).unwrap();
        assert!(!l.synced && l.source.contains("andere Fassung"));
    }

    #[test]
    fn both_spellings_are_asked() {
        assert_eq!(other_spelling("WEISSER HAI").as_deref(), Some("weißer hai"));
        assert_eq!(other_spelling("Edelweiß").as_deref(), Some("edelweiss"));
        assert_eq!(other_spelling("Hai"), None);
    }

    #[test]
    fn suffixes_are_dropped_but_remixes_stay() {
        assert_eq!(plain_title("Song (feat. X)"), "Song");
        assert_eq!(plain_title("Song - Remastered 2011"), "Song");
        assert_eq!(plain_title("WEISSER HAI - Dr Donk Remix"), "WEISSER HAI - Dr Donk Remix");
        assert_eq!(root_title("WEISSER HAI - Dr Donk Remix"), "WEISSER HAI");
    }
}
