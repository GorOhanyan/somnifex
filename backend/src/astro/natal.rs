//! Natal chart: planets, houses (XALEN houses), aspects, balance, texts from `data/library`, SVG wheel.
//! Endpoints: `POST /api/natal/chart`, `GET /api/natal/cities?q=`.
use super::{SIGNS, SIGN_SLUGS, all_positions, fmt_deg, geo, jd_from_local, sign_of, utc_from_jd};
use crate::{AppState, error::{ApiError, ApiResult}};
use axum::{Json, Router, extract::State, routing::post};
use chrono::{NaiveDate, NaiveTime};
use chrono_tz::Tz;
use serde::Deserialize;
use serde_json::{Value, json};
use std::path::Path;
use xalen_ephemeris::houses::{GeoLocation, HouseSystem, compute_houses};

const GLYPHS: [&str; 13] = ["☉", "☽", "☿", "♀", "♂", "♃", "♄", "♅", "♆", "♇", "☊", "⚸", "⚷"];
const SIGN_GLYPHS: [&str; 12] = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"];
const SIGN_LOC: [&str; 12] = ["в Овне", "в Тельце", "в Близнецах", "в Раке", "во Льве", "в Деве", "в Весах", "в Скорпионе", "в Стрельце", "в Козероге", "в Водолее", "в Рыбах"];
/// (slug, Russian name, angle)
const ASPECTS: [(&str, &str, f64); 5] = [
    ("soedinenie", "соединение", 0.0),
    ("sekstil", "секстиль", 60.0),
    ("kvadrat", "квадрат", 90.0),
    ("trigon", "трин", 120.0),
    ("oppoziciya", "оппозиция", 180.0),
];
const ELEMENTS: [&str; 4] = ["fire", "earth", "air", "water"];
const MODALITIES: [&str; 3] = ["cardinal", "fixed", "mutable"];

#[derive(Deserialize)]
struct ChartReq {
    date: String,
    time: Option<String>,
    city_id: Option<u64>,
    lat: Option<f64>,
    lon: Option<f64>,
    tz: Option<String>,
    house_system: Option<String>,
}

struct Place {
    name: Option<String>,
    lat: f64,
    lon: f64,
    tz: Tz,
}

fn mean_obliquity_rad(jd: f64) -> f64 {
    let t = (jd - 2451545.0) / 36525.0;
    (23.439291 - 0.0130042 * t - 1.64e-7 * t * t).to_radians()
}

fn house_of(lon: f64, cusps: &[f64; 12]) -> usize {
    for i in 0..12 {
        let span = (cusps[(i + 1) % 12] - cusps[i]).rem_euclid(360.0);
        if (lon - cusps[i]).rem_euclid(360.0) < span {
            return i + 1;
        }
    }
    1
}

fn point(name: &str, key: &str, lon: f64) -> Value {
    let s = sign_of(lon);
    json!({
        "key": key, "name": name, "lon": lon, "sign": SIGN_SLUGS[s], "sign_name": SIGNS[s],
        "deg": lon - s as f64 * 30.0, "deg_text": fmt_deg(lon - s as f64 * 30.0),
    })
}

fn lib(dir: &Path, file: &str) -> serde_json::Map<String, Value> {
    std::fs::read_to_string(dir.join("library").join(file))
        .ok()
        .and_then(|t| serde_json::from_str::<Value>(&t).ok())
        .and_then(|v| v.as_object().cloned())
        .unwrap_or_default()
}

struct Aspect {
    a: usize,
    b: usize,
    kind: usize,
    orb: f64,
}

fn find_aspects(lons: &[(String, f64, bool)]) -> Vec<Aspect> {
    // lons: (key, lon, is_light_or_point). First 10 are planets, then optional angles.
    let mut out = Vec::new();
    for i in 0..lons.len() {
        for j in (i + 1)..lons.len() {
            if i >= 10 && j >= 10 { continue; }
            let d = (lons[i].1 - lons[j].1).abs() % 360.0;
            let d = if d > 180.0 { 360.0 - d } else { d };
            let luminary = (i < 2) || (j < 2);
            let base: f64 = if luminary && j < 10 { 8.0 } else { 6.0 };
            for (k, (_, _, ang)) in ASPECTS.iter().enumerate() {
                let allowed = if k == 1 { base.min(4.0) } else { base };
                let orb = (d - ang).abs();
                if orb <= allowed {
                    out.push(Aspect { a: i, b: j, kind: k, orb });
                }
            }
        }
    }
    out.sort_by(|x, y| x.orb.total_cmp(&y.orb));
    out
}

fn parse_system(s: &str) -> Option<(HouseSystem, &'static str, &'static str)> {
    match s {
        "placidus" => Some((HouseSystem::Placidus, "placidus", "Плацидус")),
        "koch" => Some((HouseSystem::Koch, "koch", "Кох")),
        "equal" => Some((HouseSystem::Equal, "equal", "Равнодомная")),
        "whole" => Some((HouseSystem::WholeSign, "whole", "Целые знаки")),
        _ => None,
    }
}

/// Full chart as JSON. `time == None`: birth time unknown, noon is used and houses/angles are not calculated.
fn build_chart(date: NaiveDate, time: Option<NaiveTime>, place: &Place, system: &str, data_dir: &Path) -> Result<Value, String> {
    let (hs, hs_key, hs_name) = parse_system(system).ok_or("Неизвестная система домов")?;
    let known = time.is_some();
    let local = date.and_time(time.unwrap_or_else(|| NaiveTime::from_hms_opt(12, 0, 0).unwrap()));
    let jd = jd_from_local(local, place.tz);
    let pos = all_positions(jd);
    if pos.iter().any(|p| p.lon.is_nan()) {
        return Err("Для этой даты расчёт недоступен".into());
    }
    let mut warnings: Vec<String> = Vec::new();
    if !known {
        warnings.push("Время рождения неизвестно: взят полдень. Асцендент, MC и дома не считаются, положение Луны приблизительное (она смещается примерно на 13° за сутки).".into());
    }

    // houses
    let mut cusps: Option<[f64; 12]> = None;
    let (mut asc, mut mc) = (None, None);
    let mut used_system = hs_name;
    if known {
        let loc = GeoLocation::try_new(place.lat, place.lon).ok_or("Некорректные координаты")?;
        let hc = compute_houses(jd, &loc, mean_obliquity_rad(jd), hs);
        let a = hc.ascendant.to_degrees().rem_euclid(360.0);
        let m = hc.mc.to_degrees().rem_euclid(360.0);
        let mut c = [0.0; 12];
        for (i, v) in c.iter_mut().enumerate() {
            *v = match hs_key {
                "equal" => (a + 30.0 * i as f64).rem_euclid(360.0),
                "whole" => ((a / 30.0).floor() * 30.0 + 30.0 * i as f64).rem_euclid(360.0),
                _ => hc.cusp_deg(i),
            };
        }
        if hc.fallback_used && matches!(hs_key, "placidus" | "koch") {
            used_system = "Порфирий";
            warnings.push(format!("На такой широте система «{hs_name}» не определена, дома рассчитаны по системе Порфирия."));
        }
        asc = Some(a);
        mc = Some(m);
        cusps = Some(c);
    }

    // planets
    let planets: Vec<Value> = pos
        .iter()
        .enumerate()
        .map(|(i, p)| {
            let mut v = point(p.name, p.key, p.lon);
            v["retro"] = json!(p.retro);
            v["speed"] = json!((p.speed * 1000.0).round() / 1000.0);
            v["glyph"] = json!(GLYPHS[i]);
            v["house"] = cusps.as_ref().map(|c| house_of(p.lon, c)).into();
            v
        })
        .collect();

    // aspects among the 10 planets and to Asc / MC
    let mut pts: Vec<(String, f64, bool)> = pos.iter().take(10).map(|p| (p.key.to_string(), p.lon, false)).collect();
    let mut names: Vec<&str> = pos.iter().take(10).map(|p| p.name).collect();
    if let (Some(a), Some(m)) = (asc, mc) {
        pts.push(("asc".into(), a, true));
        pts.push(("mc".into(), m, true));
        names.push("Асцендент");
        names.push("MC");
    }
    let aspects = find_aspects(&pts);
    let aspects_json: Vec<Value> = aspects
        .iter()
        .map(|x| json!({
            "a": pts[x.a].0, "b": pts[x.b].0, "a_name": names[x.a], "b_name": names[x.b],
            "aspect": ASPECTS[x.kind].0, "aspect_name": ASPECTS[x.kind].1, "angle": ASPECTS[x.kind].2,
            "orb": (x.orb * 100.0).round() / 100.0, "orb_text": fmt_deg(x.orb),
        }))
        .collect();

    // balance: 10 planets (+ Asc)
    let mut el = [0usize; 4];
    let mut mo = [0usize; 3];
    let mut count = |lon: f64| {
        let s = sign_of(lon);
        el[s % 4] += 1;
        mo[s % 3] += 1;
    };
    for p in pos.iter().take(10) { count(p.lon); }
    if let Some(a) = asc { count(a); }

    // interpretation from the library files (missing texts are skipped)
    let ps = lib(data_dir, "planet-sign.json");
    let ph = lib(data_dir, "planet-house.json");
    let asp = lib(data_dir, "aspects.json");
    let ang = lib(data_dir, "angles.json");
    let mut interp: Vec<Value> = Vec::new();
    let mut add = |section: &str, section_title: &str, title: String, text: Option<&Value>| {
        if let Some(t) = text.and_then(|t| t.as_str()).filter(|t| !t.trim().is_empty()) {
            interp.push(json!({ "section": section, "section_title": section_title, "title": title, "text": t }));
        }
    };
    if let (Some(a), Some(m)) = (asc, mc) {
        for (k, nm, lon) in [("asc", "Асцендент", a), ("mc", "MC (середина неба)", m)] {
            let s = sign_of(lon);
            add("angles", "Асцендент и MC", format!("{nm} {}", SIGN_LOC[s]), ang.get(&format!("{k}:{}", SIGN_SLUGS[s])));
        }
    }
    for p in pos.iter() {
        let s = p.sign;
        add("planet_sign", "Планеты в знаках", format!("{} {}", p.name, SIGN_LOC[s]), ps.get(&format!("{}:{}", p.key, SIGN_SLUGS[s])));
    }
    if let Some(c) = &cusps {
        for p in pos.iter() {
            let h = house_of(p.lon, c);
            add("planet_house", "Планеты в домах", format!("{} в {h} доме", p.name), ph.get(&format!("{}:{h}", p.key)));
        }
    }
    for x in aspects.iter().filter(|x| x.b < 10) {
        let key = format!("{}:{}:{}", pts[x.a].0, pts[x.b].0, ASPECTS[x.kind].0);
        let title = format!("{} — {} — {}", names[x.a], ASPECTS[x.kind].1, names[x.b]);
        add("aspects", "Аспекты", title, asp.get(&key));
    }

    let svg = wheel_svg(&pos.iter().take(13).map(|p| (p.key, p.lon, p.retro)).collect::<Vec<_>>(), cusps.as_ref(), asc, mc, &aspects, &pts);
    let houses_json: Vec<Value> = cusps
        .map(|c| c.iter().enumerate().map(|(i, &l)| {
            let mut v = point(&format!("{} дом", i + 1), &format!("h{}", i + 1), l);
            v["n"] = json!(i + 1);
            v
        }).collect())
        .unwrap_or_default();

    Ok(json!({
        "input": {
            "date": date.to_string(),
            "time": time.map(|t| t.format("%H:%M").to_string()),
            "time_known": known,
            "place": { "name": place.name, "lat": place.lat, "lon": place.lon, "tz": place.tz.name() },
            "house_system": hs_key, "house_system_name": used_system,
        },
        "utc": utc_from_jd(jd).format("%Y-%m-%d %H:%M UTC").to_string(),
        "jd": jd,
        "planets": planets,
        "asc": asc.map(|a| point("Асцендент", "asc", a)),
        "mc": mc.map(|m| point("MC", "mc", m)),
        "houses": houses_json,
        "aspects": aspects_json,
        "elements": ELEMENTS.iter().zip(el).map(|(k, n)| (k.to_string(), json!(n))).collect::<serde_json::Map<_, _>>(),
        "modalities": MODALITIES.iter().zip(mo).map(|(k, n)| (k.to_string(), json!(n))).collect::<serde_json::Map<_, _>>(),
        "interpretation": interp,
        "warnings": warnings,
        "svg": svg,
    }))
}


// ---------------------------------------------------------------- wheel

const C: f64 = 320.0;
const INK: &str = "#eef0f5";
const INK2: &str = "#a3a9b8";
const INK3: &str = "#7a8296";
const LINE: &str = "#2a2f3c";
const CANDLE: &str = "#e2b36b";
const EL_COLORS: [&str; 4] = ["#e0906b", "#9bb384", "#8fb4d6", "#9aa2e6"];

fn xy(r: f64, lon: f64, rot: f64) -> (f64, f64) {
    let phi = (180.0 + lon - rot).to_radians();
    (C + r * phi.cos(), C - r * phi.sin())
}

fn spread(mut lons: Vec<(usize, f64)>, min_gap: f64) -> Vec<(usize, f64)> {
    lons.sort_by(|a, b| a.1.total_cmp(&b.1));
    let n = lons.len();
    for _ in 0..80 {
        let mut moved = false;
        for i in 0..n {
            let j = (i + 1) % n;
            let gap = (lons[j].1 - lons[i].1).rem_euclid(360.0);
            if n > 1 && gap < min_gap {
                let push = (min_gap - gap) / 2.0 + 0.01;
                lons[i].1 -= push;
                lons[j].1 += push;
                moved = true;
            }
        }
        if !moved { break; }
    }
    lons
}

fn wheel_svg(planets: &[(&str, f64, bool)], cusps: Option<&[f64; 12]>, asc: Option<f64>, mc: Option<f64>, aspects: &[Aspect], pts: &[(String, f64, bool)]) -> String {
    use std::fmt::Write;
    let rot = asc.unwrap_or(0.0);
    let (r_out, r_sign, r_tick, r_pl, r_deg, r_house, r_asp) = (306.0, 252.0, 244.0, 214.0, 186.0, 160.0, 146.0);
    let mut s = String::new();
    let _ = write!(s, r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="-24 -4 688 648" role="img" aria-label="Натальная карта" font-family="'Noto Sans Symbols','Noto Sans Symbols 2','Segoe UI Symbol','Apple Symbols','DejaVu Sans',sans-serif">"##);
    let _ = write!(s, r##"<circle cx="{C}" cy="{C}" r="{r_out}" fill="#0b0d14" stroke="{LINE}"/><circle cx="{C}" cy="{C}" r="{r_sign}" fill="none" stroke="{LINE}"/><circle cx="{C}" cy="{C}" r="{r_asp}" fill="#0e1119" stroke="{LINE}"/>"##);
    // sign sectors
    for i in 0..12 {
        let l = i as f64 * 30.0;
        let (x1, y1) = xy(r_sign, l, rot);
        let (x2, y2) = xy(r_out, l, rot);
        let _ = write!(s, r##"<line x1="{x1:.1}" y1="{y1:.1}" x2="{x2:.1}" y2="{y2:.1}" stroke="{LINE}"/>"##);
        let (gx, gy) = xy((r_sign + r_out) / 2.0, l + 15.0, rot);
        let _ = write!(s, r##"<text x="{gx:.1}" y="{gy:.1}" text-anchor="middle" dominant-baseline="central" font-size="22" fill="{}">{}&#xFE0E;</text>"##, EL_COLORS[i % 4], SIGN_GLYPHS[i]);
    }
    // degree ticks
    for d in 0..360 {
        if d % 5 != 0 { continue; }
        let len = if d % 10 == 0 { 8.0 } else { 4.0 };
        let (x1, y1) = xy(r_sign, d as f64, rot);
        let (x2, y2) = xy(r_sign - len, d as f64, rot);
        let _ = write!(s, r##"<line x1="{x1:.1}" y1="{y1:.1}" x2="{x2:.1}" y2="{y2:.1}" stroke="{INK3}" stroke-opacity=".5"/>"##);
    }
    // houses
    if let Some(c) = cusps {
        for i in 0..12 {
            let angular = matches!(i, 0 | 3 | 6 | 9);
            let (x1, y1) = xy(r_asp, c[i], rot);
            let (x2, y2) = xy(r_sign, c[i], rot);
            let (col, w) = if angular { (CANDLE, 1.4) } else { (LINE, 1.0) };
            let _ = write!(s, r##"<line x1="{x1:.1}" y1="{y1:.1}" x2="{x2:.1}" y2="{y2:.1}" stroke="{col}" stroke-width="{w}"/>"##);
            let mid = c[i] + (c[(i + 1) % 12] - c[i]).rem_euclid(360.0) / 2.0;
            let (nx, ny) = xy((r_house + r_asp) / 2.0 + 4.0, mid, rot);
            let _ = write!(s, r##"<text x="{nx:.1}" y="{ny:.1}" text-anchor="middle" dominant-baseline="central" font-size="11" fill="{INK3}">{}</text>"##, i + 1);
        }
    }
    // aspect lines
    for x in aspects {
        if x.kind == 0 { continue; }
        let col = match x.kind { 1 | 3 => "#7fb0d4", _ => "#d9776a" };
        let (x1, y1) = xy(r_asp - 2.0, pts[x.a].1, rot);
        let (x2, y2) = xy(r_asp - 2.0, pts[x.b].1, rot);
        let op = 0.9 - x.orb.min(8.0) / 8.0 * 0.5;
        let dash = if x.kind == 1 { r#" stroke-dasharray="4 3""# } else { "" };
        let _ = write!(s, r##"<line x1="{x1:.1}" y1="{y1:.1}" x2="{x2:.1}" y2="{y2:.1}" stroke="{col}" stroke-opacity="{op:.2}" stroke-width="1"{dash}/>"##);
    }
    // axes labels
    for (lab, lon) in [("ASC", asc), ("MC", mc)] {
        if let Some(l) = lon {
            let (x, y) = xy(r_out + 12.0, l, rot);
            let _ = write!(s, r##"<text x="{x:.1}" y="{y:.1}" text-anchor="middle" dominant-baseline="central" font-size="11" fill="{CANDLE}">{lab}</text>"##);
        }
    }
    // planets (only the 10 + node, Lilith, Chiron)
    let disp = spread(planets.iter().enumerate().map(|(i, p)| (i, p.1)).collect(), 9.0);
    for (i, dl) in disp {
        let (key, lon, retro) = planets[i];
        let _ = key;
        let (tx1, ty1) = xy(r_sign, lon, rot);
        let (tx2, ty2) = xy(r_tick, lon, rot);
        let _ = write!(s, r##"<line x1="{tx1:.1}" y1="{ty1:.1}" x2="{tx2:.1}" y2="{ty2:.1}" stroke="{INK2}"/>"##);
        let (lx, ly) = xy(r_tick - 4.0, lon, rot);
        let (px, py) = xy(r_pl + 12.0, dl, rot);
        let _ = write!(s, r##"<line x1="{lx:.1}" y1="{ly:.1}" x2="{px:.1}" y2="{py:.1}" stroke="{INK3}" stroke-opacity=".4"/>"##);
        let (gx, gy) = xy(r_pl, dl, rot);
        let _ = write!(s, r##"<text x="{gx:.1}" y="{gy:.1}" text-anchor="middle" dominant-baseline="central" font-size="21" fill="{INK}">{}&#xFE0E;</text>"##, GLYPHS[i]);
        let (dx, dy) = xy(r_deg, dl, rot);
        let sd = sign_of(lon);
        let d = (lon - sd as f64 * 30.0).floor() as i64;
        let rs = if retro { "r" } else { "" };
        let _ = write!(s, r##"<text x="{dx:.1}" y="{dy:.1}" text-anchor="middle" dominant-baseline="central" font-size="10" fill="{INK2}">{d}°{rs}</text>"##);
    }
    s.push_str("</svg>");
    s
}

// ---------------------------------------------------------------- http

async fn chart(State(st): State<AppState>, Json(r): Json<ChartReq>) -> ApiResult<Json<Value>> {
    let date = NaiveDate::parse_from_str(r.date.trim(), "%Y-%m-%d").map_err(|_| ApiError::bad("bad_date", "Дата должна быть в формате ГГГГ-ММ-ДД"))?;
    let year = chrono::Datelike::year(&date);
    if !(1700..=2100).contains(&year) {
        return Err(ApiError::bad("bad_date", "Расчёт доступен для дат с 1700 по 2100 год"));
    }
    let time = match r.time.as_deref().map(str::trim).filter(|t| !t.is_empty()) {
        Some(t) => Some(NaiveTime::parse_from_str(t, "%H:%M").map_err(|_| ApiError::bad("bad_time", "Время должно быть в формате ЧЧ:ММ"))?),
        None => None,
    };
    let g = geo::geo(&st.cfg.data_dir);
    let place = if let Some(id) = r.city_id {
        let c = g.find(id).ok_or_else(|| ApiError::bad("bad_city", "Город не найден, выберите его из списка"))?;
        let tz: Tz = c.tz.parse().map_err(|_| ApiError::bad("bad_tz", "Не удалось определить часовой пояс города"))?;
        let name = if c.region.is_empty() { format!("{}, {}", c.name, g.country(&c.cc)) } else { format!("{}, {}, {}", c.name, c.region, g.country(&c.cc)) };
        Place { name: Some(name), lat: c.lat, lon: c.lon, tz }
    } else if let (Some(lat), Some(lon), Some(tz)) = (r.lat, r.lon, r.tz.as_deref()) {
        let tz: Tz = tz.parse().map_err(|_| ApiError::bad("bad_tz", "Неизвестный часовой пояс"))?;
        if !(-90.0..=90.0).contains(&lat) || !(-180.0..=180.0).contains(&lon) {
            return Err(ApiError::bad("bad_place", "Некорректные координаты"));
        }
        Place { name: None, lat, lon, tz }
    } else {
        return Err(ApiError::bad("no_place", "Укажите место рождения"));
    };
    let system = r.house_system.as_deref().unwrap_or("placidus");
    let v = build_chart(date, time, &place, system, &st.cfg.data_dir).map_err(|m| ApiError::bad("bad_input", m))?;
    Ok(Json(v))
}

pub fn router() -> Router<AppState> {
    Router::new().route("/chart", post(chart)).merge(geo::router())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn dir() -> std::path::PathBuf { Path::new(env!("CARGO_MANIFEST_DIR")).join("../data") }
    fn greenwich() -> Place { Place { name: None, lat: 51.4779, lon: 0.0, tz: chrono_tz::UTC } }

    #[test]
    fn j2000_sun_and_angles() {
        let d = NaiveDate::from_ymd_opt(2000, 1, 1).unwrap();
        let v = build_chart(d, NaiveTime::from_hms_opt(12, 0, 0), &greenwich(), "placidus", &dir()).unwrap();
        let sun = v["planets"][0]["lon"].as_f64().unwrap();
        assert!((sun - 280.37).abs() < 0.05, "sun {sun}");
        // RAMC 280.46°, obliquity 23.4393°: MC = atan2(sin, cos*cos eps) ≈ 279.61°
        let mc = v["mc"]["lon"].as_f64().unwrap();
        assert!((mc - 279.61).abs() < 0.1, "mc {mc}");
        // ascendant of the same instant at 51.48°N: Aries (independent calculation ≈ 24.2° Aries)
        let asc = v["asc"]["lon"].as_f64().unwrap();
        assert!((asc - 24.2).abs() < 0.3, "asc {asc}");
        assert_eq!(v["houses"].as_array().unwrap().len(), 12);
    }

    #[test]
    fn unknown_time_has_no_houses() {
        let d = NaiveDate::from_ymd_opt(1990, 5, 17).unwrap();
        let v = build_chart(d, None, &greenwich(), "whole", &dir()).unwrap();
        assert!(v["asc"].is_null());
        assert!(v["houses"].as_array().unwrap().is_empty());
        assert!(v["svg"].as_str().unwrap().starts_with("<svg"));
    }

    #[test]
    fn whole_sign_cusps_start_at_sign_boundaries() {
        let d = NaiveDate::from_ymd_opt(1990, 5, 17).unwrap();
        let v = build_chart(d, NaiveTime::from_hms_opt(8, 30, 0), &greenwich(), "whole", &dir()).unwrap();
        for h in v["houses"].as_array().unwrap() {
            assert!((h["lon"].as_f64().unwrap() % 30.0).abs() < 1e-6);
        }
    }
}
