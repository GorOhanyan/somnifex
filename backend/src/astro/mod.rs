//! Shared astrology core on XALEN Ephemeris: time conversion with historical time zones, planet positions, signs.
//! Feature modules (natal, moon, horoscope…) build on these helpers.
pub mod geo;
pub mod moon;
pub mod natal;

use chrono::{NaiveDateTime, TimeZone, Utc};
use chrono_tz::Tz;
use serde::Serialize;
use std::sync::LazyLock;
use xalen_ephemeris::ephem::{Almanac, Body};
use xalen_ephemeris::time::JdUT1;

pub static ALMANAC: LazyLock<Almanac> = LazyLock::new(Almanac::default_vedic);

pub const SIGNS: [&str; 12] = ["Овен", "Телец", "Близнецы", "Рак", "Лев", "Дева", "Весы", "Скорпион", "Стрелец", "Козерог", "Водолей", "Рыбы"];
pub const SIGN_SLUGS: [&str; 12] = ["oven", "telec", "bliznecy", "rak", "lev", "deva", "vesy", "skorpion", "strelec", "kozerog", "vodolei", "ryby"];

/// The bodies of a Western chart, with Russian names and URL slugs.
pub const PLANETS: [(Body, &str, &str); 13] = [
    (Body::Sun, "Солнце", "solnce"),
    (Body::Moon, "Луна", "luna"),
    (Body::Mercury, "Меркурий", "merkurii"),
    (Body::Venus, "Венера", "venera"),
    (Body::Mars, "Марс", "mars"),
    (Body::Jupiter, "Юпитер", "yupiter"),
    (Body::Saturn, "Сатурн", "saturn"),
    (Body::Uranus, "Уран", "uran"),
    (Body::Neptune, "Нептун", "neptun"),
    (Body::Pluto, "Плутон", "pluton"),
    (Body::TrueNode, "Северный узел", "severnyi-uzel"),
    (Body::MeanApogee, "Лилит", "lilit"),
    (Body::Chiron, "Хирон", "hiron"),
];

/// Julian Day (UT) for a local civil date-time in an IANA zone, using the zone's historical rules
/// (DST changes in the USSR/Armenia etc.). Ambiguous times (DST fall-back) take the earlier instant;
/// non-existent times (spring-forward gap) are shifted forward by one hour.
pub fn jd_from_local(local: NaiveDateTime, tz: Tz) -> f64 {
    let utc = match tz.from_local_datetime(&local) {
        chrono::LocalResult::Single(t) => t.with_timezone(&Utc),
        chrono::LocalResult::Ambiguous(a, _) => a.with_timezone(&Utc),
        chrono::LocalResult::None => tz
            .from_local_datetime(&(local + chrono::Duration::hours(1)))
            .earliest()
            .map(|t| t.with_timezone(&Utc))
            .unwrap_or_else(|| Utc.from_utc_datetime(&local)),
    };
    jd_from_utc(utc)
}

pub fn jd_from_utc(t: chrono::DateTime<Utc>) -> f64 {
    t.timestamp() as f64 / 86400.0 + 2440587.5 + f64::from(t.timestamp_subsec_millis()) / 86_400_000.0
}

pub fn utc_from_jd(jd: f64) -> chrono::DateTime<Utc> {
    let ms = ((jd - 2440587.5) * 86_400_000.0).round() as i64;
    chrono::DateTime::from_timestamp_millis(ms).unwrap_or_default()
}

/// Tropical ecliptic longitude in degrees [0, 360).
pub fn longitude(body: Body, jd: f64) -> f64 {
    ALMANAC.geocentric_longitude_deg(body, JdUT1(jd)).unwrap_or(f64::NAN)
}

/// Daily motion in degrees (negative = retrograde), by central difference.
pub fn speed(body: Body, jd: f64) -> f64 {
    let d = longitude(body, jd + 0.5) - longitude(body, jd - 0.5);
    (d + 540.0).rem_euclid(360.0) - 180.0
}

#[derive(Debug, Clone, Serialize)]
pub struct Position {
    pub key: &'static str,
    pub name: &'static str,
    pub lon: f64,
    pub sign: usize,
    pub sign_name: &'static str,
    /// degree within the sign, 0..30
    pub deg: f64,
    pub speed: f64,
    pub retro: bool,
}

pub fn position(body: Body, name: &'static str, key: &'static str, jd: f64) -> Position {
    let lon = longitude(body, jd);
    let sp = speed(body, jd);
    let sign = sign_of(lon);
    Position { key, name, lon, sign, sign_name: SIGNS[sign], deg: lon - sign as f64 * 30.0, speed: sp, retro: sp < 0.0 }
}

pub fn all_positions(jd: f64) -> Vec<Position> {
    PLANETS.iter().map(|(b, n, k)| position(*b, n, k, jd)).collect()
}

pub fn sign_of(lon: f64) -> usize {
    ((lon.rem_euclid(360.0)) / 30.0).floor() as usize % 12
}

/// "15°42′" style degree within sign.
pub fn fmt_deg(deg: f64) -> String {
    let d = deg.floor();
    let m = ((deg - d) * 60.0).floor();
    format!("{}°{:02}′", d as i64, m as i64)
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::NaiveDate;

    #[test]
    fn moscow_1985_summer_time_is_utc_plus_4() {
        // Moscow used MSD (UTC+4) in summer 1985: 12:00 local = 08:00 UTC.
        let local = NaiveDate::from_ymd_opt(1985, 7, 1).unwrap().and_hms_opt(12, 0, 0).unwrap();
        let jd = jd_from_local(local, chrono_tz::Europe::Moscow);
        assert_eq!(utc_from_jd(jd).format("%H:%M").to_string(), "08:00");
    }

    #[test]
    fn j2000_sun_in_capricorn() {
        let p = all_positions(2451545.0);
        assert_eq!(p[0].sign_name, "Козерог");
        assert!(!p[0].retro);
    }
}
