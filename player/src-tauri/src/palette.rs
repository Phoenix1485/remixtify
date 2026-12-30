use serde::{Deserialize, Serialize};

/// Grund, Licht, Aktion. Alle drei sind auf festen Helligkeiten verankert, damit Text lesbar bleibt.
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Palette {
    pub ground: String,
    pub light: String,
    pub second: String,
    pub action: String,
}

fn to_lab(rgb: [u8; 3]) -> [f32; 3] {
    let l = rgb.map(|v| {
        let c = v as f32 / 255.0;
        if c <= 0.04045 { c / 12.92 } else { ((c + 0.055) / 1.055).powf(2.4) }
    });
    let a = (0.412_221_46 * l[0] + 0.536_332_55 * l[1] + 0.051_445_995 * l[2]).cbrt();
    let b = (0.211_903_5 * l[0] + 0.680_699_5 * l[1] + 0.107_396_96 * l[2]).cbrt();
    let c = (0.088_302_46 * l[0] + 0.281_718_85 * l[1] + 0.629_978_7 * l[2]).cbrt();
    [
        0.210_454_26 * a + 0.793_617_8 * b - 0.004_072_047 * c,
        1.977_998_5 * a - 2.428_592_2 * b + 0.450_593_7 * c,
        0.025_904_037 * a + 0.782_771_77 * b - 0.808_675_77 * c,
    ]
}

fn from_lch(l: f32, mut chroma: f32, hue: f32) -> String {
    loop {
        let (a, b) = (chroma * hue.cos(), chroma * hue.sin());
        let x = (l + 0.396_337_78 * a + 0.215_803_76 * b).powi(3);
        let y = (l - 0.105_561_346 * a - 0.063_854_17 * b).powi(3);
        let z = (l - 0.089_484_18 * a - 1.291_485_5 * b).powi(3);
        let rgb = [
            4.076_741_7 * x - 3.307_711_6 * y + 0.230_969_94 * z,
            -1.268_438 * x + 2.609_757_4 * y - 0.341_319_38 * z,
            -0.004_196_086_3 * x - 0.703_418_6 * y + 1.707_614_7 * z,
        ];
        if rgb.iter().all(|v| (-0.001..=1.001).contains(v)) || chroma < 0.005 {
            let h = rgb.map(|v| {
                let v = v.clamp(0.0, 1.0);
                let s = if v <= 0.003_130_8 { v * 12.92 } else { 1.055 * v.powf(1.0 / 2.4) - 0.055 };
                (s * 255.0).round() as u8
            });
            return format!("#{:02x}{:02x}{:02x}", h[0], h[1], h[2]);
        }
        chroma *= 0.94;
    }
}

/// `None` bei Graustufen, dann gilt das manuelle Farbschema weiter.
pub fn extract(img: &image::RgbImage) -> Option<Palette> {
    const BINS: usize = 24;
    let small = image::imageops::thumbnail(img, 64, 64);
    let mut hist = [(0f32, 0f32, 0f32); BINS];
    for p in small.pixels() {
        let [l, a, b] = to_lab(p.0);
        let c = (a * a + b * b).sqrt();
        if !(0.18..=0.93).contains(&l) || c < 0.025 {
            continue;
        }
        let h = b.atan2(a).rem_euclid(std::f32::consts::TAU);
        let i = (h / std::f32::consts::TAU * BINS as f32) as usize % BINS;
        hist[i].0 += 1.0;
        hist[i].1 += c;
        hist[i].2 += h;
    }
    let total: f32 = hist.iter().map(|b| b.0).sum();
    if total < 64.0 * 64.0 * 0.04 {
        return None;
    }
    let base = hist.iter().max_by(|a, b| a.0.total_cmp(&b.0))?;
    let (bh, bc) = (base.2 / base.0, base.1 / base.0);
    let distance = |h: f32| {
        let d = (h - bh).abs();
        d.min(std::f32::consts::TAU - d)
    };
    let accent = hist
        .iter()
        .filter(|b| b.0 > total * 0.03)
        .map(|b| (b.2 / b.0, b.1 / b.0, b.0))
        .filter(|(h, _, _)| distance(*h) > 0.6)
        .max_by(|a, b| (a.1 * a.2.sqrt()).total_cmp(&(b.1 * b.2.sqrt())));
    let (ah, ac) = accent.map_or((bh + 0.5, bc), |(h, c, _)| (h, c));
    Some(Palette {
        ground: from_lch(0.215, (bc * 0.45).clamp(0.02, 0.05), bh),
        light: from_lch(0.42, bc.clamp(0.07, 0.15), bh),
        second: from_lch(0.40, ac.clamp(0.06, 0.15), ah),
        action: from_lch(0.84, bc.clamp(0.06, 0.11), bh),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::{Rgb, RgbImage};

    fn hex_l(h: &str) -> f32 {
        let v = u32::from_str_radix(&h[1..], 16).unwrap();
        to_lab([(v >> 16) as u8, (v >> 8) as u8, v as u8])[0]
    }

    #[test]
    fn grayscale_keeps_manual_theme() {
        assert!(extract(&RgbImage::from_fn(80, 80, |x, _| Rgb([(x * 3) as u8; 3]))).is_none());
    }

    #[test]
    fn dominant_and_accent_are_separated() {
        let img = RgbImage::from_fn(90, 90, |x, _| if x < 60 { Rgb([40, 70, 170]) } else { Rgb([230, 90, 40]) });
        let p = extract(&img).unwrap();
        let v = u32::from_str_radix(&p.light[1..], 16).unwrap();
        assert!((v & 255) > (v >> 16), "Licht muss blau sein: {}", p.light);
        let v = u32::from_str_radix(&p.second[1..], 16).unwrap();
        assert!((v >> 16) > (v & 255), "Zweitlicht muss rot sein: {}", p.second);
        assert!(hex_l(&p.ground) < 0.25 && hex_l(&p.action) > 0.8);
    }
}
