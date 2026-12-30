//! Vorschläge aus der eigenen Bibliothek, allein aus Tags und Analyse. Nichts davon fragt das Netz.
use crate::model::Track;
use rand::{Rng, seq::SliceRandom};
use std::collections::HashSet;

fn camelot(key: &str) -> Option<(i32, char)> {
    let mode = key.chars().last()?;
    key[..key.len() - mode.len_utf8()].parse().ok().map(|n| (n, mode))
}

/// Schritte auf dem Quintenzirkel. 0 und 1 klingen zusammen.
pub fn key_distance(a: Option<&str>, b: Option<&str>) -> Option<i32> {
    let (a, b) = (camelot(a?)?, camelot(b?)?);
    let round = (a.0 - b.0).rem_euclid(12).min((b.0 - a.0).rem_euclid(12));
    Some(round + i32::from(a.1 != b.1))
}

fn main_artist(name: &str) -> &str {
    let low = name.to_lowercase();
    [" feat", " ft.", " ft ", ";"].iter().filter_map(|m| low.find(m)).min().and_then(|i| name.get(..i)).unwrap_or(name).trim()
}

pub fn likeness(a: &Track, b: &Track) -> f64 {
    let mut s = 0.0;
    if a.genre.is_some() && a.genre == b.genre {
        s += 4.0;
    }
    if main_artist(&a.artist) == main_artist(&b.artist) {
        s += 2.0;
    }
    if let (Some(x), Some(y)) = (a.bpm, b.bpm)
        && x > 0.0
        && y > 0.0
    {
        s += (2.0 - (y / x).log2().abs() * 8.0).max(0.0);
    }
    s += match key_distance(a.key.as_deref(), b.key.as_deref()) {
        Some(0) => 1.5,
        Some(1) => 1.0,
        _ => 0.0,
    };
    if let (Some(x), Some(y)) = (a.year, b.year) {
        s += (1.0 - f64::from((x - y).abs()) / 10.0).max(0.0);
    }
    s
}

/// Die nächsten Titel nach `seed`. Ein kleiner Zufall sorgt dafür, dass nicht jeder Abend gleich endet.
pub fn follow_up(seed: &Track, pool: &[Track], skip: &HashSet<i64>, n: usize) -> Vec<i64> {
    let mut rng = rand::rng();
    let usable = |t: &&Track| t.kind == "music" && !t.missing && t.id != seed.id;
    let mut fresh: Vec<&Track> = pool.iter().filter(usable).filter(|t| !skip.contains(&t.id)).collect();
    if fresh.is_empty() {
        fresh = pool.iter().filter(usable).collect();
    }
    let mut rated: Vec<(f64, i64)> = fresh.iter().map(|t| (likeness(seed, t), t.id)).filter(|x| x.0 > 1.0).map(|(s, id)| (s + rng.random_range(0.0..1.5), id)).collect();
    if rated.is_empty() {
        let mut any: Vec<i64> = fresh.iter().map(|t| t.id).collect();
        any.shuffle(&mut rng);
        any.truncate(n);
        return any;
    }
    rated.sort_by(|a, b| b.0.total_cmp(&a.0));
    rated.into_iter().take(n).map(|x| x.1).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn t(id: i64, genre: &str, bpm: f64, key: &str) -> Track {
        Track { id, kind: "music".into(), artist: format!("A{id}"), genre: Some(genre.into()), bpm: Some(bpm), key: Some(key.into()), ..Default::default() }
    }

    #[test]
    fn keys_wrap_around_the_circle() {
        assert_eq!(key_distance(Some("12A"), Some("1A")), Some(1));
        assert_eq!(key_distance(Some("8A"), Some("8B")), Some(1));
        assert_eq!(key_distance(Some("8A"), Some("2A")), Some(6));
        assert_eq!(key_distance(None, Some("2A")), None);
        assert_eq!(main_artist("Mira West feat. Ode"), "Mira West");
    }

    #[test]
    fn follow_up_prefers_likeness_and_skips_heard() {
        let pool = [t(1, "House", 124.0, "8A"), t(2, "House", 125.0, "8A"), t(3, "Folk", 80.0, "2B"), t(4, "House", 124.0, "9A")];
        let skip = HashSet::from([4]);
        assert_eq!(follow_up(&pool[0], &pool, &skip, 5), vec![2]);
        // Ist alles gehört, geht es trotzdem weiter.
        assert!(!follow_up(&pool[0], &pool, &HashSet::from([1, 2, 3, 4]), 5).is_empty());
        assert_eq!(follow_up(&pool[2], &pool, &skip, 5).len(), 2);
    }
}
