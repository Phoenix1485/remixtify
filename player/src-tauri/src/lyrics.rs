use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Word {
    pub start_ms: i64,
    pub end_ms: i64,
    pub text: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Line {
    pub start_ms: i64,
    pub end_ms: i64,
    pub text: String,
    pub words: Vec<Word>,
    pub translation: Option<String>,
    /// Stimme bei Duetten (`v1:`, `v2:`), steuert die Seite im Nachrichtenmodus.
    pub voice: u8,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Lyrics {
    pub synced: bool,
    pub word_synced: bool,
    pub source: String,
    pub lines: Vec<Line>,
}

fn parse_time(s: &str) -> Option<i64> {
    let (m, rest) = s.split_once(':')?;
    let m: i64 = m.trim().parse().ok()?;
    let rest = rest.replacen(':', ".", 1);
    let sec: f64 = rest.trim().parse().ok()?;
    if !(0.0..60.0).contains(&sec) || m < 0 {
        return None;
    }
    Some(m * 60_000 + (sec * 1000.0).round() as i64)
}

/// LRC mit mehreren Zeitmarken pro Zeile, `[offset:]` und erweiterten Wortmarken `<mm:ss.xx>`.
/// Eine zweite Zeile mit gleicher Zeit gilt als Übersetzung.
pub fn parse(input: &str, source: &str) -> Lyrics {
    let mut offset = 0i64;
    let mut lines: Vec<Line> = vec![];
    let mut plain: Vec<String> = vec![];
    for raw in input.trim_start_matches('\u{feff}').lines() {
        let mut rest = raw.trim();
        let mut stamps = vec![];
        while let Some(body) = rest.strip_prefix('[') {
            let Some((tag, tail)) = body.split_once(']') else { break };
            if let Some(ms) = parse_time(tag) {
                stamps.push(ms);
            } else if let Some(v) = tag.strip_prefix("offset:") {
                offset = v.trim().parse().unwrap_or(0);
            } else if !tag.contains(':') {
                break;
            }
            rest = tail.trim_start();
        }
        if stamps.is_empty() {
            if !raw.trim_start().starts_with('[') {
                plain.push(raw.trim().to_string());
            }
            continue;
        }
        let mut voice = 0;
        for (prefix, v) in [("v1:", 0), ("v2:", 1)] {
            if let Some(t) = rest.strip_prefix(prefix) {
                voice = v;
                rest = t.trim_start();
            }
        }
        let (text, marks) = parse_words(rest);
        for (i, start) in stamps.iter().enumerate() {
            // Wortmarken sind absolut und gelten daher nur für die erste Zeitmarke.
            let words = if i == 0 { marks.clone() } else { vec![] };
            lines.push(Line { start_ms: *start, end_ms: 0, text: text.clone(), words, translation: None, voice });
        }
    }
    if lines.is_empty() {
        while plain.last().is_some_and(String::is_empty) {
            plain.pop();
        }
        let lines = plain
            .into_iter()
            .map(|text| Line { start_ms: 0, end_ms: 0, text, words: vec![], translation: None, voice: 0 })
            .collect();
        return Lyrics { synced: false, word_synced: false, source: source.into(), lines };
    }
    lines.sort_by_key(|l| l.start_ms);
    let mut merged: Vec<Line> = vec![];
    for l in lines {
        match merged.last_mut() {
            Some(p) if p.start_ms == l.start_ms && !p.text.is_empty() && !l.text.is_empty() && p.translation.is_none() => {
                p.translation = Some(l.text);
            }
            _ => merged.push(l),
        }
    }
    let starts: Vec<i64> = merged.iter().map(|l| l.start_ms).collect();
    for (i, l) in merged.iter_mut().enumerate() {
        let next = starts.get(i + 1).copied().unwrap_or(l.start_ms + 5000);
        l.end_ms = next;
        let count = l.words.len();
        for w in 0..count {
            let end = l.words.get(w + 1).map_or(next.min(l.words[w].start_ms + 1500), |n| n.start_ms);
            let word = &mut l.words[w];
            if word.end_ms == 0 {
                word.end_ms = end;
            }
        }
        if let Some(last) = l.words.last() {
            l.end_ms = last.end_ms;
        }
    }
    merged.retain(|l| !l.text.is_empty());
    for l in &mut merged {
        l.start_ms = (l.start_ms - offset).max(0);
        l.end_ms = (l.end_ms - offset).max(0);
        for w in &mut l.words {
            w.start_ms = (w.start_ms - offset).max(0);
            w.end_ms = (w.end_ms - offset).max(0);
        }
    }
    let word_synced = merged.iter().any(|l| !l.words.is_empty());
    Lyrics { synced: true, word_synced, source: source.into(), lines: merged }
}

fn parse_words(s: &str) -> (String, Vec<Word>) {
    if !s.contains('<') {
        return (s.to_string(), vec![]);
    }
    let mut words: Vec<Word> = vec![];
    let mut stamp = None;
    let mut rest = s;
    while let Some(i) = rest.find('<') {
        let text = rest[..i].trim();
        let Some(j) = rest[i..].find('>') else { break };
        let time = parse_time(&rest[i + 1..i + j]);
        push_word(&mut words, stamp, text, time);
        stamp = time;
        rest = &rest[i + j + 1..];
    }
    push_word(&mut words, stamp, rest.trim(), None);
    let text = words.iter().map(|w| w.text.as_str()).collect::<Vec<_>>().join(" ");
    (text, words)
}

fn push_word(words: &mut Vec<Word>, start: Option<i64>, text: &str, end: Option<i64>) {
    if let Some(start_ms) = start
        && !text.is_empty()
    {
        words.push(Word { start_ms, end_ms: end.unwrap_or(0), text: text.into() });
    }
}

pub fn to_lrc(l: &Lyrics) -> String {
    let stamp = |ms: i64| format!("{:02}:{:02}.{:02}", ms / 60_000, ms / 1000 % 60, ms / 10 % 100);
    l.lines
        .iter()
        .map(|line| {
            if !l.synced {
                return line.text.clone();
            }
            let body = if line.words.is_empty() {
                line.text.clone()
            } else {
                let mut s: String = line.words.iter().map(|w| format!("<{}> {} ", stamp(w.start_ms), w.text)).collect();
                s += &format!("<{}>", stamp(line.words.last().unwrap().end_ms));
                s
            };
            let mut out = format!("[{}]{}", stamp(line.start_ms), body);
            if let Some(t) = &line.translation {
                out += &format!("\n[{}]{}", stamp(line.start_ms), t);
            }
            out
        })
        .collect::<Vec<_>>()
        .join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_plain_lrc_with_offset_and_repeats() {
        let l = parse("[ti:Test]\n[offset:500]\n[00:10.00][00:20.50]Refrain\n[00:15.00]Strophe\n", "x");
        assert!(l.synced && !l.word_synced);
        let t: Vec<_> = l.lines.iter().map(|l| (l.start_ms, l.text.as_str())).collect();
        assert_eq!(t, [(9500, "Refrain"), (14500, "Strophe"), (20000, "Refrain")]);
        assert_eq!(l.lines[0].end_ms, 14500);
    }

    #[test]
    fn parses_enhanced_words() {
        let l = parse("[00:01.00]<00:01.00> Wir <00:01.40> fahren <00:02.00>\n[00:05.00]Ende", "x");
        assert!(l.word_synced);
        assert_eq!(l.lines[0].text, "Wir fahren");
        assert_eq!(l.lines[0].words[1], Word { start_ms: 1400, end_ms: 2000, text: "fahren".into() });
        assert_eq!(l.lines[0].end_ms, 2000);
    }

    #[test]
    fn same_time_becomes_translation() {
        let l = parse("[00:01.00]Good night\n[00:01.00]Gute Nacht", "x");
        assert_eq!(l.lines.len(), 1);
        assert_eq!(l.lines[0].translation.as_deref(), Some("Gute Nacht"));
    }

    #[test]
    fn unsynced_and_malformed_input_survive() {
        let l = parse("Nur Text\n\nZweite Zeile\n\n", "x");
        assert!(!l.synced);
        assert_eq!(l.lines.len(), 3);
        let l = parse("[00:99.00]kaputt\n[abc]\n[00:01.00]ok", "x");
        assert_eq!(l.lines.len(), 1);
        assert!(parse("", "x").lines.is_empty());
    }

    #[test]
    fn roundtrip_keeps_words() {
        let src = crate::audio::synth::find("nachtfaehre").unwrap().lyrics().unwrap();
        let back = parse(&to_lrc(&src), "x");
        assert_eq!(back.lines.len(), src.lines.len());
        assert_eq!(back.lines[3].words.len(), src.lines[3].words.len());
        assert!((back.lines[3].words[1].start_ms - src.lines[3].words[1].start_ms).abs() <= 10);
    }
}
