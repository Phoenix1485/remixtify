pub mod analysis;
pub mod dsp;
pub mod engine;
pub mod loopback;
pub mod mixer;
pub mod output;
pub mod resample;
pub mod source;
pub mod spectrum;
pub mod synth;

pub type Frame = [f32; 2];
