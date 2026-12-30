//! Übergibt die Equalizer-Kurve an Equalizer APO. Das Programm bearbeitet den Ton des ganzen PCs und damit
//! auch Spotify. Remixtify schreibt nur eine eigene Datei und eine Zeile, die sie einbindet.
use crate::audio::dsp::{AudioSettings, BandKind, peak_gain};
use serde::Serialize;
use std::{
    fs,
    path::{Path, PathBuf},
};

const FILE: &str = "remixtify.txt";
const INCLUDE: &str = "Include: remixtify.txt";

#[derive(Serialize)]
pub struct Status {
    pub found: bool,
}

/// Ordner mit der `config.txt`. Tests sehen nie die echte Installation.
fn folder() -> Option<PathBuf> {
    if crate::windows::testing() {
        return std::env::var_os("REMIXTIFY_APO").map(PathBuf::from).filter(|d| d.is_dir());
    }
    #[cfg(windows)]
    {
        let named = windows_registry::LOCAL_MACHINE.open("SOFTWARE\\EqualizerAPO").and_then(|k| k.get_string("ConfigPath")).ok().map(PathBuf::from);
        let usual = std::env::var_os("ProgramFiles").map(|p| PathBuf::from(p).join("EqualizerAPO").join("config"));
        named.into_iter().chain(usual).find(|d| d.join("config.txt").is_file())
    }
    #[cfg(not(windows))]
    None
}

pub fn status() -> Status {
    Status { found: folder().is_some() }
}

/// Dieselben Filter wie im eigenen Equalizer. Die Absenkung verhindert, dass angehobene Bässe übersteuern.
pub fn text(s: &AudioSettings) -> String {
    let mut out = String::from("# Von Remixtify geschrieben. Jede Änderung am Equalizer dort ersetzt diese Datei.\r\n");
    let bands: Vec<_> = s.bands.iter().copied().filter(|b| b.gain != 0.0).collect();
    if !s.eq_enabled || bands.is_empty() {
        return out;
    }
    if s.auto_preamp {
        out += &format!("Preamp: {:.1} dB\r\n", -peak_gain(&bands, 48000.0));
    }
    for (i, b) in bands.iter().enumerate() {
        let kind = match b.kind {
            BandKind::Peak => "PK",
            BandKind::LowShelf => "LSC",
            BandKind::HighShelf => "HSC",
        };
        out += &format!("Filter {}: ON {kind} Fc {:.0} Hz Gain {:.1} dB Q {:.2}\r\n", i + 1, b.freq, b.gain, b.q);
    }
    out
}

fn denied(e: std::io::Error) -> String {
    if e.kind() == std::io::ErrorKind::PermissionDenied {
        return "Windows lässt das Schreiben in den Ordner von Equalizer APO nicht zu. Speichere die Kurve als Datei.".into();
    }
    format!("Equalizer APO: {e}")
}

fn has_line(config: &[u8]) -> bool {
    String::from_utf8_lossy(config).trim_start_matches('\u{feff}').lines().any(|l| l.trim().eq_ignore_ascii_case(INCLUDE))
}

fn connect(dir: &Path, text: &str) -> Result<(), String> {
    fs::write(dir.join(FILE), text).map_err(denied)?;
    let path = dir.join("config.txt");
    let old = fs::read(&path).unwrap_or_default();
    if has_line(&old) {
        return Ok(());
    }
    if old.starts_with(&[0xff, 0xfe]) || old.starts_with(&[0xfe, 0xff]) {
        return Err("Die config.txt von Equalizer APO hat ein Format, das Remixtify nicht ändert. Speichere die Kurve als Datei.".into());
    }
    // Ganz nach oben, denn weiter unten könnte die Zeile zu einem einzelnen Gerät oder Kanal gehören.
    let mark = if old.starts_with(b"\xef\xbb\xbf") { 3 } else { 0 };
    let new = [&old[..mark], INCLUDE.as_bytes(), b"\r\n", &old[mark..]].concat();
    fs::write(path, new).map_err(denied)
}

/// Entfernt nur die eigene Zeile und die eigene Datei.
fn disconnect(dir: &Path) -> Result<(), String> {
    let path = dir.join("config.txt");
    let old = fs::read(&path).unwrap_or_default();
    if has_line(&old) {
        let keep: Vec<u8> = old
            .split_inclusive(|b| *b == b'\n')
            .flat_map(|l| {
                let bare = l.strip_prefix(b"\xef\xbb\xbf").unwrap_or(l);
                if String::from_utf8_lossy(bare).trim().eq_ignore_ascii_case(INCLUDE) { &l[..l.len() - bare.len()] } else { l }
            })
            .copied()
            .collect();
        fs::write(path, keep).map_err(denied)?;
    }
    match fs::remove_file(dir.join(FILE)) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(denied(e)),
        _ => Ok(()),
    }
}

/// Schreibt die Kurve oder nimmt sie zurück.
pub fn set(s: &AudioSettings, on: bool) -> Result<(), String> {
    match folder() {
        Some(dir) if on => connect(&dir, &text(s)),
        Some(dir) => disconnect(&dir),
        None if on => Err("Equalizer APO ist auf diesem PC nicht installiert.".into()),
        None => Ok(()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::audio::dsp::Band;

    fn curve() -> AudioSettings {
        let band = |freq, gain, q, kind| Band { freq, gain, q, kind };
        AudioSettings {
            eq_enabled: true,
            bands: vec![band(45.0, 5.0, 0.7, BandKind::LowShelf), band(340.0, -4.0, 1.0, BandKind::Peak), band(900.0, 0.0, 1.0, BandKind::Peak), band(11000.0, 2.5, 0.7, BandKind::HighShelf)],
            ..Default::default()
        }
    }

    #[test]
    fn writes_the_documented_format() {
        let t = text(&curve());
        assert!(t.contains("Filter 1: ON LSC Fc 45 Hz Gain 5.0 dB Q 0.70\r\n"), "{t}");
        assert!(t.contains("Filter 2: ON PK Fc 340 Hz Gain -4.0 dB Q 1.00\r\n"));
        assert!(t.contains("Filter 3: ON HSC Fc 11000 Hz Gain 2.5 dB Q 0.70\r\n") && !t.contains("Filter 4"));
        let preamp: f64 = t.lines().find_map(|l| l.strip_prefix("Preamp: ")?.strip_suffix(" dB")?.parse().ok()).unwrap();
        assert!((-5.5..-4.5).contains(&preamp) && t.lines().next().unwrap().starts_with('#'));
        let off = text(&AudioSettings { eq_enabled: false, ..curve() });
        assert!(!off.contains("Filter") && !off.contains("Preamp"));
    }

    #[test]
    fn foreign_settings_survive_connecting_and_leaving() {
        let dir = tempfile::tempdir().unwrap();
        let config = dir.path().join("config.txt");
        for mine in ["\u{feff}Preamp: -3 dB\r\nDevice: Kopfhörer\r\nInclude: example.txt\r\n", "Include: example.txt", ""] {
            fs::write(&config, mine).unwrap();
            connect(dir.path(), "a").unwrap();
            connect(dir.path(), "b").unwrap();
            let now = fs::read_to_string(&config).unwrap();
            assert_eq!(now.matches(INCLUDE).count(), 1);
            assert!(now.trim_start_matches('\u{feff}').starts_with(INCLUDE));
            assert_eq!(fs::read_to_string(dir.path().join(FILE)).unwrap(), "b");
            disconnect(dir.path()).unwrap();
            assert_eq!(fs::read_to_string(&config).unwrap(), mine);
            assert!(!dir.path().join(FILE).exists());
            disconnect(dir.path()).unwrap();
        }
    }
}
