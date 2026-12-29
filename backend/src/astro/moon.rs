//! Лунный календарь на XALEN: фаза, лунные дни (от восхода Луны), Луна в знаке, Луна без курса,
//! затмения, стрижки, посевной календарь, лунный день рождения.
//!
//! Эндпоинты (`/api/moon`):
//! * `GET /day?date=YYYY-MM-DD&lat&lon&tz`
//! * `GET /month?year&month&lat&lon&tz`
//! * `GET|POST /birthday?date&time&lat&lon&tz`
//! * `GET /days` (справочник 30 лунных дней), `GET /days/{n}`
//!
//! Правила стрижек и посева лежат в `data/moon/rules.json` (встроены при сборке, чтобы тесты были автономны),
//! тексты лунных дней, знаков и фаз читаются из `data/moon/*.json` при первом обращении.
use crate::astro::{ALMANAC, SIGNS, SIGN_SLUGS, PLANETS, jd_from_local, longitude, utc_from_jd};
use crate::error::{ApiError, ApiResult};
use crate::AppState;
use axum::{
    extract::{Path, Query, State},
    routing::get,
    Json, Router,
};
use chrono::{Datelike, Duration, NaiveDate, NaiveTime};
use chrono_tz::Tz;
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::{LazyLock, OnceLock};
use xalen_ephemeris::ephem::eclipse::{find_lunar_eclipses, find_solar_eclipses, LunarEclipseType, SolarEclipseType};
use xalen_ephemeris::ephem::Body;
use xalen_ephemeris::time::JdUT1;

const MOSCOW: (f64, f64) = (55.7558, 37.6173);
const HOUR: f64 = 1.0 / 24.0;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/day", get(day_h))
        .route("/month", get(month_h))
        .route("/birthday", get(birthday_get).post(birthday_post))
        .route("/days", get(days_list))
        .route("/days/{n}", get(day_info))
}

// ───────────────────────────── данные ─────────────────────────────

#[derive(Deserialize)]
struct HaircutRules {
    sign_score: HashMap<String, i32>,
    sign_reason: HashMap<String, String>,
    bad_days: Vec<u32>,
    good_days: Vec<u32>,
    penalties: HashMap<String, i32>,
    day_score: HashMap<String, i32>,
    thresholds: HashMap<String, i32>,
}
#[derive(Deserialize)]
struct GardenRules {
    fertility: HashMap<String, String>,
    water_signs: Vec<String>,
    dry_signs: Vec<String>,
    bad_days: Vec<u32>,
}
#[derive(Deserialize)]
struct Rules {
    haircut: HaircutRules,
    garden: GardenRules,
}
static RULES: LazyLock<Rules> =
    LazyLock::new(|| serde_json::from_str(include_str!("../../../data/moon/rules.json")).expect("data/moon/rules.json"));

#[derive(Default)]
struct Content {
    days: Vec<Value>,
    signs: Vec<Value>,
    phases: Vec<Value>,
    rules: Value,
}
static CONTENT: OnceLock<Content> = OnceLock::new();
fn content(st: &AppState) -> &'static Content {
    CONTENT.get_or_init(|| {
        let dir = st.cfg.data_dir.join("moon");
        let rd = |f: &str| -> Value {
            std::fs::read_to_string(dir.join(f)).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(Value::Null)
        };
        let arr = |v: Value| v.as_array().cloned().unwrap_or_default();
        Content { days: arr(rd("days.json")), signs: arr(rd("signs.json")), phases: arr(rd("phases.json")), rules: rd("rules.json") }
    })
}

// ───────────────────────────── параметры ─────────────────────────────

struct Place {
    lat: f64,
    lon: f64,
    tz: Tz,
}
fn place(lat: Option<f64>, lon: Option<f64>, tz: Option<&str>) -> ApiResult<Place> {
    let lat = lat.unwrap_or(MOSCOW.0);
    let lon = lon.unwrap_or(MOSCOW.1);
    if !(-90.0..=90.0).contains(&lat) || !(-180.0..=180.0).contains(&lon) {
        return Err(ApiError::bad("bad_place", "Широта должна быть от −90 до 90, долгота от −180 до 180"));
    }
    let tz = match tz.filter(|s| !s.is_empty()) {
        Some(s) => s.parse::<Tz>().map_err(|_| ApiError::bad("bad_tz", "Неизвестный часовой пояс, например Europe/Moscow"))?,
        None => chrono_tz::Europe::Moscow,
    };
    Ok(Place { lat, lon, tz })
}
fn parse_date(s: &str) -> ApiResult<NaiveDate> {
    NaiveDate::parse_from_str(s, "%Y-%m-%d").map_err(|_| ApiError::bad("bad_date", "Дата должна быть в формате ГГГГ-ММ-ДД"))
}

// ───────────────────────────── астрономия ─────────────────────────────

fn wrap360(x: f64) -> f64 {
    x.rem_euclid(360.0)
}
fn wrap180(x: f64) -> f64 {
    (x + 540.0).rem_euclid(360.0) - 180.0
}
fn moon_lon(jd: f64) -> f64 {
    longitude(Body::Moon, jd)
}
/// Элонгация Луны от Солнца, 0..360 (0 новолуние, 180 полнолуние).
pub fn elongation(jd: f64) -> f64 {
    wrap360(moon_lon(jd) - longitude(Body::Sun, jd))
}
fn sign_at(jd: f64) -> usize {
    crate::astro::sign_of(moon_lon(jd))
}
fn illumination(elong: f64) -> f64 {
    (1.0 - elong.to_radians().cos()) / 2.0
}

const PHASE_KEYS: [&str; 8] =
    ["new", "waxing_crescent", "first_quarter", "waxing_gibbous", "full", "waning_gibbous", "last_quarter", "waning_crescent"];
/// Ключ фазы: четыре «узловые» фазы занимают ±6° (около суток), между ними серпы и «горбатые» фазы.
fn phase_key(e: f64) -> &'static str {
    match e {
        e if !(6.0..354.0).contains(&e) => "new",
        e if e < 84.0 => "waxing_crescent",
        e if e <= 96.0 => "first_quarter",
        e if e < 174.0 => "waxing_gibbous",
        e if e <= 186.0 => "full",
        e if e < 264.0 => "waning_gibbous",
        e if e <= 276.0 => "last_quarter",
        _ => "waning_crescent",
    }
}
fn phase_index(key: &str) -> usize {
    PHASE_KEYS.iter().position(|k| *k == key).unwrap_or(0)
}

/// Момент, когда функция `f` меняет знак между `a` и `b` (метод половинного деления).
fn bisect(a: f64, b: f64, f: impl Fn(f64) -> f64) -> f64 {
    let (mut lo, mut hi) = (a, b);
    let flo = f(lo);
    for _ in 0..28 {
        let mid = (lo + hi) / 2.0;
        if (f(mid) <= 0.0) == (flo <= 0.0) { lo = mid } else { hi = mid }
    }
    (lo + hi) / 2.0
}

/// Момент смены знака Луны, ближайший от `jd` в направлении `dir` (+1 вперёд, −1 назад).
fn sign_change(jd: f64, dir: f64) -> f64 {
    let s0 = sign_at(jd);
    let mut t = jd;
    for _ in 0..(5 * 24) {
        let n = t + dir * HOUR;
        if sign_at(n) != s0 {
            let (a, b) = if dir > 0.0 { (t, n) } else { (n, t) };
            // знак «внутри» = s0
            return bisect(a, b, |x| if sign_at(x) == s0 { -1.0 } else { 1.0 });
        }
        t = n;
    }
    t
}

const ASPECTS: [(f64, &str); 8] = [
    (0.0, "соединение"),
    (60.0, "секстиль"),
    (90.0, "квадрат"),
    (120.0, "трин"),
    (180.0, "оппозиция"),
    (240.0, "трин"),
    (270.0, "квадрат"),
    (300.0, "секстиль"),
];

#[derive(Clone)]
struct LastAspect {
    jd: f64,
    planet: &'static str,
    aspect: &'static str,
    angle: f64,
}

/// Последний точный мажорный аспект Луны к Солнцу…Плутону внутри пребывания в знаке `[entry, exit]`.
fn last_aspect(entry: f64, exit: f64) -> Option<LastAspect> {
    let bodies: Vec<(Body, &'static str)> = PLANETS
        .iter()
        .filter(|(b, _, _)| !matches!(b, Body::Moon | Body::TrueNode | Body::MeanApogee | Body::Chiron))
        .map(|(b, n, _)| (*b, *n))
        .collect();
    let mut best: Option<LastAspect> = None;
    let steps = ((exit - entry) / HOUR).ceil() as usize + 1;
    let mut prev_t = entry;
    let mut prev_m = moon_lon(entry);
    let mut prev_p: Vec<f64> = bodies.iter().map(|(b, _)| longitude(*b, entry)).collect();
    for i in 1..=steps {
        let t = (entry + i as f64 * HOUR).min(exit);
        let m = moon_lon(t);
        let p: Vec<f64> = bodies.iter().map(|(b, _)| longitude(*b, t)).collect();
        for (k, (body, name)) in bodies.iter().enumerate() {
            for (ang, an) in ASPECTS {
                let f0 = wrap180(prev_m - prev_p[k] - ang);
                let f1 = wrap180(m - p[k] - ang);
                if f0 < 0.0 && f1 >= 0.0 && f0 > -30.0 && f1 < 30.0 {
                    let body = *body;
                    let at = bisect(prev_t, t, |x| wrap180(moon_lon(x) - longitude(body, x) - ang));
                    if best.as_ref().is_none_or(|b| at > b.jd) && at > entry && at <= exit {
                        best = Some(LastAspect { jd: at, planet: name, aspect: an, angle: if ang > 180.0 { 360.0 - ang } else { ang } });
                    }
                }
            }
        }
        prev_t = t;
        prev_m = m;
        prev_p = p;
        if t >= exit {
            break;
        }
    }
    best
}

#[derive(Clone)]
struct Stay {
    sign: usize,
    entry: f64,
    exit: f64,
    last: Option<LastAspect>,
}
impl Stay {
    fn voc_start(&self) -> f64 {
        self.last.as_ref().map(|a| a.jd).unwrap_or(self.entry)
    }
}
fn stays_between(from: f64, to: f64) -> Vec<Stay> {
    let mut out = vec![];
    let mut t = from;
    loop {
        let entry = sign_change(t + 1e-6, -1.0);
        let exit = sign_change(t + 1e-6, 1.0);
        out.push(Stay { sign: sign_at(t), entry, exit, last: last_aspect(entry, exit) });
        if exit > to {
            break;
        }
        t = exit + 0.01;
    }
    out
}

/// Восходы Луны (UT) в интервале `[from, to]`, каждый — как «начало лунных суток».
fn moonrises(from: f64, to: f64, lat: f64, lon: f64) -> Vec<f64> {
    let mut out = vec![];
    let mut t = from;
    while t < to {
        match ALMANAC.rise_transit_set_next(Body::Moon, JdUT1(t), lat, lon, 0.0) {
            Ok(r) => match r.rise {
                Some(rise) if rise.0 > t => {
                    if rise.0 > to {
                        break;
                    }
                    out.push(rise.0);
                    t = rise.0 + 0.1;
                }
                _ => t += 1.0,
            },
            Err(_) => t += 1.0,
        }
    }
    out
}
/// Номер лунного дня на момент восхода: 1 — первые 12° элонгации, … 30 — последние.
fn lunar_day_at(jd: f64) -> u32 {
    ((elongation(jd) / 12.0).floor() as u32 + 1).min(30)
}

#[derive(Clone)]
struct PhaseEvent {
    jd: f64,
    key: &'static str,
}
fn phase_events(from: f64, to: f64) -> Vec<PhaseEvent> {
    let unwrapped = |jd: f64| -> f64 { elongation(jd) };
    let q = |jd: f64| (unwrapped(jd) / 90.0).floor() as i64;
    let mut out = vec![];
    let step = 3.0 * HOUR;
    let mut t = from;
    while t < to {
        let n = (t + step).min(to);
        let (a, b) = (q(t), q(n));
        if a != b {
            // пересекли 0/90/180/270°; цель — граница четверти b (b==0 → 0°)
            let target = (b * 90) as f64;
            let at = bisect(t, n, |x| {
                let e = elongation(x);
                let d = wrap180(e - target);
                d
            });
            let key = match b {
                0 => "new",
                1 => "first_quarter",
                2 => "full",
                _ => "last_quarter",
            };
            out.push(PhaseEvent { jd: at, key });
        }
        t = n;
    }
    out
}

// ───────────────────────────── локальное время ─────────────────────────────

fn local(jd: f64, tz: Tz) -> chrono::NaiveDateTime {
    utc_from_jd(jd).with_timezone(&tz).naive_local()
}
fn iso(jd: f64, tz: Tz) -> String {
    local(jd, tz).format("%Y-%m-%dT%H:%M").to_string()
}
fn day_bounds(d: NaiveDate, tz: Tz) -> (f64, f64) {
    let s = jd_from_local(d.and_time(NaiveTime::MIN), tz);
    let e = jd_from_local((d + Duration::days(1)).and_time(NaiveTime::MIN), tz);
    (s, e)
}

// ───────────────────────────── расчёт диапазона ─────────────────────────────

struct Eclip {
    jd: f64,
    solar: bool,
    kind: &'static str,
}

fn eclipses(from: f64, to: f64) -> Vec<Eclip> {
    let mut v: Vec<Eclip> = find_lunar_eclipses(&ALMANAC, from, to)
        .into_iter()
        .map(|e| Eclip {
            jd: e.jd_maximum,
            solar: false,
            kind: match e.eclipse_type {
                LunarEclipseType::Penumbral => "полутеневое",
                LunarEclipseType::Partial => "частное",
                LunarEclipseType::Total => "полное",
            },
        })
        .collect();
    v.extend(find_solar_eclipses(&ALMANAC, from, to).into_iter().map(|e| Eclip {
        jd: e.jd_maximum,
        solar: true,
        kind: match e.eclipse_type {
            SolarEclipseType::Partial => "частное",
            SolarEclipseType::Annular => "кольцеобразное",
            SolarEclipseType::Total => "полное",
            SolarEclipseType::Hybrid => "гибридное",
        },
    }));
    v
}

struct Range {
    rises: Vec<(f64, u32)>,
    stays: Vec<Stay>,
    events: Vec<PhaseEvent>,
    eclipses: Vec<Eclip>,
}
fn build_range(s: f64, e: f64, p: &Place) -> Range {
    let rises = moonrises(s - 2.0, e + 2.0, p.lat, p.lon).into_iter().map(|r| (r, lunar_day_at(r))).collect();
    Range { rises, stays: stays_between(s, e), events: phase_events(s, e), eclipses: eclipses(s, e) }
}

fn phase_name(c: &Content, key: &str) -> String {
    c.phases.iter().find(|p| p["key"] == key).and_then(|p| p["name"].as_str()).unwrap_or(key).to_string()
}
fn day_name(c: &Content, n: u32) -> String {
    c.days.iter().find(|d| d["n"] == n).and_then(|d| d["name"].as_str()).unwrap_or("").to_string()
}

fn rating_str(score: i32, good: i32, bad: i32) -> &'static str {
    if score >= good {
        "good"
    } else if score <= bad {
        "bad"
    } else {
        "neutral"
    }
}

/// Оценка дня для стрижки. Возвращает (рейтинг, баллы, причины).
fn haircut_rating(sign: usize, lunar_day: u32, voc: bool, new_full: bool, eclipse: bool) -> (&'static str, i32, Vec<String>) {
    let h = &RULES.haircut;
    let name = SIGNS[sign];
    let mut score = *h.sign_score.get(name).unwrap_or(&0);
    let mut why = vec![h.sign_reason.get(name).cloned().unwrap_or_default()];
    if h.bad_days.contains(&lunar_day) {
        score += h.day_score["bad"];
        why.push(format!("{}-й лунный день традиционно считается неблагоприятным для стрижки", lunar_day));
    } else if h.good_days.contains(&lunar_day) {
        score += h.day_score["good"];
        why.push(format!("{}-й лунный день благоприятен для стрижки", lunar_day));
    }
    if voc {
        score -= h.penalties["voc_any"];
        why.push("в течение дня Луна без курса".into());
    }
    if new_full {
        score -= h.penalties["new_moon_day"];
        why.push("день новолуния или полнолуния: стричься не советуют".into());
    }
    if eclipse {
        score -= h.penalties["eclipse_day"];
        why.push("день затмения: стричься не советуют".into());
    }
    let mut r = rating_str(score, h.thresholds["good"], h.thresholds["bad"]);
    if h.bad_days.contains(&lunar_day) {
        r = "bad"; // неблагоприятный лунный день перевешивает знак
    }
    (r, score, why)
}

/// Оценка дня для посадок и работ в саду.
fn garden_rating(sign: usize, waxing: bool, lunar_day: u32, rest: bool) -> (&'static str, Vec<&'static str>, Vec<&'static str>) {
    let g = &RULES.garden;
    let name = SIGNS[sign];
    let fert = g.fertility.get(name).map(String::as_str).unwrap_or("умеренный");
    let mut tips = vec![];
    let mut avoid = vec![];
    if rest {
        avoid.push("Сеять, сажать и пересаживать: в день новолуния, полнолуния и затмения растениям даётся покой");
        tips.push("Можно заниматься уборкой участка и планированием");
        return ("bad", tips, avoid);
    }
    let bad_day = g.bad_days.contains(&lunar_day);
    let rating = match (fert, bad_day) {
        ("плодородный", false) => "good",
        ("плодородный", true) | ("умеренный", false) => "neutral",
        _ => "bad",
    };
    if rating != "bad" {
        if waxing {
            tips.push("Сеять и сажать культуры с урожаем над землёй: зелень, капусту, томаты, огурцы");
        } else {
            tips.push("Сеять и сажать корнеплоды, лук, чеснок; делить и пересаживать многолетники");
        }
    } else {
        avoid.push("Сеять и сажать: знак неплодородный");
        tips.push(if waxing {
            "Полоть, рыхлить, бороться с сорняками и вредителями"
        } else {
            "Обрезать, прореживать, полоть и бороться с вредителями"
        });
    }
    if bad_day {
        avoid.push("Начинать новые посадки: неблагоприятный лунный день");
    }
    if g.water_signs.iter().any(|s| s == name) {
        tips.push("Полив и жидкие подкормки действуют лучше обычного");
    }
    if !waxing && g.dry_signs.iter().any(|s| s == name) {
        tips.push("Собирать урожай на хранение, сушить и заготавливать");
    }
    (rating, tips, avoid)
}

fn day_json(c: &Content, d: NaiveDate, p: &Place, r: &Range) -> Value {
    let tz = p.tz;
    let (s, e) = day_bounds(d, tz);
    let noon = (s + e) / 2.0;
    let el = elongation(noon);
    let key = {
        // фаза дня: если в сутках есть точная фаза — берём её
        let ev = r.events.iter().find(|x| x.jd >= s && x.jd < e);
        ev.map(|x| x.key).unwrap_or_else(|| phase_key(el))
    };
    let waxing = el < 180.0;

    // лунные дни, действующие в сутках
    let mut ld = vec![];
    for (i, (rise, n)) in r.rises.iter().enumerate() {
        let end = r.rises.get(i + 1).map(|x| x.0);
        if *rise >= e || end.is_some_and(|x| x <= s) {
            continue;
        }
        ld.push(json!({
            "n": n, "name": day_name(c, *n),
            "start": iso(*rise, tz), "end": end.map(|x| iso(x, tz)),
            "starts_today": *rise >= s,
            "ends_today": end.is_some_and(|x| x < e),
        }));
    }
    let lunar_day_noon = r.rises.iter().rev().find(|(t, _)| *t <= noon).map(|x| x.1).unwrap_or_else(|| ((el / 12.0).floor() as u32 + 1).min(30));

    // знаки
    let mut signs = vec![];
    let mut voc = vec![];
    let mut sign_noon = sign_at(noon);
    for st in &r.stays {
        if st.entry >= e || st.exit <= s {
            continue;
        }
        if st.entry <= noon && noon < st.exit {
            sign_noon = st.sign;
        }
        signs.push(json!({
            "sign": SIGNS[st.sign], "slug": SIGN_SLUGS[st.sign],
            "from": iso(st.entry, tz), "to": iso(st.exit, tz),
            "enters_today": st.entry >= s, "leaves_today": st.exit < e,
        }));
        let vs = st.voc_start();
        if vs < e && st.exit > s {
            voc.push(json!({
                "start": iso(vs, tz), "end": iso(st.exit, tz),
                "hours": ((st.exit - vs) * 24.0 * 10.0).round() / 10.0,
                "sign": SIGNS[st.sign],
                "next_sign": SIGNS[(st.sign + 1) % 12],
                "from_ingress": st.last.is_none(),
                "last_aspect": st.last.as_ref().map(|a| json!({
                    "time": iso(a.jd, tz), "planet": a.planet, "aspect": a.aspect, "angle": a.angle })),
                "starts_today": vs >= s, "ends_today": st.exit < e,
            }));
        }
    }
    let events: Vec<Value> = r
        .events
        .iter()
        .filter(|x| x.jd >= s && x.jd < e)
        .map(|x| json!({ "key": x.key, "name": phase_name(c, x.key), "time": iso(x.jd, tz) }))
        .collect();
    let ecl: Vec<Value> = r
        .eclipses
        .iter()
        .filter(|x| x.jd >= s && x.jd < e)
        .map(|x| json!({
            "kind": if x.solar { "solar" } else { "lunar" },
            "name": format!("{} {} затмение", if x.solar { "Солнечное" } else { "Лунное" }, x.kind),
            "type": x.kind, "time": iso(x.jd, tz),
        }))
        .collect();
    let has_new_full = events.iter().any(|v| v["key"] == "new" || v["key"] == "full");
    let (hr, hs, hw) = haircut_rating(sign_noon, lunar_day_noon, !voc.is_empty(), has_new_full, !ecl.is_empty());
    let (gr, gtips, gavoid) = garden_rating(sign_noon, waxing, lunar_day_noon, has_new_full || !ecl.is_empty());

    json!({
        "date": d.format("%Y-%m-%d").to_string(),
        "weekday": d.weekday().num_days_from_monday(),
        "tz": tz.name(),
        "phase": {
            "key": key, "name": phase_name(c, key), "index": phase_index(key),
            "elongation": (el * 100.0).round() / 100.0,
            "illumination": (illumination(el) * 1000.0).round() / 10.0,
            "waxing": waxing,
            "fraction": el / 360.0,
        },
        "sign": { "name": SIGNS[sign_noon], "slug": SIGN_SLUGS[sign_noon] },
        "signs": signs,
        "lunar_day": lunar_day_noon,
        "lunar_day_name": day_name(c, lunar_day_noon),
        "lunar_days": ld,
        "void_of_course": voc,
        "events": events,
        "eclipses": ecl,
        "haircut": {
            "rating": hr, "score": hs, "reasons": hw,
            "effect": if waxing { "после стрижки волосы будут расти быстрее" } else { "после стрижки волосы будут расти медленнее" },
        },
        "garden": { "rating": gr, "tips": gtips, "avoid": gavoid, "waxing": waxing },
    })
}

fn range_days(c: &Content, from: NaiveDate, to: NaiveDate, p: &Place) -> Vec<Value> {
    let (s, _) = day_bounds(from, p.tz);
    let (_, e) = day_bounds(to, p.tz);
    let r = build_range(s, e, p);
    let mut out = vec![];
    let mut d = from;
    while d <= to {
        out.push(day_json(c, d, p, &r));
        d += Duration::days(1);
    }
    out
}

// ───────────────────────────── HTTP ─────────────────────────────

#[derive(Deserialize)]
struct DayQ {
    date: Option<String>,
    lat: Option<f64>,
    lon: Option<f64>,
    tz: Option<String>,
}
async fn day_h(State(st): State<AppState>, Query(q): Query<DayQ>) -> ApiResult<Json<Value>> {
    let p = place(q.lat, q.lon, q.tz.as_deref())?;
    let d = match q.date.as_deref().filter(|s| !s.is_empty()) {
        Some(s) => parse_date(s)?,
        None => chrono::Utc::now().with_timezone(&p.tz).date_naive(),
    };
    if !(1900..=2100).contains(&d.year()) {
        return Err(ApiError::bad("bad_date", "Поддерживаются годы с 1900 по 2100"));
    }
    let c = content(&st);
    let v = tokio::task::spawn_blocking(move || range_days(c, d, d, &p).remove(0)).await.map_err(ApiError::internal)?;
    Ok(Json(v))
}

/// Кэш готовых месяцев: расчёт месяца занимает секунды, а результат от даты и места не меняется.
static MONTHS: LazyLock<std::sync::Mutex<HashMap<String, Value>>> = LazyLock::new(Default::default);

#[derive(Deserialize)]
struct MonthQ {
    year: Option<i32>,
    month: Option<u32>,
    lat: Option<f64>,
    lon: Option<f64>,
    tz: Option<String>,
}
async fn month_h(State(st): State<AppState>, Query(q): Query<MonthQ>) -> ApiResult<Json<Value>> {
    let p = place(q.lat, q.lon, q.tz.as_deref())?;
    let now = chrono::Utc::now().with_timezone(&p.tz).date_naive();
    let year = q.year.unwrap_or(now.year());
    let month = q.month.unwrap_or(now.month());
    if !(1900..=2100).contains(&year) || !(1..=12).contains(&month) {
        return Err(ApiError::bad("bad_date", "Укажите год 1900–2100 и месяц 1–12"));
    }
    let first = NaiveDate::from_ymd_opt(year, month, 1).unwrap();
    let last = if month == 12 { NaiveDate::from_ymd_opt(year + 1, 1, 1) } else { NaiveDate::from_ymd_opt(year, month + 1, 1) }.unwrap() - Duration::days(1);
    let c = content(&st);
    let key = format!("{year}-{month}-{:.3}-{:.3}-{}", p.lat, p.lon, p.tz.name());
    if let Some(v) = MONTHS.lock().unwrap().get(&key) {
        return Ok(Json(v.clone()));
    }
    let days = tokio::task::spawn_blocking(move || range_days(c, first, last, &p)).await.map_err(ApiError::internal)?;
    let v = json!({ "year": year, "month": month, "first_weekday": first.weekday().num_days_from_monday(), "days": days });
    let mut cache = MONTHS.lock().unwrap();
    if cache.len() > 200 {
        cache.clear();
    }
    cache.insert(key, v.clone());
    Ok(Json(v))
}

#[derive(Deserialize)]
struct BirthQ {
    date: Option<String>,
    time: Option<String>,
    lat: Option<f64>,
    lon: Option<f64>,
    tz: Option<String>,
}
async fn birthday_get(State(st): State<AppState>, Query(q): Query<BirthQ>) -> ApiResult<Json<Value>> {
    birthday(&st, q).await
}
async fn birthday_post(State(st): State<AppState>, Json(q): Json<BirthQ>) -> ApiResult<Json<Value>> {
    birthday(&st, q).await
}
async fn birthday(st: &AppState, q: BirthQ) -> ApiResult<Json<Value>> {
    let p = place(q.lat, q.lon, q.tz.as_deref())?;
    let date = parse_date(q.date.as_deref().unwrap_or(""))?;
    if !(1900..=2100).contains(&date.year()) {
        return Err(ApiError::bad("bad_date", "Поддерживаются годы с 1900 по 2100"));
    }
    let (time, known) = match q.time.as_deref().filter(|s| !s.is_empty()) {
        Some(t) => (NaiveTime::parse_from_str(t, "%H:%M").map_err(|_| ApiError::bad("bad_time", "Время должно быть в формате ЧЧ:ММ"))?, true),
        None => (NaiveTime::from_hms_opt(12, 0, 0).unwrap(), false),
    };
    let c = content(st);
    let v = tokio::task::spawn_blocking(move || birth_json(c, date, time, known, &p)).await.map_err(ApiError::internal)?;
    Ok(Json(v))
}

fn birth_json(c: &Content, date: NaiveDate, time: NaiveTime, known: bool, p: &Place) -> Value {
    let jd = jd_from_local(date.and_time(time), p.tz);
    let rises = moonrises(jd - 3.0, jd + 3.0, p.lat, p.lon);
    let prev = rises.iter().rev().find(|r| **r <= jd).copied();
    let next = rises.iter().find(|r| **r > jd).copied();
    let el = elongation(jd);
    let n = prev.map(lunar_day_at).unwrap_or_else(|| ((el / 12.0).floor() as u32 + 1).min(30));
    let sign = sign_at(jd);
    let sun = crate::astro::sign_of(longitude(Body::Sun, jd));
    let key = phase_key(el);
    json!({
        "lunar_day": n,
        "lunar_day_name": day_name(c, n),
        "info": c.days.iter().find(|d| d["n"] == n).cloned().unwrap_or(Value::Null),
        "day_start": prev.map(|x| iso(x, p.tz)),
        "day_end": next.map(|x| iso(x, p.tz)),
        "moon_sign": { "name": SIGNS[sign], "slug": SIGN_SLUGS[sign] },
        "sun_sign": { "name": SIGNS[sun], "slug": SIGN_SLUGS[sun] },
        "phase": { "key": key, "name": phase_name(c, key), "illumination": (illumination(el) * 1000.0).round() / 10.0, "waxing": el < 180.0, "fraction": el / 360.0 },
        "sign_text": c.signs.iter().find(|s| s["sign"] == SIGNS[sign]).cloned().unwrap_or(Value::Null),
        "time_known": known,
        "note": if known { "" } else { "Время рождения не указано: расчёт на полдень, лунный день может отличаться на единицу" },
        "date": date.format("%Y-%m-%d").to_string(),
        "tz": p.tz.name(),
    })
}

async fn days_list(State(st): State<AppState>) -> Json<Value> {
    let c = content(&st);
    Json(json!({ "days": c.days, "signs": c.signs, "phases": c.phases, "rules": c.rules }))
}
async fn day_info(State(st): State<AppState>, Path(n): Path<u32>) -> ApiResult<Json<Value>> {
    content(&st).days.iter().find(|d| d["n"] == n).cloned().map(Json).ok_or_else(|| ApiError::not_found("Такого лунного дня нет, их тридцать"))
}

// ───────────────────────────── тесты ─────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::astro::jd_from_utc;
    use chrono::{TimeZone, Utc};

    fn jd(y: i32, m: u32, d: u32, h: u32, mi: u32) -> f64 {
        jd_from_utc(Utc.with_ymd_and_hms(y, m, d, h, mi, 0).unwrap())
    }
    fn minutes_off(found: f64, expect: f64) -> f64 {
        (found - expect).abs() * 1440.0
    }

    #[test]
    fn new_moon_2000_01_06() {
        // Новолуние 2000-01-06 18:14 UTC.
        let ev = phase_events(jd(2000, 1, 6, 0, 0), jd(2000, 1, 7, 0, 0));
        let e = ev.iter().find(|e| e.key == "new").expect("new moon");
        assert!(minutes_off(e.jd, jd(2000, 1, 6, 18, 14)) < 10.0, "off by {} min", minutes_off(e.jd, jd(2000, 1, 6, 18, 14)));
    }

    #[test]
    fn full_moon_2025_01_13() {
        // Полнолуние 2025-01-13 22:27 UTC.
        let ev = phase_events(jd(2025, 1, 13, 0, 0), jd(2025, 1, 14, 0, 0));
        let e = ev.iter().find(|e| e.key == "full").expect("full moon");
        assert!(minutes_off(e.jd, jd(2025, 1, 13, 22, 27)) < 10.0);
        assert_eq!(phase_key(elongation(e.jd)), "full");
    }

    #[test]
    fn new_moon_2025_01_29() {
        // Новолуние 2025-01-29 12:36 UTC.
        let ev = phase_events(jd(2025, 1, 29, 0, 0), jd(2025, 1, 30, 0, 0));
        let e = ev.iter().find(|e| e.key == "new").expect("new moon");
        assert!(minutes_off(e.jd, jd(2025, 1, 29, 12, 36)) < 10.0);
    }

    #[test]
    fn moon_in_scorpio_at_j2000() {
        // Луна на 2000-01-01 12:00 около 223° (Скорпион).
        assert_eq!(SIGNS[sign_at(2451545.0)], "Скорпион");
    }

    #[test]
    fn total_lunar_eclipse_2025_03_14() {
        // Полное лунное затмение, максимум 2025-03-14 ~06:58 UTC.
        let v = eclipses(jd(2025, 3, 14, 0, 0), jd(2025, 3, 15, 0, 0));
        let e = v.iter().find(|e| !e.solar).expect("lunar eclipse");
        assert_eq!(e.kind, "полное");
        assert!(minutes_off(e.jd, jd(2025, 3, 14, 6, 59)) < 20.0);
    }

    #[test]
    fn solar_eclipse_2024_04_08() {
        let v = eclipses(jd(2024, 4, 8, 0, 0), jd(2024, 4, 9, 0, 0));
        let e = v.iter().find(|e| e.solar).expect("solar eclipse");
        assert_eq!(e.kind, "полное");
    }

    #[test]
    fn ingress_is_consistent_and_voc_inside_stay() {
        let s = stays_between(jd(2025, 1, 10, 0, 0), jd(2025, 1, 20, 0, 0));
        assert!(s.len() >= 4);
        for w in s.windows(2) {
            assert!((w[0].exit - w[1].entry).abs() < 0.02, "stays are contiguous");
            assert_eq!((w[0].sign + 1) % 12, w[1].sign);
        }
        for st in &s {
            let d = st.exit - st.entry;
            assert!((1.8..3.0).contains(&d), "stay {d} days");
            assert!(st.voc_start() >= st.entry && st.voc_start() <= st.exit);
            assert_eq!(sign_at((st.entry + st.exit) / 2.0), st.sign);
        }
    }

    #[test]
    fn last_aspect_is_exact() {
        let s = stays_between(jd(2025, 1, 10, 0, 0), jd(2025, 1, 12, 0, 0));
        let st = &s[0];
        if let Some(a) = &st.last {
            let body = PLANETS.iter().find(|x| x.1 == a.planet).unwrap().0;
            let d = wrap360(moon_lon(a.jd) - longitude(body, a.jd));
            let hit = [0.0, 60.0, 90.0, 120.0, 180.0, 240.0, 270.0, 300.0].iter().any(|t| wrap180(d - t).abs() < 0.01);
            assert!(hit, "aspect not exact: {d}");
        }
    }

    #[test]
    fn lunar_day_starts_at_moonrise_moscow() {
        // Новолуние 2025-01-29 12:36 UTC. Восход перед ним — 30-й день, первый восход после — 1-й.
        let r = moonrises(jd(2025, 1, 28, 0, 0), jd(2025, 2, 3, 0, 0), MOSCOW.0, MOSCOW.1);
        let nm = jd(2025, 1, 29, 12, 36);
        let before = r.iter().rev().find(|x| **x < nm).unwrap();
        let after = r.iter().find(|x| **x > nm).unwrap();
        assert_eq!(lunar_day_at(*before), 30);
        assert_eq!(lunar_day_at(*after), 1);
        for w in r.windows(2) {
            let h = (w[1] - w[0]) * 24.0;
            assert!((23.0..26.5).contains(&h), "rise gap {h} h");
        }
    }

    #[test]
    fn phase_names_cover_circle() {
        assert_eq!(phase_key(0.0), "new");
        assert_eq!(phase_key(45.0), "waxing_crescent");
        assert_eq!(phase_key(90.0), "first_quarter");
        assert_eq!(phase_key(180.0), "full");
        assert_eq!(phase_key(270.0), "last_quarter");
        assert_eq!(phase_key(330.0), "waning_crescent");
    }

    #[test]
    fn haircut_rules() {
        // Луна в Тельце, 6-й день, без помех — благоприятно; 9-й день — неблагоприятно.
        assert_eq!(haircut_rating(1, 6, false, false, false).0, "good");
        assert_eq!(haircut_rating(1, 9, false, false, false).0, "bad");
        assert_eq!(haircut_rating(1, 6, false, true, false).0, "neutral");
        assert_eq!(haircut_rating(9, 6, false, false, true).0, "bad");
    }

    #[test]
    fn garden_rules() {
        assert_eq!(garden_rating(3, true, 5, false).0, "good"); // Рак
        assert_eq!(garden_rating(0, true, 5, false).0, "bad"); // Овен
        assert_eq!(garden_rating(3, true, 5, true).0, "bad"); // новолуние
    }

    #[test]
    fn day_json_has_everything() {
        let c = Content::default();
        let p = Place { lat: MOSCOW.0, lon: MOSCOW.1, tz: chrono_tz::Europe::Moscow };
        let d = NaiveDate::from_ymd_opt(2025, 1, 14).unwrap(); // полнолуние 01:27 по Москве
        let v = &range_days(&c, d, d, &p)[0];
        assert_eq!(v["phase"]["key"], "full");
        assert!(v["phase"]["illumination"].as_f64().unwrap() > 98.0);
        assert!(!v["lunar_days"].as_array().unwrap().is_empty());
        assert!(v["lunar_day"].as_u64().unwrap() >= 14);
    }
}
