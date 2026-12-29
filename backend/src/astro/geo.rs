//! City search for the birth place. Data: GeoNames cities15000 (CC BY 4.0), built by `scripts/build_cities.py`
//! into `data/geo/cities.json`.
use crate::{AppState, error::{ApiError, ApiResult}};
use axum::{Json, Router, extract::{Query, State}, routing::get};
use serde::Deserialize;
use serde_json::{Value, json};
use std::{collections::HashMap, path::Path, sync::OnceLock};

#[derive(Debug, Clone)]
pub struct City {
    pub id: u64,
    pub name: String,
    pub cc: String,
    pub region: String,
    pub lat: f64,
    pub lon: f64,
    pub tz: String,
    pub pop: u64,
    /// lowercase, "е" for "ё": the Russian name used for search
    key: String,
}

pub struct Geo {
    pub cities: Vec<City>,
    pub countries: HashMap<String, String>,
    by_id: HashMap<u64, usize>,
}

static GEO: OnceLock<Geo> = OnceLock::new();

fn norm(s: &str) -> String {
    s.trim().to_lowercase().replace('ё', "е").replace('’', "'")
}

fn load(dir: &Path) -> Geo {
    let path = dir.join("geo/cities.json");
    let v: Value = std::fs::read_to_string(&path)
        .ok()
        .and_then(|t| serde_json::from_str(&t).ok())
        .unwrap_or_else(|| {
            tracing::warn!(path = %path.display(), "cities.json not found, city search is empty");
            json!({"countries": {}, "cities": []})
        });
    let countries: HashMap<String, String> = v["countries"]
        .as_object()
        .map(|o| o.iter().filter_map(|(k, v)| v.as_str().map(|s| (k.clone(), s.to_string()))).collect())
        .unwrap_or_default();
    let mut cities = Vec::new();
    for c in v["cities"].as_array().cloned().unwrap_or_default() {
        let a = match c.as_array() { Some(a) if a.len() >= 8 => a, _ => continue };
        let name = a[1].as_str().unwrap_or("").to_string();
        cities.push(City {
            id: a[0].as_u64().unwrap_or(0),
            key: norm(&name),
            name,
            cc: a[2].as_str().unwrap_or("").to_string(),
            region: a[3].as_str().unwrap_or("").to_string(),
            lat: a[4].as_f64().unwrap_or(0.0),
            lon: a[5].as_f64().unwrap_or(0.0),
            tz: a[6].as_str().unwrap_or("UTC").to_string(),
            pop: a[7].as_u64().unwrap_or(0),
        });
    }
    let by_id = cities.iter().enumerate().map(|(i, c)| (c.id, i)).collect();
    Geo { cities, countries, by_id }
}

pub fn geo(dir: &Path) -> &'static Geo {
    GEO.get_or_init(|| load(dir))
}

impl Geo {
    pub fn find(&self, id: u64) -> Option<&City> {
        self.by_id.get(&id).map(|&i| &self.cities[i])
    }
    pub fn country<'a>(&'a self, cc: &'a str) -> &'a str {
        self.countries.get(cc).map(|s| s.as_str()).unwrap_or(cc)
    }
    /// Top `limit` cities by population: name starts with the query first, then any word of the name starts with it.
    pub fn search(&self, q: &str, limit: usize) -> Vec<&City> {
        let q = norm(q);
        if q.is_empty() { return Vec::new(); }
        let mut out: Vec<&City> = self.cities.iter().filter(|c| c.key.starts_with(&q)).take(limit).collect();
        if out.len() < limit {
            for c in self.cities.iter().filter(|c| {
                !c.key.starts_with(&q) && c.key.split([' ', '-']).skip(1).any(|w| w.starts_with(&q))
            }) {
                if out.len() >= limit { break; }
                out.push(c);
            }
        }
        out
    }
}

#[derive(Deserialize)]
struct CityQuery {
    q: Option<String>,
}

async fn cities(State(st): State<AppState>, Query(p): Query<CityQuery>) -> ApiResult<Json<Value>> {
    let q = p.q.unwrap_or_default();
    if q.chars().count() > 60 { return Err(ApiError::bad("bad_query", "Слишком длинный запрос")); }
    let g = geo(&st.cfg.data_dir);
    let items: Vec<Value> = g
        .search(&q, 10)
        .into_iter()
        .map(|c| json!({
            "id": c.id, "name": c.name, "country": g.country(&c.cc), "country_code": c.cc, "region": c.region,
            "lat": c.lat, "lon": c.lon, "tz": c.tz, "population": c.pop,
        }))
        .collect();
    Ok(Json(json!({ "items": items })))
}

pub fn router() -> Router<AppState> {
    Router::new().route("/cities", get(cities))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn g() -> Geo {
        load(Path::new(concat!(env!("CARGO_MANIFEST_DIR"), "/../data")))
    }

    #[test]
    fn finds_yerevan_and_moscow_first() {
        let g = g();
        assert_eq!(g.search("ерев", 10)[0].name, "Ереван");
        let m = g.search("Москв", 10);
        assert_eq!(m[0].name, "Москва");
        assert_eq!(m[0].cc, "RU");
        assert_eq!(g.country("AM"), "Армения");
    }
}
