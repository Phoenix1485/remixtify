//! Tastenkürzel, die auch wirken, wenn ein anderes Programm im Vordergrund ist.
use crate::{control, windows};
use std::{collections::HashMap, str::FromStr};
use tauri::AppHandle;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

const ACTIONS: [&str; 8] = ["toggle", "next", "previous", "like", "volumeUp", "volumeDown", "mini", "show"];

/// Ersetzt alle Kürzel. Zurück kommen die, die sich nicht belegen ließen, mit Grund.
pub fn apply(h: &AppHandle, wanted: &HashMap<String, String>) -> HashMap<String, String> {
    let mut failed = HashMap::new();
    let mut taken: HashMap<u32, String> = HashMap::new();
    let keys = h.global_shortcut();
    if windows::system() {
        let _ = keys.unregister_all();
    }
    for action in ACTIONS {
        let Some(text) = wanted.get(action).filter(|t| !t.is_empty()) else { continue };
        let mut fail = |why: &str| drop(failed.insert(action.to_string(), why.to_string()));
        let Ok(sc) = Shortcut::from_str(text) else {
            fail("Diese Kombination versteht Windows nicht");
            continue;
        };
        if sc.mods.is_empty() {
            fail("Ohne Strg, Alt oder Umschalt würde die Taste überall fehlen");
            continue;
        }
        if taken.insert(sc.id(), action.into()).is_some() {
            fail("Schon für einen anderen Befehl vergeben");
            continue;
        }
        if !windows::system() {
            continue;
        }
        let r = keys.on_shortcut(sc, move |h, _, e| {
            if e.state == ShortcutState::Pressed {
                control::act_later(h, action);
            }
        });
        if r.is_err() {
            fail("Ein anderes Programm benutzt diese Kombination");
        }
    }
    failed
}
