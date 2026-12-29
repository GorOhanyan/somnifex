//! Names directory that grows from searches. A search that misses the base runs here:
//! an AI classifier decides whether the text is a personal name; a name gets an AI description,
//! is stored in `ai_names` (approved = false until an admin approves it) and opens at once.
//! Base names: `data/sections/names.json`.
use crate::{
    community::{db, require_admin},
    error::{ApiError, ApiResult},
    AppState,
};
use axum::{
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
    routing::{get, post},
    Json, Router,
};
use serde::Deserialize;
use serde_json::{json, Value};
use std::sync::OnceLock;

#[derive(Deserialize, Clone)]
struct BaseName {
    slug: String,
    name: String,
}

/// Base names as (key, slug); the key is the name before any "(…)" note, normalized.
fn base(st: &AppState) -> &'static Vec<(String, String)> {
    static BASE: OnceLock<Vec<(String, String)>> = OnceLock::new();
    BASE.get_or_init(|| {
        let raw = std::fs::read_to_string(st.cfg.data_dir.join("sections").join("names.json")).unwrap_or_default();
        let list: Vec<BaseName> = serde_json::from_str(&raw).unwrap_or_default();
        list.into_iter()
            .flat_map(|n| {
                let main = n.name.split('(').next().unwrap_or("").to_string();
                // "Анна (Ануш)" style entries: index every variant
                let extra: Vec<String> = n.name.split(['(', ')', ',']).map(str::to_string).collect();
                std::iter::once(main).chain(extra).map(move |v| (key(&v), n.slug.clone()))
            })
            .filter(|(k, _)| !k.is_empty())
            .collect()
    })
}

/// Comparison key: lower case, ё → е, letters only.
pub fn key(s: &str) -> String {
    s.trim().to_lowercase().replace('ё', "е").chars().filter(|c| c.is_alphabetic()).collect()
}

/// Cleans a search: letters, spaces and hyphens, at most 40 chars. None when it cannot be a name.
pub fn clean(q: &str) -> Option<String> {
    let s: String = q.split_whitespace().collect::<Vec<_>>().join(" ");
    let s: String = s.chars().take(40).collect();
    let letters = s.chars().filter(|c| c.is_alphabetic()).count();
    if letters < 2 || !s.chars().all(|c| c.is_alphabetic() || c == ' ' || c == '-' || c == '\'') {
        return None;
    }
    Some(s)
}

/// Russian/Latin to a URL slug ("Мирослава" → "miroslava").
pub fn slugify(s: &str) -> String {
    let mut out = String::new();
    for c in s.to_lowercase().chars() {
        let t = match c {
            'а' => "a", 'б' => "b", 'в' => "v", 'г' => "g", 'д' => "d", 'е' | 'ё' | 'э' => "e", 'ж' => "zh", 'з' => "z",
            'и' => "i", 'й' => "y", 'к' => "k", 'л' => "l", 'м' => "m", 'н' => "n", 'о' => "o", 'п' => "p", 'р' => "r",
            'с' => "s", 'т' => "t", 'у' => "u", 'ф' => "f", 'х' => "kh", 'ц' => "ts", 'ч' => "ch", 'ш' => "sh",
            'щ' => "shch", 'ы' => "y", 'ю' => "yu", 'я' => "ya", 'ь' | 'ъ' => "",
            c if c.is_ascii_alphanumeric() => {
                out.push(c);
                continue;
            }
            _ => "-",
        };
        out.push_str(t);
    }
    let parts: Vec<&str> = out.split('-').filter(|p| !p.is_empty()).collect();
    parts.join("-")
}

/// First JSON object in a model answer (models sometimes wrap it in a code fence).
fn json_in(text: &str) -> Option<Value> {
    let start = text.find('{')?;
    let end = text.rfind('}')?;
    serde_json::from_str(&text[start..=end]).ok()
}

const CLASSIFY: &str = "Ты проверяешь поисковые запросы справочника личных имён. На вход строка, которую человек ввёл в поиск.
Ответь ТОЛЬКО JSON без пояснений:
{\"is_name\": true|false, \"name\": \"имя по-русски с заглавной буквы\", \"full_form\": \"полное имя, если это уменьшительная форма, иначе пустая строка\", \"gender\": \"m\"|\"f\", \"origin\": \"происхождение одним-двумя словами, например «греческое»\", \"confidence\": 0.0–1.0, \"reason\": \"коротко, если не имя\"}
is_name = true только если это реально существующее личное имя (любой страны и эпохи), а не фамилия, слово, бренд, ник, ругательство или набор букв. Не выдумывай имён. Латиницу переведи в принятое русское написание. Если имя бывает и мужским, и женским, выбери более частое.";

const DESCRIBE: &str = "Ты автор справочника имён сайта Somnifex. Пиши по-русски, спокойно и точно, без восклицательных знаков, обращение не нужно.
Ответь ТОЛЬКО JSON: {\"meaning\": \"одна строка как в старом справочнике: сокращение языка и значение, например «Греч. Означает «защитник людей».»\", \"description\": \"Markdown\"}.
description — 250–450 слов, разделы с заголовками ##: «Происхождение и значение», «Характер», «Формы имени», «Именины и покровители» (только если у имени есть святые или памятные дни; иначе раздел пропусти), «Известные носители» (2–4 реальных человека, только если уверен; иначе раздел пропусти).
Только факты, в которых ты уверен. Если происхождение спорно, так и скажи. Характер описывай как традицию толкования имени, а не как приговор.";

async fn lookup(State(st): State<AppState>, headers: HeaderMap, Json(body): Json<Value>) -> ApiResult<Json<Value>> {
    let Some(q) = body["q"].as_str().and_then(clean) else {
        return Ok(Json(json!({ "status": "not_name", "message": "Это не похоже на имя" })));
    };
    let k = key(&q);
    if let Some((_, slug)) = base(&st).iter().find(|(x, _)| *x == k) {
        return Ok(Json(json!({ "status": "found", "slug": slug })));
    }
    let pool = db(&st)?;
    if let Some(slug) = sqlx::query_scalar::<_, String>("SELECT slug FROM ai_names WHERE name_key = $1").bind(&k).fetch_optional(pool).await? {
        return Ok(Json(json!({ "status": "found", "slug": slug })));
    }
    if let Some(reason) = sqlx::query_scalar::<_, String>("SELECT reason FROM name_rejects WHERE query_key = $1").bind(&k).fetch_optional(pool).await? {
        return Ok(Json(json!({ "status": "not_name", "message": if reason.is_empty() { "Это не похоже на имя".to_string() } else { reason } })));
    }
    if !crate::llm::available(&st) {
        return Err(ApiError::unavailable("no_key", "Проверка новых имён сейчас недоступна"));
    }
    if !st.allow(&format!("names:{}", crate::dream::client_ip(&headers)), 20) {
        return Err(ApiError(StatusCode::TOO_MANY_REQUESTS, "rate_limit", "Слишком много новых имён за час, попробуйте позже".into()));
    }

    let ans = crate::llm::chat(&st, vec![json!({ "role": "system", "content": CLASSIFY }), json!({ "role": "user", "content": q })], 300).await?;
    let v = json_in(&ans).ok_or_else(|| ApiError::internal("classifier answer is not JSON"))?;
    let is_name = v["is_name"].as_bool().unwrap_or(false);
    let conf = v["confidence"].as_f64().unwrap_or(0.0);
    if !is_name || conf < 0.7 {
        let reason = v["reason"].as_str().unwrap_or("").chars().take(200).collect::<String>();
        let msg = format!("«{q}» не похоже на личное имя");
        sqlx::query("INSERT INTO name_rejects (query_key, reason) VALUES ($1, $2) ON CONFLICT DO NOTHING").bind(&k).bind(&msg).execute(pool).await?;
        tracing::info!(query = %q, reason = %reason, "name rejected");
        return Ok(Json(json!({ "status": "not_name", "message": msg })));
    }
    let name = v["name"].as_str().map(str::trim).filter(|s| !s.is_empty()).unwrap_or(&q).to_string();
    let gender = if v["gender"].as_str() == Some("f") { "f" } else { "m" };
    let origin = v["origin"].as_str().unwrap_or("").chars().take(60).collect::<String>();

    // A diminutive or another spelling of a name we already have opens that name.
    for cand in [name.as_str(), v["full_form"].as_str().unwrap_or("")] {
        let ck = key(cand);
        if ck.is_empty() {
            continue;
        }
        if let Some((_, slug)) = base(&st).iter().find(|(x, _)| *x == ck) {
            return Ok(Json(json!({ "status": "found", "slug": slug })));
        }
        if let Some(slug) = sqlx::query_scalar::<_, String>("SELECT slug FROM ai_names WHERE name_key = $1").bind(&ck).fetch_optional(pool).await? {
            return Ok(Json(json!({ "status": "found", "slug": slug })));
        }
    }

    let prompt = format!("Имя: {name}\nПол: {}\nПроисхождение по первой оценке: {origin}", if gender == "f" { "женское" } else { "мужское" });
    let ans = crate::llm::chat(&st, vec![json!({ "role": "system", "content": DESCRIBE }), json!({ "role": "user", "content": prompt })], 1400).await?;
    let d = json_in(&ans).ok_or_else(|| ApiError::internal("description answer is not JSON"))?;
    let meaning = d["meaning"].as_str().unwrap_or("").trim().to_string();
    let description = d["description"].as_str().unwrap_or("").trim().to_string();
    if meaning.is_empty() || description.len() < 200 {
        return Err(ApiError::internal("empty description"));
    }

    let mut slug = slugify(&name);
    if slug.is_empty() {
        return Err(ApiError::internal("empty slug"));
    }
    if base(&st).iter().any(|(_, s)| *s == slug) {
        slug = format!("{slug}-{gender}");
    }
    let letter: String = name.chars().next().map(|c| c.to_uppercase().collect()).unwrap_or_default();
    let nk = key(&name);
    let saved: Option<String> = sqlx::query_scalar(
        "INSERT INTO ai_names (slug, name, name_key, gender, letter, origin, meaning, description, query)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (name_key) DO UPDATE SET name_key = EXCLUDED.name_key
         RETURNING slug",
    )
    .bind(&slug).bind(&name).bind(&nk).bind(gender).bind(&letter).bind(&origin).bind(&meaning).bind(&description).bind(&q)
    .fetch_optional(pool)
    .await?;
    Ok(Json(json!({ "status": "created", "slug": saved.unwrap_or(slug) })))
}

fn row(r: &sqlx::postgres::PgRow) -> Value {
    use sqlx::Row;
    json!({
        "slug": r.get::<String, _>("slug"), "name": r.get::<String, _>("name"), "gender": r.get::<String, _>("gender"),
        "letter": r.get::<String, _>("letter"), "origin": r.get::<String, _>("origin"), "meaning": r.get::<String, _>("meaning"),
        "description": r.get::<String, _>("description"), "approved": r.get::<bool, _>("approved"),
    })
}

async fn item(State(st): State<AppState>, Path(slug): Path<String>) -> ApiResult<Json<Value>> {
    let r = sqlx::query("SELECT * FROM ai_names WHERE slug = $1").bind(&slug).fetch_optional(db(&st)?).await?;
    r.map(|r| Json(row(&r))).ok_or_else(|| ApiError::not_found("Имя не найдено"))
}

/// Approved names for the catalog.
async fn list(State(st): State<AppState>) -> ApiResult<Json<Value>> {
    let rows = sqlx::query("SELECT * FROM ai_names WHERE approved ORDER BY name").fetch_all(db(&st)?).await?;
    Ok(Json(json!({ "names": rows.iter().map(row).collect::<Vec<_>>() })))
}

async fn pending(State(st): State<AppState>, headers: HeaderMap) -> ApiResult<Json<Value>> {
    require_admin(&st, &headers).await?;
    let rows = sqlx::query("SELECT * FROM ai_names WHERE NOT approved ORDER BY created_at DESC LIMIT 200").fetch_all(db(&st)?).await?;
    Ok(Json(json!({ "names": rows.iter().map(row).collect::<Vec<_>>() })))
}

async fn decide(State(st): State<AppState>, headers: HeaderMap, Path(slug): Path<String>, Json(body): Json<Value>) -> ApiResult<Json<Value>> {
    require_admin(&st, &headers).await?;
    let pool = db(&st)?;
    let n = if body["approve"].as_bool().unwrap_or(false) {
        sqlx::query("UPDATE ai_names SET approved = true WHERE slug = $1").bind(&slug).execute(pool).await?.rows_affected()
    } else {
        sqlx::query("DELETE FROM ai_names WHERE slug = $1").bind(&slug).execute(pool).await?.rows_affected()
    };
    if n == 0 {
        return Err(ApiError::not_found("Имя не найдено"));
    }
    Ok(Json(json!({ "ok": true })))
}

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/lookup", post(lookup))
        .route("/list", get(list))
        .route("/item/{slug}", get(item))
        .route("/pending", get(pending))
        .route("/decide/{slug}", post(decide))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cleans_and_keys() {
        assert_eq!(clean("  Мирослава  "), Some("Мирослава".into()));
        assert_eq!(clean("Анна-Мария"), Some("Анна-Мария".into()));
        assert_eq!(clean("123"), None);
        assert_eq!(clean("a"), None);
        assert_eq!(clean("drop table;"), None);
        assert_eq!(key("Алёна"), "алена");
    }

    #[test]
    fn slugs() {
        assert_eq!(slugify("Мирослава"), "miroslava");
        assert_eq!(slugify("Анна-Мария"), "anna-mariya");
        assert_eq!(slugify("Щука ъ"), "shchuka");
        assert_eq!(slugify("John"), "john");
    }

    #[test]
    fn finds_json() {
        let v = json_in("```json\n{\"is_name\": true}\n```").unwrap();
        assert_eq!(v["is_name"], true);
    }
}
