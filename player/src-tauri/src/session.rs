use rand::seq::SliceRandom;
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    pub id: u64,
    pub track_id: i64,
    pub manual: bool,
    /// Vorschlag, der nach dem Ende der gewählten Titel weiterspielt.
    #[serde(default)]
    pub auto: bool,
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub enum Repeat {
    #[default]
    Off,
    All,
    One,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Context {
    pub kind: String,
    pub id: String,
    pub title: String,
}

/// Eine Wiedergabesitzung. Alle Fenster und Ansichten lesen denselben Zustand.
#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Session {
    pub current: Option<Entry>,
    pub past: Vec<Entry>,
    /// Von Hand eingereihte Titel, laufen vor dem Kontext.
    pub manual: Vec<Entry>,
    pub upcoming: Vec<Entry>,
    /// Kontext in ursprünglicher Reihenfolge, Grundlage für Wiederholung und Shuffle aus.
    pub origin: Vec<Entry>,
    pub context: Option<Context>,
    pub shuffle: bool,
    pub repeat: Repeat,
    next_id: u64,
    #[serde(skip)]
    undo: Option<(Vec<Entry>, Vec<Entry>)>,
}

const PAST_LIMIT: usize = 200;

impl Session {
    fn entry(&mut self, track_id: i64, manual: bool) -> Entry {
        self.next_id += 1;
        Entry { id: self.next_id, track_id, manual, auto: false }
    }

    fn remember(&mut self) {
        if let Some(c) = self.current.take() {
            self.past.push(c);
            if self.past.len() > PAST_LIMIT {
                self.past.remove(0);
            }
        }
    }

    pub fn play_context(&mut self, context: Context, tracks: &[i64], start: Option<usize>) -> Option<Entry> {
        if tracks.is_empty() {
            return None;
        }
        self.remember();
        let entries: Vec<Entry> = tracks.iter().map(|t| self.entry(*t, false)).collect();
        self.origin = entries.clone();
        self.context = Some(context);
        self.undo = None;
        if self.shuffle {
            let mut rest = entries;
            let first = start.filter(|i| *i < rest.len()).map(|i| rest.remove(i));
            rest.shuffle(&mut rand::rng());
            self.current = first.or_else(|| Some(rest.remove(0)));
            self.upcoming = rest;
        } else {
            let i = start.unwrap_or(0).min(entries.len() - 1);
            self.current = Some(entries[i].clone());
            self.upcoming = entries[i + 1..].to_vec();
        }
        self.current.clone()
    }

    fn refill(&mut self) {
        if self.manual.is_empty() && self.upcoming.is_empty() && self.repeat == Repeat::All && !self.origin.is_empty() {
            let ids: Vec<i64> = self.origin.iter().map(|e| e.track_id).collect();
            let mut next: Vec<Entry> = ids.into_iter().map(|t| self.entry(t, false)).collect();
            if self.shuffle {
                next.shuffle(&mut rand::rng());
                if next.len() > 1 && self.current.as_ref().is_some_and(|c| c.track_id == next[0].track_id) {
                    next.swap(0, 1);
                }
            }
            self.upcoming = next;
        }
    }

    /// Nach dem laufenden Titel käme nichts mehr.
    pub fn runs_dry(&self) -> bool {
        self.repeat == Repeat::Off && self.current.is_some() && self.manual.is_empty() && self.upcoming.is_empty()
    }

    pub fn extend(&mut self, tracks: &[i64]) {
        for t in tracks {
            let e = Entry { auto: true, ..self.entry(*t, false) };
            self.upcoming.push(e);
        }
    }

    pub fn drop_auto(&mut self) {
        self.upcoming.retain(|e| !e.auto);
    }

    /// Titel, der ohne Eingriff als Nächstes läuft.
    pub fn peek_next(&mut self) -> Option<Entry> {
        if self.repeat == Repeat::One {
            return self.current.clone();
        }
        self.refill();
        self.manual.first().or(self.upcoming.first()).cloned()
    }

    /// `auto` steht für das Titelende. Dann gilt auch „Titel wiederholen“.
    pub fn advance(&mut self, auto: bool) -> Option<Entry> {
        if auto && self.repeat == Repeat::One {
            return self.current.clone();
        }
        self.refill();
        let next = if !self.manual.is_empty() {
            Some(self.manual.remove(0))
        } else if !self.upcoming.is_empty() {
            Some(self.upcoming.remove(0))
        } else {
            None
        }?;
        self.remember();
        self.current = Some(next);
        self.current.clone()
    }

    pub fn previous(&mut self) -> Option<Entry> {
        let prev = self.past.pop()?;
        if let Some(c) = self.current.take() {
            if c.manual { self.manual.insert(0, c) } else { self.upcoming.insert(0, c) }
        }
        self.current = Some(prev);
        self.current.clone()
    }

    pub fn jump(&mut self, id: u64) -> Option<Entry> {
        if let Some(i) = self.manual.iter().position(|e| e.id == id) {
            let e = self.manual.remove(i);
            self.remember();
            self.current = Some(e);
        } else {
            let i = self.upcoming.iter().position(|e| e.id == id)?;
            let skipped: Vec<Entry> = self.upcoming.drain(..=i).collect();
            self.remember();
            self.current = skipped.last().cloned();
        }
        self.current.clone()
    }

    pub fn enqueue(&mut self, tracks: &[i64], next: bool) {
        let entries: Vec<Entry> = tracks.iter().map(|t| self.entry(*t, true)).collect();
        if next {
            self.manual.splice(0..0, entries);
        } else {
            self.manual.extend(entries);
        }
    }

    fn checkpoint(&mut self) {
        self.undo = Some((self.manual.clone(), self.upcoming.clone()));
    }

    pub fn undo(&mut self) -> bool {
        let Some((m, u)) = self.undo.take() else { return false };
        self.manual = m;
        self.upcoming = u;
        true
    }

    pub fn remove(&mut self, id: u64) {
        self.checkpoint();
        self.manual.retain(|e| e.id != id);
        self.upcoming.retain(|e| e.id != id);
    }

    pub fn clear_manual(&mut self) -> usize {
        self.checkpoint();
        let n = self.manual.len();
        self.manual.clear();
        n
    }

    /// Verschiebt einen Eintrag. Wer in den oberen Abschnitt gezogen wird, zählt danach als manuell.
    pub fn reorder(&mut self, id: u64, to_manual: bool, index: usize) {
        let from = self.manual.iter().position(|e| e.id == id).map(|i| (true, i)).or_else(|| {
            self.upcoming.iter().position(|e| e.id == id).map(|i| (false, i))
        });
        let Some((was_manual, i)) = from else { return };
        self.checkpoint();
        let mut e = if was_manual { self.manual.remove(i) } else { self.upcoming.remove(i) };
        e.manual = to_manual;
        let list = if to_manual { &mut self.manual } else { &mut self.upcoming };
        list.insert(index.min(list.len()), e);
    }

    pub fn set_shuffle(&mut self, on: bool) {
        if self.shuffle == on {
            return;
        }
        self.shuffle = on;
        if on {
            self.upcoming.shuffle(&mut rand::rng());
        } else if self.current.as_ref().is_some_and(|c| c.auto) {
            // Die gewählten Titel sind durch, es laufen Vorschläge.
        } else if let Some(at) = self
            .current
            .iter()
            .chain(self.past.iter().rev())
            .find_map(|c| self.origin.iter().position(|o| o.id == c.id))
        {
            self.upcoming = self.origin[at + 1..].to_vec();
        }
    }

    pub fn forget_track(&mut self, track_id: i64) {
        for list in [&mut self.manual, &mut self.upcoming, &mut self.origin, &mut self.past] {
            list.retain(|e| e.track_id != track_id);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ctx() -> Context {
        Context { kind: "album".into(), id: "x".into(), title: "X".into() }
    }
    fn ids(v: &[Entry]) -> Vec<i64> {
        v.iter().map(|e| e.track_id).collect()
    }

    #[test]
    fn manual_plays_before_context() {
        let mut s = Session::default();
        s.play_context(ctx(), &[1, 2, 3], Some(0));
        s.enqueue(&[9], false);
        s.enqueue(&[8], true);
        assert_eq!(s.advance(true).unwrap().track_id, 8);
        assert_eq!(s.advance(true).unwrap().track_id, 9);
        assert_eq!(s.advance(true).unwrap().track_id, 2);
    }

    #[test]
    fn duplicates_have_own_ids_and_move_separately() {
        let mut s = Session::default();
        s.play_context(ctx(), &[1], None);
        s.enqueue(&[5, 6, 5], false);
        let last = s.manual[2].id;
        assert_ne!(s.manual[0].id, last);
        s.reorder(last, true, 1);
        assert_eq!(ids(&s.manual), [5, 5, 6]);
        assert_eq!(s.manual[1].id, last);
        s.remove(last);
        assert_eq!(ids(&s.manual), [5, 6]);
        assert!(s.undo());
        assert_eq!(ids(&s.manual), [5, 5, 6]);
    }

    #[test]
    fn repeat_modes() {
        let mut s = Session::default();
        s.play_context(ctx(), &[1, 2], Some(1));
        assert!(s.peek_next().is_none());
        assert!(s.advance(true).is_none());
        assert_eq!(s.current.as_ref().unwrap().track_id, 2);
        s.repeat = Repeat::All;
        let peek = s.peek_next().unwrap();
        assert_eq!(s.advance(true).unwrap(), peek);
        s.repeat = Repeat::One;
        assert_eq!(s.advance(true).unwrap().track_id, 1);
        assert_eq!(s.advance(false).unwrap().track_id, 2);
    }

    #[test]
    fn shuffle_order_is_stable_when_going_back() {
        let mut s = Session { shuffle: true, ..Default::default() };
        s.play_context(ctx(), &(1..30).collect::<Vec<_>>(), Some(4));
        assert_eq!(s.current.as_ref().unwrap().track_id, 5);
        let order: Vec<_> = (0..6).map(|_| s.advance(false).unwrap().id).collect();
        for want in order.iter().rev().skip(1) {
            assert_eq!(s.previous().unwrap().id, *want);
        }
        for want in &order[1..] {
            assert_eq!(s.advance(false).unwrap().id, *want);
        }
        s.set_shuffle(false);
        let at = s.current.as_ref().unwrap().track_id;
        assert_eq!(ids(&s.upcoming), (at + 1..30).collect::<Vec<_>>());
    }

    #[test]
    fn clear_only_touches_manual_and_is_undoable() {
        let mut s = Session::default();
        s.play_context(ctx(), &[1, 2, 3], None);
        s.enqueue(&[7, 7], false);
        assert_eq!(s.clear_manual(), 2);
        assert_eq!(ids(&s.upcoming), [2, 3]);
        assert!(s.undo() && s.manual.len() == 2);
        assert!(!s.undo());
    }

    #[test]
    fn jump_drops_skipped_context_entries() {
        let mut s = Session::default();
        s.play_context(ctx(), &[1, 2, 3, 4], None);
        let id = s.upcoming[1].id;
        assert_eq!(s.jump(id).unwrap().track_id, 3);
        assert_eq!(ids(&s.upcoming), [4]);
        assert_eq!(s.previous().unwrap().track_id, 1);
    }
}
