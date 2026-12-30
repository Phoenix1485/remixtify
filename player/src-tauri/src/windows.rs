use crate::{App, control};
use serde_json::json;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent};

const GROUND: tauri::webview::Color = tauri::webview::Color(16, 19, 38, 255);

/// Die ersten Angaben sind die Vorgaben von Tauri, die eigene Liste ersetzt sie. Danach folgt, was Speicher
/// spart: kleinerer Zwischenspeicher für kurzlebige Objekte, kein Reserveprozess, keine Hintergrunddienste.
/// Beide Fenster teilen sich ein Profil und müssen deshalb dieselben Angaben haben.
const BROWSER: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,SpareRendererForSitePerProcess \
     --autoplay-policy=no-user-gesture-required --js-flags=--optimize-for-size,--max-semi-space-size=2 \
     --disable-breakpad --disable-extensions --disable-background-networking";

/// So lange darf das Fenster im Hintergrund liegen, bevor die WebView Speicher abgeben soll.
const REST: std::time::Duration = std::time::Duration::from_secs(10);

/// Testläufe öffnen das Fenster außerhalb des sichtbaren Bereichs und ohne Fokus.
pub fn testing() -> bool {
    std::env::var_os("REMIXTIFY_TEST").is_some()
}

/// Infobereich und globale Tasten gehören dem ganzen Rechner. Tests belegen sie nur auf ausdrücklichen Wunsch.
pub fn system() -> bool {
    !testing() || std::env::var_os("REMIXTIFY_SYSTEM").is_some()
}

/// Der Fensterbau verwirft Positionen außerhalb aller Monitore, ein nachträgliches Setzen nicht.
fn park(w: &WebviewWindow) {
    if testing() {
        let _ = w.set_position(PhysicalPosition::new(-20000, -20000));
    }
}

pub fn main(h: &AppHandle) -> tauri::Result<WebviewWindow> {
    let mut b = WebviewWindowBuilder::new(h, "main", WebviewUrl::default())
        .title("Remixtify")
        .inner_size(1280.0, 800.0)
        .min_inner_size(390.0, 520.0)
        .visible(false)
        .additional_browser_args(BROWSER)
        .background_color(GROUND);
    #[cfg(target_os = "macos")]
    {
        b = b.title_bar_style(tauri::TitleBarStyle::Overlay).hidden_title(true);
    }
    #[cfg(not(target_os = "macos"))]
    {
        b = b.decorations(false).shadow(true);
    }
    if testing() {
        let dir = h.state::<App>().data.join("webview");
        b = b.focused(false).skip_taskbar(true).data_directory(dir);
    } else {
        b = b.center();
    }
    let w = b.build()?;
    park(&w);
    if !testing()
        && let Some(s) = h.state::<App>().db.get("window").ok().flatten()
        && let Ok(v) = serde_json::from_str::<[i64; 5]>(&s)
    {
        let on_screen = w.available_monitors().unwrap_or_default().iter().any(|m| {
            let (p, z) = (m.position(), m.size());
            v[0] + 100 > p.x as i64 && v[0] < p.x as i64 + z.width as i64 - 100 && v[1] >= p.y as i64 - 20 && v[1] < p.y as i64 + z.height as i64 - 100
        });
        if on_screen {
            let _ = w.set_position(PhysicalPosition::new(v[0] as i32, v[1] as i32));
            let _ = w.set_size(PhysicalSize::new(v[2] as u32, v[3] as u32));
        }
        if v[4] == 1 {
            let _ = w.maximize();
        }
    }
    Ok(w)
}

pub fn reveal(w: &WebviewWindow) {
    let _ = w.show();
    if !testing() {
        let _ = w.set_focus();
    }
}

/// Holt das Hauptfenster zurück, egal ob es minimiert, versteckt oder nur verdeckt ist.
pub fn show_main(h: &AppHandle) {
    let Some(w) = h.get_webview_window("main") else { return };
    if let Some(m) = h.get_webview_window("mini") {
        let _ = m.destroy();
    }
    let _ = w.unminimize();
    reveal(&w);
    low_memory(&w, false);
    let _ = w.emit("window", json!({ "hidden": false, "minimized": false }));
}

pub fn hide_main(h: &AppHandle) {
    let Some(w) = h.get_webview_window("main") else { return };
    remember(&w);
    let _ = w.hide();
    low_memory(&w, true);
    let _ = w.emit("window", json!({ "hidden": true }));
}

pub fn quit(h: &AppHandle) {
    if let Some(w) = h.get_webview_window("main") {
        remember(&w);
    }
    h.state::<App>().player.shutdown();
    h.exit(0);
}

/// Läuft Musik, entscheidet die Einstellung, ob sie weiterspielt. Beim ersten Mal fragt die Oberfläche.
/// Ein zweiter Klick auf Schließen beendet immer, auch wenn die Oberfläche hängt.
fn close_main(h: &AppHandle) -> bool {
    let app = h.state::<App>();
    let again = app.asked.lock().unwrap().replace(std::time::Instant::now()).is_some_and(|t| t.elapsed().as_secs() < 8);
    if !control::playing(&app) {
        quit(h);
        return true;
    }
    match control::settings(&app)["background"].as_str() {
        Some("quit") => quit(h),
        Some("stay") => {
            hide_main(h);
            return false;
        }
        _ if again => quit(h),
        _ => {
            if let Some(w) = h.get_webview_window("main") {
                let _ = w.unminimize();
                reveal(&w);
                let _ = w.emit("closing", ());
            }
            return false;
        }
    }
    true
}

pub fn mini(h: &AppHandle, open: bool, on_top: bool, square: bool) -> Result<(), String> {
    let main = h.get_webview_window("main");
    if !open {
        if let Some(m) = h.get_webview_window("mini") {
            let _ = m.destroy();
        }
        if let Some(w) = main {
            let _ = w.unminimize();
            reveal(&w);
            low_memory(&w, false);
        }
        return Ok(());
    }
    let size = if square { (360.0, 442.0) } else { (360.0, 104.0) };
    if let Some(m) = h.get_webview_window("mini") {
        let _ = m.set_always_on_top(on_top);
        let _ = m.set_size(tauri::LogicalSize::new(size.0, size.1));
        return Ok(());
    }
    let mut b = WebviewWindowBuilder::new(h, "mini", WebviewUrl::App("index.html?window=mini".into()))
        .title("Remixtify Mini-Player")
        .inner_size(size.0, size.1)
        .resizable(false)
        .additional_browser_args(BROWSER)
        .maximizable(false)
        .always_on_top(on_top)
        .background_color(GROUND)
        .focused(!testing());
    #[cfg(not(target_os = "macos"))]
    {
        b = b.decorations(false).shadow(true);
    }
    if testing() {
        let dir = h.state::<App>().data.join("webview");
        b = b.visible(false).skip_taskbar(true).data_directory(dir);
    } else if let Some(m) = main.as_ref().and_then(|w| w.current_monitor().ok().flatten()) {
        let s = m.scale_factor();
        let (p, z) = (m.position().to_logical::<f64>(s), m.size().to_logical::<f64>(s));
        b = b.position(p.x + z.width - size.0 - 24.0, p.y + z.height - size.1 - 72.0);
    }
    let mini = b.build().map_err(|e| e.to_string())?;
    if testing() {
        park(&mini);
        let _ = mini.show();
    }
    if let Some(w) = main {
        let _ = w.hide();
        low_memory(&w, true);
        let _ = w.emit("window", json!({ "hidden": true }));
    }
    Ok(())
}

/// Bittet WebView2, bei verstecktem Fenster Arbeitsspeicher freizugeben.
pub fn low_memory(w: &WebviewWindow, on: bool) {
    #[cfg(windows)]
    {
        let _ = w.with_webview(move |v| unsafe {
            use webview2_com::Microsoft::Web::WebView2::Win32::{
                COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL, ICoreWebView2_19,
            };
            use windows_core::Interface;
            if let Ok(core) = v.controller().CoreWebView2().and_then(|c| c.cast::<ICoreWebView2_19>()) {
                let _ = core.SetMemoryUsageTargetLevel(if on {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
                } else {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
                });
            }
        });
    }
    #[cfg(not(windows))]
    let _ = (w, on);
}

/// Nummer des Prozesses, in dem die WebView und damit auch ihr Ton läuft.
pub fn on_browser_process(w: &WebviewWindow, f: impl FnOnce(u32) + Send + 'static) {
    #[cfg(windows)]
    {
        let _ = w.with_webview(move |v| unsafe {
            let mut id = 0u32;
            if v.controller().CoreWebView2().and_then(|c| c.BrowserProcessId(&mut id)).is_ok() {
                f(id);
            }
        });
    }
    #[cfg(not(windows))]
    let _ = (w, f);
}

pub fn remember(w: &WebviewWindow) {
    if testing() || w.is_minimized().unwrap_or(true) || !w.is_visible().unwrap_or(false) {
        return;
    }
    let max = w.is_maximized().unwrap_or(false);
    let db = &w.state::<App>().db;
    let old = db.get("window").ok().flatten().and_then(|s| serde_json::from_str::<[i64; 5]>(&s).ok());
    let mut v = match (w.outer_position(), w.inner_size()) {
        (Ok(p), Ok(s)) => [p.x as i64, p.y as i64, s.width as i64, s.height as i64, max as i64],
        _ => return,
    };
    if let (true, Some(o)) = (max, old) {
        v[..4].copy_from_slice(&o[..4]);
    }
    let _ = db.put("window", &serde_json::to_string(&v).unwrap_or_default());
}

/// Wer gerade spielt oder arbeitet, bekommt den Speicher zurück. Beim Zurückkehren gilt sofort wieder der Normalzustand.
fn rest(w: &WebviewWindow, focused: bool) {
    if focused {
        return low_memory(w, false);
    }
    let w = w.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(REST).await;
        if !w.is_focused().unwrap_or(true) {
            low_memory(&w, true);
        }
    });
}

pub fn on_event(window: &tauri::Window, e: &WindowEvent) {
    let h = window.app_handle();
    let Some(w) = h.get_webview_window(window.label()) else { return };
    match e {
        WindowEvent::Resized(_) | WindowEvent::Focused(_) if window.label() == "main" => {
            let min = w.is_minimized().unwrap_or(false);
            let state = json!({
                "minimized": min,
                "maximized": w.is_maximized().unwrap_or(false),
                "fullscreen": w.is_fullscreen().unwrap_or(false),
                "focused": w.is_focused().unwrap_or(true) || testing(),
                "hidden": !w.is_visible().unwrap_or(true),
            });
            let app = h.state::<App>();
            if let WindowEvent::Focused(focused) = e {
                rest(&w, *focused);
            }
            if app.minimized.swap(min, std::sync::atomic::Ordering::Relaxed) != min {
                low_memory(&w, min);
            }
            let _ = w.emit("window", state);
        }
        WindowEvent::CloseRequested { api, .. } => {
            if window.label() == "main" {
                if !close_main(h) {
                    api.prevent_close();
                }
            } else if let Some(main) = h.get_webview_window("main") {
                low_memory(&main, false);
                reveal(&main);
            }
        }
        _ => {}
    }
}
