//! Updates über GitHub. Geladen wird im Hintergrund, installiert erst auf Knopfdruck.
//! Das Plugin prüft die Signatur, bevor der Installer startet.
use crate::App;
use serde::Serialize;
use std::{
    sync::{Mutex, MutexGuard},
    time::Duration,
};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};

#[derive(Clone, Debug, Serialize, PartialEq, Default)]
#[serde(rename_all = "camelCase", tag = "phase")]
pub enum Phase {
    #[default]
    Idle,
    Checking,
    Current,
    Downloading { version: String, percent: Option<u8> },
    Ready { version: String },
    Failed { message: String },
}

#[derive(Default)]
pub struct Updates {
    phase: Mutex<Phase>,
    ready: Mutex<Option<(Update, Vec<u8>)>>,
}

const FIRST_CHECK: Duration = Duration::from_secs(12);
const INTERVAL: Duration = Duration::from_secs(6 * 3600);

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|p| p.into_inner())
}

impl Updates {
    pub fn phase(&self) -> Phase {
        lock(&self.phase).clone()
    }

    /// Meldet `false`, wenn schon eine Prüfung läuft oder ein Update bereitliegt.
    fn begin(&self) -> bool {
        let mut p = lock(&self.phase);
        if matches!(*p, Phase::Checking | Phase::Downloading { .. } | Phase::Ready { .. }) {
            return false;
        }
        *p = Phase::Checking;
        true
    }
}

fn set(h: &AppHandle, phase: Phase) {
    *lock(&h.state::<App>().updates.phase) = phase.clone();
    let _ = h.emit("update", phase);
}

/// Die Ursache steht im Protokoll, die Oberfläche bekommt einen verständlichen Satz.
fn explain(text: &str, cause: impl std::fmt::Display) -> String {
    log::warn!("Update: {cause}");
    text.into()
}

pub async fn check(h: &AppHandle) {
    if !h.state::<App>().updates.begin() {
        return;
    }
    set(h, Phase::Checking);
    if let Err(message) = fetch(h).await {
        set(h, Phase::Failed { message });
    }
}

async fn fetch(h: &AppHandle) -> Result<(), String> {
    let exit = h.clone();
    let found = h
        .updater_builder()
        // Der Installer beendet die App hart, vorher müssen Position und Verlauf auf die Platte.
        .on_before_exit(move || {
            if let Some(w) = exit.get_webview_window("main") {
                crate::windows::remember(&w);
            }
            exit.state::<App>().player.shutdown();
        })
        .build()
        .map_err(|e| e.to_string())?
        .check()
        .await
        .map_err(|e| explain("Die Suche nach Updates hat nicht geklappt. Prüfe die Internetverbindung.", e))?;
    let Some(update) = found else {
        set(h, Phase::Current);
        return Ok(());
    };
    let version = update.version.clone();
    set(h, Phase::Downloading { version: version.clone(), percent: None });
    let (mut done, mut shown) = (0u64, 0u8);
    let bytes = update
        .download(
            |chunk, total| {
                done += chunk as u64;
                let percent = total.filter(|t| *t > 0).map(|t| (done * 100 / t).min(100) as u8);
                if percent.is_some_and(|p| p >= shown + 5) {
                    shown = percent.unwrap_or(shown);
                    set(h, Phase::Downloading { version: version.clone(), percent });
                }
            },
            || {},
        )
        .await
        .map_err(|e| explain("Das Update ließ sich nicht laden. Versuch es später noch einmal.", e))?;
    *lock(&h.state::<App>().updates.ready) = Some((update, bytes));
    set(h, Phase::Ready { version });
    Ok(())
}

/// Startet den Installer. Windows beendet die App dabei, der Installer öffnet sie danach wieder.
pub fn install(h: &AppHandle) -> Result<(), String> {
    let Some((update, bytes)) = lock(&h.state::<App>().updates.ready).take() else {
        return Err("Es liegt kein Update bereit".into());
    };
    let result = update.install(&bytes).map_err(|e| explain("Das Update ließ sich nicht installieren.", e));
    if let Err(message) = &result {
        set(h, Phase::Failed { message: message.clone() });
    }
    result
}

fn enabled(h: &AppHandle) -> bool {
    let saved = h.state::<App>().db.get("settings").ok().flatten();
    saved.and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok()).and_then(|v| v["autoUpdate"].as_bool()).unwrap_or(true)
}

/// Prüft kurz nach dem Start und danach alle sechs Stunden. Entwicklung und Tests bleiben offline.
pub fn schedule(h: AppHandle) {
    if cfg!(debug_assertions) || crate::windows::testing() {
        return;
    }
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(FIRST_CHECK).await;
        loop {
            if enabled(&h) {
                check(&h).await;
            }
            tokio::time::sleep(INTERVAL).await;
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_one_check_runs_and_a_ready_update_stays() {
        let u = Updates::default();
        assert!(u.begin());
        assert!(!u.begin());
        *lock(&u.phase) = Phase::Failed { message: "x".into() };
        assert!(u.begin());
        *lock(&u.phase) = Phase::Ready { version: "2.0.9".into() };
        assert!(!u.begin());
        assert_eq!(u.phase(), Phase::Ready { version: "2.0.9".into() });
    }

    #[test]
    fn phase_matches_the_frontend_type() {
        let v = serde_json::to_value(Phase::Downloading { version: "2.0.1".into(), percent: Some(40) }).unwrap();
        assert_eq!(v, serde_json::json!({ "phase": "downloading", "version": "2.0.1", "percent": 40 }));
    }
}
