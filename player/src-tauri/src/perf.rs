use serde::Serialize;
use std::sync::Mutex;
use sysinfo::{Pid, ProcessRefreshKind, ProcessesToUpdate, System};

#[derive(Serialize, Debug, Clone, Copy, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Usage {
    /// Arbeitsspeicher, den nur der Hauptprozess belegt, in Bytes.
    pub app_bytes: u64,
    /// Dasselbe für alle Hilfsprozesse der WebView zusammen.
    pub webview_bytes: u64,
    /// Summe der Arbeitssätze. Von mehreren Prozessen geteilter Speicher zählt darin mehrfach.
    pub shared_bytes: u64,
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
        let mut u = Usage { app_bytes: 0, webview_bytes: 0, shared_bytes: 0, processes: tree.len(), cpu: 0.0 };
        for id in tree {
            let Some(p) = sys.process(id) else { continue };
            let own = private(id.as_u32()).unwrap_or(p.memory());
            u.shared_bytes += p.memory();
            if id == root { u.app_bytes = own } else { u.webview_bytes += own }
            u.cpu += p.cpu_usage() / cores;
        }
        u
    }
}

/// Privater Arbeitssatz, dieselbe Zahl wie in der Spalte „Arbeitsspeicher“ des Task-Managers.
#[cfg(windows)]
fn private(pid: u32) -> Option<u64> {
    #[repr(C)]
    #[derive(Default)]
    struct Counters {
        size: u32,
        faults: u32,
        usage: [usize; 9],
        private_working_set: usize,
        shared_commit: u64,
    }
    const QUERY_LIMITED: u32 = 0x1000;
    let mut c = Counters { size: size_of::<Counters>() as u32, ..Default::default() };
    unsafe {
        let process = OpenProcess(QUERY_LIMITED, 0, pid);
        if process.is_null() {
            return None;
        }
        let ok = K32GetProcessMemoryInfo(process, (&raw mut c).cast(), c.size);
        CloseHandle(process);
        (ok != 0 && c.private_working_set > 0).then_some(c.private_working_set as u64)
    }
}

#[cfg(not(windows))]
fn private(_: u32) -> Option<u64> {
    None
}

#[cfg(windows)]
unsafe extern "system" {
    fn OpenProcess(access: u32, inherit: i32, pid: u32) -> *mut std::ffi::c_void;
    fn CloseHandle(handle: *mut std::ffi::c_void) -> i32;
    fn K32GetProcessMemoryInfo(process: *mut std::ffi::c_void, counters: *mut std::ffi::c_void, size: u32) -> i32;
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

#[cfg(all(test, windows))]
mod tests {
    use super::*;

    #[test]
    fn private_memory_is_part_of_the_working_set() {
        let u = Meter::default().read();
        assert!(u.app_bytes > 0 && u.app_bytes < u.shared_bytes, "{u:?}");
    }
}
