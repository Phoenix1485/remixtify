//! Symbol im Infobereich. Es bleibt sichtbar, wenn die Musik bei geschlossenem Fenster weiterläuft.
use crate::{App, control, windows};
use tauri::{
    AppHandle, Manager,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};

const ID: &str = "remixtify";

fn menu(h: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let english = control::settings(&h.state::<App>())["language"] == "en";
    let item = |id: &str, de: &str, en: &str| MenuItem::with_id(h, id, if english { en } else { de }, true, None::<&str>);
    Menu::with_items(
        h,
        &[
            &item("show", "Remixtify öffnen", "Open Remixtify")?,
            &item("mini", "Mini-Player", "Mini player")?,
            &PredefinedMenuItem::separator(h)?,
            &item("toggle", "Wiedergabe / Pause", "Play / pause")?,
            &item("next", "Nächster Titel", "Next song")?,
            &item("previous", "Vorheriger Titel", "Previous song")?,
            &PredefinedMenuItem::separator(h)?,
            &item("quit", "Beenden", "Quit")?,
        ],
    )
}

pub fn create(h: &AppHandle) -> tauri::Result<()> {
    if !windows::system() {
        return Ok(());
    }
    let mut b = TrayIconBuilder::with_id(ID)
        .tooltip("Remixtify")
        .menu(&menu(h)?)
        .show_menu_on_left_click(false)
        .on_menu_event(|h, e| control::act_later(h, e.id().as_ref()))
        .on_tray_icon_event(|t, e| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                control::act_later(t.app_handle(), "show");
            }
        });
    if let Some(i) = h.default_window_icon() {
        b = b.icon(i.clone());
    }
    b.build(h).map(drop)
}

/// Sprache der Einträge nachziehen.
pub fn refresh(h: &AppHandle) {
    if let (Some(t), Ok(m)) = (h.tray_by_id(ID), menu(h)) {
        let _ = t.set_menu(Some(m));
    }
}

/// Zeigt den laufenden Titel, sobald der Zeiger auf dem Symbol steht.
pub fn title(h: &AppHandle, now: Option<(&str, &str)>) {
    let Some(t) = h.tray_by_id(ID) else { return };
    let text = now.map_or("Remixtify".to_string(), |(title, artist)| format!("{title}, {artist}"));
    // Windows schneidet nach 127 Zeichen ab.
    let _ = t.set_tooltip(Some(text.chars().take(120).collect::<String>()));
}
