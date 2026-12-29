//! Horoscopes from real transits (XALEN): solar houses (the sign is the 1st house), the Moon and Sun houses,
//! aspects of transiting planets to the middle of the sign, retrograde planets and the lunar phase.
//! Texts are composed deterministically from `data/zodiac/transits.json`; with an OpenRouter key the day
//! texts are optionally polished by the LLM and cached per sign and date.
use crate::astro::{self, Position, SIGNS, SIGN_SLUGS};
use crate::error::{ApiError, ApiResult};
use crate::AppState;
use axum::{extract::{Query, State}, routing::get, Json, Router};
use chrono::{Datelike, Duration, NaiveDate, TimeZone, Utc};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{collections::{BTreeMap, HashMap}, sync::{Mutex, OnceLock}};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/day", get(day))
        .route("/today", get(today))
        .route("/week", get(week))
        .route("/month", get(month))
        .route("/compat", get(compat))
}

// ---------- snippet library ----------

#[derive(Deserialize)]
struct MoonH { headline: String, focus: String, general: String, love: String, work: String, health: String, score: Score }
#[derive(Deserialize)]
struct Score { love: f64, work: f64, health: f64 }
#[derive(Deserialize)]
struct AspSnip { text: String, area: String, score: f64 }
#[derive(Deserialize)]
struct Library {
    moon_house: HashMap<String, MoonH>,
    sun_house: HashMap<String, String>,
    aspect: HashMap<String, HashMap<String, AspSnip>>,
    retro: HashMap<String, String>,
    phase: HashMap<String, String>,
    phase_name: HashMap<String, String>,
}

static LIB: OnceLock<Library> = OnceLock::new();

fn library(st: &AppState) -> ApiResult<&'static Library> {
    if let Some(l) = LIB.get() {
        return Ok(l);
    }
    let raw = std::fs::read_to_string(st.cfg.data_dir.join("zodiac/transits.json")).map_err(ApiError::internal)?;
    let lib: Library = serde_json::from_str(&raw).map_err(ApiError::internal)?;
    let _ = LIB.set(lib);
    Ok(LIB.get().unwrap())
}

// ---------- astronomy ----------

const PLANET_KEYS: [&str; 8] = ["mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
/// Index of Mercury in `astro::PLANETS`.
const P0: usize = 2;
const ASP_KEYS: [&str; 5] = ["conj", "sext", "sq", "tri", "opp"];
const ASP_ANGLES: [f64; 5] = [0.0, 60.0, 90.0, 120.0, 180.0];
const ASP_NAMES: [&str; 5] = ["соединение", "секстиль", "квадрат", "трин", "оппозиция"];
const ORBS: [f64; 8] = [3.5, 4.0, 4.0, 5.0, 5.0, 5.0, 5.0, 5.0];
const PHASES: [&str; 8] = ["new", "waxing_crescent", "first_quarter", "waxing_gibbous", "full", "waning_gibbous", "last_quarter", "waning_crescent"];
const MONTHS_GEN: [&str; 12] = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const MONTHS: [&str; 12] = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];

struct Sky {
    date: NaiveDate,
    pos: Vec<Position>,
    elong: f64,
}

fn sky(date: NaiveDate) -> Sky {
    // 09:00 UTC is noon in Moscow; the Moon is placed for the middle of the day.
    let t = Utc.from_utc_datetime(&date.and_hms_opt(9, 0, 0).unwrap());
    let pos = astro::all_positions(astro::jd_from_utc(t));
    let elong = (pos[1].lon - pos[0].lon).rem_euclid(360.0);
    Sky { date, pos, elong }
}

/// Same thresholds as the Moon section: quarters and full/new moon are ±6° windows, the rest are crescents/gibbous.
fn phase_key(elong: f64) -> &'static str {
    let e = elong.rem_euclid(360.0);
    let i = if !(6.0..354.0).contains(&e) { 0 }
        else if e < 84.0 { 1 } else if e <= 96.0 { 2 } else if e < 174.0 { 3 }
        else if e <= 186.0 { 4 } else if e < 264.0 { 5 } else if e <= 276.0 { 6 } else { 7 };
    PHASES[i]
}

/// Solar house of a planet standing in `planet_sign` for the `sign` (0 = Aries): the sign itself is the 1st house.
pub fn solar_house(planet_sign: usize, sign: usize) -> usize {
    (planet_sign + 12 - sign) % 12 + 1
}

/// The aspect (index into ASP_KEYS) of a point at `lon` to `target`, with the orb, if within `limit` degrees.
pub fn aspect_to(lon: f64, target: f64, limit: f64) -> Option<(usize, f64)> {
    let d = (lon - target).rem_euclid(360.0);
    let d = if d > 180.0 { 360.0 - d } else { d };
    ASP_ANGLES
        .iter()
        .enumerate()
        .map(|(i, a)| (i, (d - a).abs()))
        .filter(|(_, o)| *o <= limit)
        .min_by(|a, b| a.1.total_cmp(&b.1))
}

#[derive(Clone)]
struct Asp { planet: usize, aspect: usize, orb: f64, rank: f64 }

fn aspects(sky: &Sky, sign: usize) -> Vec<Asp> {
    let mid = sign as f64 * 30.0 + 15.0;
    let mut v: Vec<Asp> = (0..8)
        .filter_map(|i| {
            let (a, orb) = aspect_to(sky.pos[P0 + i].lon, mid, ORBS[i])?;
            let slow = if i >= 3 { 0.4 } else { 0.0 };
            Some(Asp { planet: i, aspect: a, orb, rank: 1.0 - orb / ORBS[i] + slow })
        })
        .collect();
    v.sort_by(|a, b| b.rank.total_cmp(&a.rank));
    v
}

// ---------- day ----------

#[derive(Serialize, Clone)]
struct Texts { general: String, love: String, work: String, health: String }
#[derive(Serialize, Clone)]
struct Ratings { general: u8, love: u8, work: u8, health: u8 }

#[derive(Serialize, Clone)]
struct DayOut {
    sign: &'static str,
    sign_name: &'static str,
    date: String,
    headline: String,
    moon_sign: &'static str,
    moon_house: usize,
    sun_house: usize,
    phase: &'static str,
    phase_name: String,
    retro: Vec<&'static str>,
    aspects: Vec<Value>,
    texts: Texts,
    ratings: Ratings,
    polished: bool,
}

fn clamp5(x: f64) -> u8 {
    x.round().clamp(1.0, 5.0) as u8
}

fn compose_day(lib: &Library, sky: &Sky, sign: usize) -> DayOut {
    let moon_house = solar_house(sky.pos[1].sign, sign);
    let sun_house = solar_house(sky.pos[0].sign, sign);
    let mh = &lib.moon_house[&moon_house.to_string()];
    let asp = aspects(sky, sign);
    let phase = phase_key(sky.elong);
    let retro: Vec<usize> = (0..5).filter(|i| sky.pos[P0 + i].retro).collect();

    let mut general = vec![mh.general.clone(), format!("{} {}", lib.sun_house[&sun_house.to_string()], lib.phase[phase])];
    let (mut love, mut work, mut health) = (vec![mh.love.clone()], vec![mh.work.clone()], vec![mh.health.clone()]);
    let (mut s_love, mut s_work, mut s_health) = (mh.score.love, mh.score.work, mh.score.health);
    let mut s_gen = 0.0;
    let mut gen_asp = Vec::new();
    for a in asp.iter().take(3) {
        let sn = &lib.aspect[PLANET_KEYS[a.planet]][ASP_KEYS[a.aspect]];
        match sn.area.as_str() {
            "love" => { love.push(sn.text.clone()); s_love += sn.score }
            "work" => { work.push(sn.text.clone()); s_work += sn.score }
            "health" => { health.push(sn.text.clone()); s_health += sn.score }
            _ => { gen_asp.push(sn.text.clone()); s_gen += sn.score }
        }
    }
    if !gen_asp.is_empty() {
        general.push(gen_asp.join(" "));
    }
    for &i in &retro {
        let k = PLANET_KEYS[i];
        let t = lib.retro[k].clone();
        match k {
            "venus" => { love.push(t); s_love -= 0.5 }
            "mercury" | "saturn" => { work.push(t); s_work -= 0.5 }
            "mars" => { health.push(t); s_health -= 0.5 }
            _ => general.push(t),
        }
    }
    let (l, w, h) = (clamp5(3.0 + s_love + s_gen / 2.0), clamp5(3.0 + s_work + s_gen / 2.0), clamp5(3.0 + s_health + s_gen / 2.0));
    DayOut {
        sign: SIGN_SLUGS[sign],
        sign_name: SIGNS[sign],
        date: sky.date.format("%Y-%m-%d").to_string(),
        headline: mh.headline.clone(),
        moon_sign: sky.pos[1].sign_name,
        moon_house,
        sun_house,
        phase,
        phase_name: lib.phase_name[phase].clone(),
        retro: retro.iter().map(|&i| sky.pos[P0 + i].name).collect(),
        aspects: asp.iter().map(|a| json!({ "planet": sky.pos[P0 + a.planet].name, "aspect": ASP_NAMES[a.aspect], "orb": (a.orb * 10.0).round() / 10.0 })).collect(),
        texts: Texts { general: general.join("\n\n"), love: love.join(" "), work: work.join(" "), health: health.join(" ") },
        ratings: Ratings { general: clamp5((l as f64 + w as f64 + h as f64) / 3.0), love: l, work: w, health: h },
        polished: false,
    }
}

// ---------- parameters ----------

#[derive(Deserialize)]
struct Q { sign: Option<String>, date: Option<String>, year: Option<i32>, month: Option<u32>, a: Option<String>, b: Option<String> }

fn sign_index(s: &Option<String>) -> ApiResult<usize> {
    let s = s.as_deref().unwrap_or("").trim().to_lowercase();
    SIGN_SLUGS.iter().position(|x| *x == s).ok_or_else(|| ApiError::bad("bad_sign", "Неизвестный знак зодиака"))
}

fn today_msk() -> NaiveDate {
    (Utc::now() + Duration::hours(3)).date_naive()
}

fn parse_date(s: &Option<String>) -> ApiResult<NaiveDate> {
    let d = match s.as_deref().filter(|v| !v.is_empty()) {
        None => today_msk(),
        Some(v) => NaiveDate::parse_from_str(v, "%Y-%m-%d").map_err(|_| ApiError::bad("bad_date", "Дата должна быть в формате ГГГГ-ММ-ДД"))?,
    };
    if !(1900..=2100).contains(&d.year()) {
        return Err(ApiError::bad("bad_date", "Доступны даты с 1900 по 2100 год"));
    }
    Ok(d)
}

fn rd(d: NaiveDate) -> String {
    format!("{} {}", d.day(), MONTHS_GEN[d.month0() as usize])
}

// ---------- day endpoints ----------

static POLISH: OnceLock<Mutex<HashMap<String, Texts>>> = OnceLock::new();

async fn polish(st: &AppState, out: &mut DayOut) {
    let today = today_msk();
    let d = NaiveDate::parse_from_str(&out.date, "%Y-%m-%d").unwrap();
    if !crate::llm::available(&st) || d < today - Duration::days(1) || d > today + Duration::days(2) {
        return;
    }
    let cache = POLISH.get_or_init(Default::default);
    let key = format!("{}:{}", out.sign, out.date);
    if let Some(t) = cache.lock().unwrap().get(&key).cloned() {
        out.texts = t;
        out.polished = true;
        return;
    }
    let payload = serde_json::to_string(&out.texts).unwrap_or_default();
    let messages = vec![
        json!({ "role": "system", "content": "Ты редактор астрологического сайта. Перепиши тексты гороскопа связно и живым русским языком, сохранив все факты и все названия планет и знаков. Не добавляй новых предсказаний и дат, без эмодзи и восклицательных знаков, без обращения на «ты». Каждый текст не длиннее исходного. Верни только JSON с теми же ключами: general, love, work, health." }),
        json!({ "role": "user", "content": payload }),
    ];
    let res = tokio::time::timeout(std::time::Duration::from_secs(25), crate::llm::chat(st, messages, 1800)).await;
    if let Ok(Ok(txt)) = res {
        let a = txt.find('{');
        let b = txt.rfind('}');
        if let (Some(a), Some(b)) = (a, b) {
            if let Ok(t) = serde_json::from_str::<Texts2>(&txt[a..=b]) {
                if [&t.general, &t.love, &t.work, &t.health].iter().all(|s| s.chars().count() > 40) {
                    let t = Texts { general: t.general, love: t.love, work: t.work, health: t.health };
                    cache.lock().unwrap().insert(key, t.clone());
                    out.texts = t;
                    out.polished = true;
                }
            }
        }
    }
}

#[derive(Deserialize)]
struct Texts2 { general: String, love: String, work: String, health: String }

async fn day(State(st): State<AppState>, Query(q): Query<Q>) -> ApiResult<Json<DayOut>> {
    let lib = library(&st)?;
    let sign = sign_index(&q.sign)?;
    let date = parse_date(&q.date)?;
    let mut out = compose_day(lib, &sky(date), sign);
    polish(&st, &mut out).await;
    Ok(Json(out))
}

/// Short line and ratings for all 12 signs (the grid on /goroskop/).
async fn today(State(st): State<AppState>, Query(q): Query<Q>) -> ApiResult<Json<Value>> {
    let lib = library(&st)?;
    let date = parse_date(&q.date)?;
    let s = sky(date);
    let signs: Vec<Value> = (0..12)
        .map(|i| {
            let d = compose_day(lib, &s, i);
            json!({ "sign": d.sign, "sign_name": d.sign_name, "headline": d.headline, "ratings": d.ratings, "moon_house": d.moon_house })
        })
        .collect();
    Ok(Json(json!({ "date": date.format("%Y-%m-%d").to_string(), "phase_name": lib.phase_name[phase_key(s.elong)], "moon_sign": s.pos[1].sign_name, "signs": signs })))
}

// ---------- week and month ----------

struct Span { aspect: Asp, first: usize, last: usize, days: usize, best: Asp, best_day: usize }

fn period(lib: &Library, sign: usize, start: NaiveDate, n: usize, label: &str) -> Value {
    // skies[0] is the day before the period, to detect ingresses and stations on its first day.
    let skies: Vec<Sky> = (-1..n as i64).map(|i| sky(start + Duration::days(i))).collect();
    let days: Vec<DayOut> = skies[1..].iter().map(|s| compose_day(lib, s, sign)).collect();

    let avg = |f: fn(&Ratings) -> u8| days.iter().map(|d| f(&d.ratings) as f64).sum::<f64>() / n as f64;
    let (g, l, w, h) = (avg(|r| r.general), avg(|r| r.love), avg(|r| r.work), avg(|r| r.health));

    // persistent aspects
    let mut spans: BTreeMap<(usize, usize), Span> = BTreeMap::new();
    for (di, s) in skies[1..].iter().enumerate() {
        for a in aspects(s, sign) {
            let e = spans.entry((a.planet, a.aspect)).or_insert_with(|| Span { aspect: a.clone(), first: di, last: di, days: 0, best: a.clone(), best_day: di });
            e.last = di;
            e.days += 1;
            if a.orb < e.best.orb {
                e.best = a.clone();
                e.best_day = di;
            }
        }
    }
    let mut spans: Vec<&Span> = spans.values().filter(|s| s.days >= if n > 10 { 2 } else { 1 }).collect();
    spans.sort_by(|a, b| (b.days as f64 * (1.0 + (b.aspect.planet >= 3) as u8 as f64)).total_cmp(&(a.days as f64 * (1.0 + (a.aspect.planet >= 3) as u8 as f64))));

    let range = |a: usize, b: usize| {
        let (da, db) = (start + Duration::days(a as i64), start + Duration::days(b as i64));
        if a == b { format!("{}", rd(da)) } else { format!("с {} по {}", rd(da), rd(db)) }
    };
    let mut area_txt: HashMap<&str, Vec<String>> = HashMap::new();
    for sp in spans.iter().take(8) {
        let sn = &lib.aspect[PLANET_KEYS[sp.aspect.planet]][ASP_KEYS[sp.aspect.aspect]];
        let area = match sn.area.as_str() { "love" => "love", "work" => "work", "health" => "health", _ => "general" };
        area_txt.entry(area).or_default().push(format!("{}: {}", range(sp.first, sp.last), sn.text));
    }

    // key dates
    let mut keys: Vec<(NaiveDate, String, String)> = Vec::new();
    for i in 1..skies.len() {
        let (p, s) = (&skies[i - 1], &skies[i]);
        let d = s.date;
        if p.pos[1].sign != s.pos[1].sign {
            let h = solar_house(s.pos[1].sign, sign);
            keys.push((d, format!("Луна входит в знак {}", s.pos[1].sign_name), format!("Для вас это {}-й дом, тема на ближайшие два с небольшим дня: {}.", h, lib.moon_house[&h.to_string()].focus)));
        }
        if p.pos[0].sign != s.pos[0].sign {
            let h = solar_house(s.pos[0].sign, sign);
            keys.push((d, format!("Солнце входит в знак {}", s.pos[0].sign_name), lib.sun_house[&h.to_string()].clone()));
        }
        let (q0, q1) = ((p.elong / 90.0) as usize % 4, (s.elong / 90.0) as usize % 4);
        if q0 != q1 {
            let (key, title) = [("new", "Новолуние"), ("first_quarter", "Первая четверть Луны"), ("full", "Полнолуние"), ("last_quarter", "Последняя четверть Луны")][q1];
            let h = solar_house(s.pos[1].sign, sign);
            keys.push((d, title.to_string(), format!("{} Происходит в вашем {}-м доме: {}.", lib.phase[key], h, lib.moon_house[&h.to_string()].focus)));
        }
        for k in 0..5 {
            let (a, b) = (&p.pos[P0 + k], &s.pos[P0 + k]);
            if a.retro != b.retro {
                let nm = b.name;
                if b.retro {
                    keys.push((d, format!("{nm} становится ретроградным"), lib.retro[PLANET_KEYS[k]].clone()));
                } else {
                    keys.push((d, format!("{nm} снова идёт прямо"), "Связанные с этой планетой темы постепенно налаживаются, отложенные дела можно возобновлять.".to_string()));
                }
            }
        }
    }
    for sp in spans.iter().filter(|s| s.best.orb <= 1.0 && s.aspect.planet >= if n > 10 { 0 } else { 0 }).take(6) {
        let sn = &lib.aspect[PLANET_KEYS[sp.best.planet]][ASP_KEYS[sp.best.aspect]];
        let pn = skies[0].pos[P0 + sp.best.planet].name;
        keys.push((start + Duration::days(sp.best_day as i64), format!("{pn}: {} к вашему знаку", ASP_NAMES[sp.best.aspect]), sn.text.clone()));
    }
    keys.sort_by_key(|k| k.0);

    // general
    let mid = &skies[1 + n / 2];
    let sh = solar_house(mid.pos[0].sign, sign);
    let mut general = vec![lib.sun_house[&sh.to_string()].clone()];
    let mut houses: Vec<usize> = Vec::new();
    for s in &skies[1..] {
        let h = solar_house(s.pos[1].sign, sign);
        if !houses.contains(&h) { houses.push(h) }
    }
    let hl: Vec<String> = houses.iter().take(if n > 10 { 12 } else { 6 }).map(|h| format!("{}-й ({})", h, lib.moon_house[&h.to_string()].focus)).collect();
    general.push(format!("Луна за этот период проходит через ваши дома: {}.", hl.join(", ")));
    if let Some(v) = area_txt.remove("general") { general.push(v.join(" ")) }
    for k in 0..5 {
        if skies[1..].iter().all(|s| s.pos[P0 + k].retro) {
            general.push(lib.retro[PLANET_KEYS[k]].clone());
        }
    }

    let best = |f: fn(&Ratings) -> u8| -> usize { (0..n).max_by_key(|&i| (f(&days[i].ratings), std::cmp::Reverse(i))).unwrap() };
    let area = |name: &str, f: fn(&Ratings) -> u8, pick: fn(&MoonH) -> &String, avgv: f64| -> String {
        let bi = best(f);
        let mut v = vec![format!("{} Лучший день: {}.", if avgv >= 3.5 { "Период благоприятный." } else if avgv <= 2.5 { "Период требует осторожности." } else { "Период ровный." }, rd(start + Duration::days(bi as i64)))];
        if let Some(t) = area_txt.get(name) { v.push(t.join(" ")) }
        let mh = &lib.moon_house[&days[bi].moon_house.to_string()];
        v.push(format!("{}: {}", rd(start + Duration::days(bi as i64)), pick(mh)));
        v.join(" ")
    };

    let phases: Vec<String> = keys.iter().filter(|k| ["Новолуние", "Полнолуние"].contains(&k.1.as_str())).map(|k| format!("{} {}", k.1.to_lowercase(), rd(k.0))).collect();
    if !phases.is_empty() {
        general.push(format!("Главные события лунного цикла: {}.", phases.join(", ")));
    }

    json!({
        "sign": SIGN_SLUGS[sign], "sign_name": SIGNS[sign], "label": label,
        "from": start.format("%Y-%m-%d").to_string(), "to": (start + Duration::days(n as i64 - 1)).format("%Y-%m-%d").to_string(),
        "texts": { "general": general.join("\n\n"), "love": area("love", |r| r.love, |m| &m.love, l), "work": area("work", |r| r.work, |m| &m.work, w), "health": area("health", |r| r.health, |m| &m.health, h) },
        "ratings": { "general": clamp5(g), "love": clamp5(l), "work": clamp5(w), "health": clamp5(h) },
        "key_dates": keys.iter().map(|k| json!({ "date": k.0.format("%Y-%m-%d").to_string(), "title": k.1, "text": k.2 })).collect::<Vec<_>>(),
        "days": days.iter().map(|d| json!({ "date": d.date, "headline": d.headline, "moon_sign": d.moon_sign, "ratings": d.ratings })).collect::<Vec<_>>(),
    })
}

async fn week(State(st): State<AppState>, Query(q): Query<Q>) -> ApiResult<Json<Value>> {
    let lib = library(&st)?;
    let sign = sign_index(&q.sign)?;
    let date = parse_date(&q.date)?;
    let label = format!("{} — {}", rd(date), rd(date + Duration::days(6)));
    Ok(Json(period(lib, sign, date, 7, &label)))
}

async fn month(State(st): State<AppState>, Query(q): Query<Q>) -> ApiResult<Json<Value>> {
    let lib = library(&st)?;
    let sign = sign_index(&q.sign)?;
    let now = today_msk();
    let (y, m) = (q.year.unwrap_or(now.year()), q.month.unwrap_or(now.month()));
    let start = NaiveDate::from_ymd_opt(y, m, 1).filter(|d| (1900..=2100).contains(&d.year())).ok_or_else(|| ApiError::bad("bad_date", "Неверный месяц"))?;
    let next = if m == 12 { NaiveDate::from_ymd_opt(y + 1, 1, 1) } else { NaiveDate::from_ymd_opt(y, m + 1, 1) }.unwrap();
    let n = (next - start).num_days() as usize;
    let label = format!("{} {}", MONTHS[(m - 1) as usize], y);
    Ok(Json(period(lib, sign, start, n, &label)))
}

// ---------- compatibility ----------

async fn compat(State(st): State<AppState>, Query(q): Query<Q>) -> ApiResult<Json<Value>> {
    let (a, b) = (sign_index(&q.a)?, sign_index(&q.b)?);
    let (a, b) = (a.min(b), a.max(b));
    let key = format!("{}:{}", SIGN_SLUGS[a], SIGN_SLUGS[b]);
    let raw = std::fs::read_to_string(st.cfg.data_dir.join("zodiac/compat.json"))
        .map_err(|_| ApiError::not_found("Описание совместимости этой пары ещё готовится"))?;
    let all: Value = serde_json::from_str(&raw).map_err(ApiError::internal)?;
    let mut v = all.get(&key).cloned().ok_or_else(|| ApiError::not_found("Описание совместимости этой пары ещё готовится"))?;
    if let Some(o) = v.as_object_mut() {
        o.insert("a".into(), json!(SIGN_SLUGS[a]));
        o.insert("b".into(), json!(SIGN_SLUGS[b]));
        o.insert("a_name".into(), json!(SIGNS[a]));
        o.insert("b_name".into(), json!(SIGNS[b]));
    }
    Ok(Json(v))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn solar_houses() {
        // the sign itself is the 1st house; Aries seen from Leo is the 9th, Pisces from Aries the 12th
        assert_eq!(solar_house(4, 4), 1);
        assert_eq!(solar_house(0, 4), 9);
        assert_eq!(solar_house(11, 0), 12);
        assert_eq!(solar_house(3, 0), 4);
    }

    #[test]
    fn aspect_detection() {
        let (a, orb) = aspect_to(135.5, 15.0, 3.0).unwrap();
        assert_eq!(ASP_KEYS[a], "tri");
        assert!((orb - 0.5).abs() < 1e-9);
        assert!(aspect_to(40.0, 15.0, 3.0).is_none());
        assert_eq!(ASP_KEYS[aspect_to(195.0, 15.0, 3.0).unwrap().0], "opp");
    }

    #[test]
    fn known_transit_2000_01_01() {
        // On 2000-01-01 the Sun is in Capricorn (~280°): the 1st house for Capricorn, the 10th for Aries.
        let s = sky(NaiveDate::from_ymd_opt(2000, 1, 1).unwrap());
        assert_eq!(s.pos[0].sign_name, "Козерог");
        assert_eq!(solar_house(s.pos[0].sign, 9), 1);
        assert_eq!(solar_house(s.pos[0].sign, 0), 10);
        // the Sun (~280.4°) is in conjunction with 280° and in trine with 160°
        assert_eq!(ASP_KEYS[aspect_to(s.pos[0].lon, 280.0, 3.0).unwrap().0], "conj");
        assert_eq!(ASP_KEYS[aspect_to(s.pos[0].lon, 160.0, 3.0).unwrap().0], "tri");
        // Full Moon was on 2000-01-21: elongation near 180 a few days later and near 0 around the 6th
        let full = sky(NaiveDate::from_ymd_opt(2000, 1, 21).unwrap());
        assert!((full.elong - 180.0).abs() < 15.0);
    }

    #[test]
    fn library_parses_and_composes() {
        let raw = std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/../data/zodiac/transits.json")).unwrap();
        let lib: Library = serde_json::from_str(&raw).unwrap();
        let s = sky(NaiveDate::from_ymd_opt(2026, 12, 16).unwrap());
        for i in 0..12 {
            let d = compose_day(&lib, &s, i);
            assert!(d.texts.general.len() > 100 && d.texts.love.len() > 30);
            assert!((1..=5).contains(&d.ratings.love));
        }
        let v = period(&lib, 3, NaiveDate::from_ymd_opt(2026, 12, 1).unwrap(), 31, "декабрь 2026");
        assert!(v["key_dates"].as_array().unwrap().len() > 5);
        if std::env::var("SHOW").is_ok() {
            println!("{}\n{}", serde_json::to_string_pretty(&compose_day(&lib, &s, 3)).unwrap(), serde_json::to_string_pretty(&v).unwrap());
        }
    }
}
