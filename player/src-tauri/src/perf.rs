use serde::Serialize;
use std::sync::Mutex;
use sysinfo::{Pid, ProcessRefreshKind, ProcessesToUpdate, System};

#[derive(Serialize, Debug, Clone, Copy, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Usage {
    /// Arbeitssatz des Hauptprozesses in Bytes.
    pub app_bytes: u64,
    /// Arbeitssatz aller Hilfsprozesse der WebView in Bytes.
    pub webview_bytes: u64,
    pub processes: usize,
    /// Prozent der gesamten Rechenleistung aller Kerne.
    pub cpu: f32,
}

pub struct Meter(Mutex<System>);

impl Default for Meter {
    fn default() -> Self {
        Self(Mutex::new(System::new()))
    }
}

impl Meter {
    pub fn read(&self) -> Usage {
        let mut sys = self.0.lock().unwrap_or_else(|p| p.into_inner());
        sys.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing().with_cpu().with_memory());
        let root = Pid::from_u32(std::process::id());
        let mut tree = vec![root];
        let mut i = 0;
        while i < tree.len() {
            let parent = tree[i];
            tree.extend(sys.processes().iter().filter(|(_, p)| p.parent() == Some(parent)).map(|(id, _)| *id));
            i += 1;
        }
        let cores = std::thread::available_parallelism().map_or(1, |n| n.get()) as f32;
        let mut u = Usage { app_bytes: 0, webview_bytes: 0, processes: tree.len(), cpu: 0.0 };
        for id in tree {
            let Some(p) = sys.process(id) else { continue };
            if id == root { u.app_bytes = p.memory() } else { u.webview_bytes += p.memory() }
            u.cpu += p.cpu_usage() / cores;
        }
        u
    }
}

#[cfg(windows)]
unsafe extern "system" {
    fn GetCurrentThread() -> *mut std::ffi::c_void;
    fn SetThreadPriority(thread: *mut std::ffi::c_void, priority: i32) -> i32;
}

/// Hintergrundmodus für CPU, Datenträger und Speicher, damit Analysen ein laufendes Spiel nicht stören.
pub fn background_thread() {
    #[cfg(windows)]
    unsafe {
        const THREAD_MODE_BACKGROUND_BEGIN: i32 = 0x0001_0000;
        SetThreadPriority(GetCurrentThread(), THREAD_MODE_BACKGROUND_BEGIN);
    }
}
