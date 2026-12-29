//! Old-site sections and the journal. `GET /api/sections/journal/search?q=` searches article titles.
use crate::error::ApiResult;
use crate::AppState;
use axum::{extract::{Query, State}, routing::get, Json, Router};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{path::Path, sync::OnceLock};

pub fn router() -> Router<AppState> {
    Router::new().route("/journal/search", get(search))
}

#[derive(Clone, Serialize)]
struct Item {
    title: String,
    slug: String,
    rubric: String,
    rubric_title: String,
}

static INDEX: OnceLock<Vec<Item>> = OnceLock::new();

#[derive(Deserialize)]
struct Q {
    q: Option<String>,
}

fn norm(s: &str) -> String {
    s.to_lowercase().replace('ё', "е")
}

/// Front matter value: `key: value` or `key: "value"` between the leading `---` lines.
fn front(text: &str, key: &str) -> Option<String> {
    let body = text.strip_prefix("---\n")?;
    let head = body.split("\n---").next()?;
    head.lines().find_map(|l| {
        let (k, v) = l.split_once(':')?;
        (k.trim() == key).then(|| v.trim().trim_matches('"').to_string())
    })
}

fn load(dir: &Path) -> Vec<Item> {
    let root = dir.join("journal");
    let rubrics: Vec<Value> = std::fs::read_to_string(root.join("rubrics.json"))
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default();
    let mut out = Vec::new();
    for r in rubrics {
        let (Some(rs), Some(rt)) = (r["slug"].as_str(), r["title"].as_str()) else { continue };
        let Ok(rd) = std::fs::read_dir(root.join(rs)) else { continue };
        for e in rd.flatten() {
            let p = e.path();
            if p.extension().and_then(|x| x.to_str()) != Some("md") {
                continue;
            }
            let Ok(text) = std::fs::read_to_string(&p) else { continue };
            if let (Some(title), Some(slug)) = (front(&text, "title"), front(&text, "slug")) {
                out.push(Item { title, slug, rubric: rs.into(), rubric_title: rt.into() });
            }
        }
    }
    out.sort_by(|a, b| a.title.cmp(&b.title));
    out
}

async fn search(State(st): State<AppState>, Query(q): Query<Q>) -> ApiResult<Json<Value>> {
    let index = INDEX.get_or_init(|| load(&st.cfg.data_dir));
    let needle = norm(q.q.as_deref().unwrap_or("").trim());
    if needle.chars().count() < 2 {
        return Ok(Json(json!({ "hits": [] })));
    }
    let mut starts = Vec::new();
    let mut inside = Vec::new();
    for it in index {
        let t = norm(&it.title);
        if t.starts_with(&needle) {
            starts.push(it);
        } else if t.contains(&needle) {
            inside.push(it);
        }
    }
    starts.extend(inside);
    starts.truncate(20);
    Ok(Json(json!({ "hits": starts })))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn front_matter_parses_quoted_values() {
        let t = "---\ntitle: \"Число имени: тест\"\nslug: chislo-imeni\n---\nтекст";
        assert_eq!(front(t, "title").as_deref(), Some("Число имени: тест"));
        assert_eq!(front(t, "slug").as_deref(), Some("chislo-imeni"));
        assert_eq!(front(t, "date"), None);
    }

    #[test]
    fn norm_folds_yo() {
        assert_eq!(norm("Ёлка"), "елка");
    }
}
