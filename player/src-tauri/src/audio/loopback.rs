//! Misst den Ton der eigenen WebView, in der Spotify spielt. So reagieren die Szenen auch darauf im
//! Takt. Andere Programme sind nicht enthalten, gespeichert wird nichts.
use super::spectrum::Levels;
use std::sync::{Arc, Condvar, Mutex};

/// Nummer des WebView-Prozesses und ob gemessen werden soll.
#[derive(Clone, Default)]
pub struct Loopback(Arc<(Mutex<State>, Condvar)>);

#[derive(Clone, Copy, Default)]
struct State {
    process: u32,
    on: bool,
}

impl State {
    #[cfg_attr(not(windows), allow(dead_code))]
    fn ready(self) -> bool {
        self.on && self.process != 0
    }
}

impl Loopback {
    pub fn set(&self, on: bool) {
        self.0.0.lock().unwrap().on = on;
        self.0.1.notify_all();
    }

    /// Windows zählt die WebView nicht zum Prozessbaum der App, sie muss einzeln benannt sein.
    pub fn target(&self, process: u32) {
        self.0.0.lock().unwrap().process = process;
        self.0.1.notify_all();
    }

    #[cfg(windows)]
    fn wanted(&self) -> bool {
        self.0.0.lock().unwrap().ready()
    }

    #[cfg(windows)]
    pub fn run(&self, emit: impl Fn(Levels) + Send + 'static) {
        let me = self.clone();
        let _ = std::thread::Builder::new().name("loopback".into()).spawn(move || {
            crate::perf::background_thread();
            // Der Ersatz läge in einer zweiten Fassung von windows-core neben der von WebView2.
            #[allow(deprecated)]
            let _ = wasapi::initialize_mta();
            loop {
                let process = me.0.1.wait_while(me.0.0.lock().unwrap(), |s| !s.ready()).map(|s| s.process).unwrap_or(0);
                if let Err(e) = me.capture(process, &emit) {
                    log::warn!("Eigener Ton nicht messbar: {e}");
                    std::thread::sleep(std::time::Duration::from_secs(5));
                }
            }
        });
    }

    #[cfg(not(windows))]
    pub fn run(&self, _: impl Fn(Levels) + Send + 'static) {}

    #[cfg(windows)]
    fn capture(&self, process: u32, emit: &impl Fn(Levels)) -> Result<(), Box<dyn std::error::Error>> {
        use super::spectrum::Spectrum;
        use std::{collections::VecDeque, time::{Duration, Instant}};
        use wasapi::{AudioClient, Direction, SampleType, StreamMode, WaveFormat};

        const RATE: f64 = 48000.0;
        const FRAME: usize = 8;
        let format = WaveFormat::new(32, 32, SampleType::Float, RATE as usize, 2, None);
        let mut client = AudioClient::new_application_loopback_client(process, true).join()?;
        client.initialize_client(&format, Direction::Capture, StreamMode::EventsShared { autoconvert: true, buffer_duration_hns: 0 }, None)?;
        let event = client.set_get_eventhandle()?;
        let capture = client.get_audiocaptureclient()?;
        client.start_stream()?;
        let mut spectrum = Spectrum::new(RATE);
        let mut gain = Gain::default();
        let mut bytes: VecDeque<u8> = VecDeque::new();
        let mut last = Instant::now();
        while self.wanted() {
            // Schweigt die App, kommt kein Ereignis. Dann zählt die Pause als Stille.
            if event.wait_for_event(100).is_err() {
                spectrum.push(&[[0.0; 2]; 4800]);
            }
            while capture.get_next_packet_size()?.unwrap_or(0) > 0 {
                capture.read_from_device_to_deque(&mut bytes)?;
            }
            let whole = bytes.len() / FRAME * FRAME;
            let raw: Vec<u8> = bytes.drain(..whole).collect();
            let mut block: Vec<super::Frame> = raw
                .as_chunks::<FRAME>()
                .0
                .iter()
                .map(|b| [f32::from_le_bytes([b[0], b[1], b[2], b[3]]), f32::from_le_bytes([b[4], b[5], b[6], b[7]])])
                .collect();
            gain.apply(&mut block, RATE);
            spectrum.push(&block);
            if last.elapsed() >= Duration::from_millis(28) {
                last = Instant::now();
                emit(spectrum.analyse(0, RATE));
            }
        }
        client.stop_stream()?;
        Ok(())
    }
}

/// Gleicht die Lautstärke der App aus. Leise gestellte Musik bewegt die Szenen genauso wie laute.
#[derive(Default)]
struct Gain {
    peak: f32,
}

impl Gain {
    #[cfg_attr(not(windows), allow(dead_code))]
    fn apply(&mut self, block: &mut [super::Frame], rate: f64) {
        let top = block.iter().flatten().fold(0f32, |m, v| m.max(v.abs()));
        // Fällt in rund zehn Sekunden ab, damit leise Stellen leise bleiben.
        let fall = (-(block.len() as f64) / rate / 10.0).exp() as f32;
        self.peak = (self.peak * fall).max(top);
        // Unter -80 dB ist es Rauschen und keine Musik.
        if self.peak < 1e-4 {
            block.fill([0.0; 2]);
            return;
        }
        let k = 0.7 / self.peak;
        block.iter_mut().flatten().for_each(|v| *v *= k);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn quiet_playback_is_lifted_and_noise_is_not() {
        let mut g = Gain::default();
        let mut quiet = vec![[0.01f32, -0.01]; 480];
        g.apply(&mut quiet, 48000.0);
        assert!((quiet[0][0] - 0.7).abs() < 1e-3);
        let mut softer = vec![[0.005f32, 0.005]; 480];
        g.apply(&mut softer, 48000.0);
        assert!((0.34..0.37).contains(&softer[0][0]));
        let mut noise = vec![[0.00001f32; 2]; 480];
        Gain::default().apply(&mut noise, 48000.0);
        assert_eq!(noise[0], [0.0; 2]);
    }
}
