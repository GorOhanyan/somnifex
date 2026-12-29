//! Tarot: card data (RWS deck), card of the day, streaming AI reading.
//! Data: `data/tarot/major.json`, `data/tarot/minor.json` (cards), `data/tarot/spreads.json` (spreads).
use crate::{error::ApiError, AppState};
use axum::{
    extract::{Query, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    path::Path,
    sync::{Arc, RwLock},
};

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Card {
    pub slug: String,
    pub name: String,
    pub arcana: String,
    pub suit: Option<String>,
    pub number: Value,
    pub keywords: Vec<String>,
    pub upright: String,
    pub reversed: String,
    pub love: String,
    pub work: String,
    pub advice: String,
    pub yes_no: String,
    pub image: String,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Position {
    pub name: String,
    pub meaning: String,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Spread {
    pub slug: String,
    pub name: String,
    pub short: String,
    pub description: String,
    pub positions: Vec<Position>,
}

static CARDS: RwLock<Option<Arc<Vec<Card>>>> = RwLock::new(None);

fn read_array<T: for<'de> Deserialize<'de>>(path: &Path) -> Vec<T> {
    std::fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str::<Vec<T>>(&s).map_err(|e| tracing::warn!(file = %path.display(), error = %e, "tarot data")).ok())
        .unwrap_or_default()
}

/// All cards, majors then minors. Cached once non-empty; re-read while the files are still missing.
fn cards(st: &AppState) -> Arc<Vec<Card>> {
    if let Some(c) = CARDS.read().unwrap().as_ref() {
        return c.clone();
    }
    let dir = st.cfg.data_dir.join("tarot");
    let mut all: Vec<Card> = read_array(&dir.join("major.json"));
    all.extend(read_array::<Card>(&dir.join("minor.json")));
    let all = Arc::new(all);
    if !all.is_empty() {
        *CARDS.write().unwrap() = Some(all.clone());
    }
    all
}

fn spreads(st: &AppState) -> Vec<Spread> {
    read_array(&st.cfg.data_dir.join("tarot").join("spreads.json"))
}

/// Calendar date in Moscow, the site audience's day.
fn today() -> String {
    chrono::Utc::now().with_timezone(&chrono_tz::Europe::Moscow).format("%Y-%m-%d").to_string()
}

/// Deterministic index for a visitor on a date.
fn pick(seed: &str, date: &str, len: usize) -> usize {
    let h = Sha256::digest(format!("{seed}|{date}").as_bytes());
    let n = u64::from_be_bytes(h[..8].try_into().unwrap());
    (n % len as u64) as usize
}

async fn all_cards(State(st): State<AppState>) -> Result<Json<Value>, ApiError> {
    let c = cards(&st);
    if c.is_empty() {
        return Err(ApiError::unavailable("no_data", "Колода пока недоступна"));
    }
    Ok(Json(json!({ "cards": *c })))
}

async fn all_spreads(State(st): State<AppState>) -> Json<Value> {
    Json(json!({ "spreads": spreads(&st) }))
}

#[derive(Deserialize)]
struct DayQ {
    #[serde(default)]
    seed: String,
}

async fn card_of_day(State(st): State<AppState>, Query(q): Query<DayQ>, headers: HeaderMap) -> Result<Json<Value>, ApiError> {
    let c = cards(&st);
    if c.is_empty() {
        return Err(ApiError::unavailable("no_data", "Колода пока недоступна"));
    }
    let seed: String = if q.seed.trim().is_empty() { crate::dream::client_ip(&headers) } else { q.seed.chars().take(80).collect() };
    let date = today();
    let card = &c[pick(&seed, &date, c.len())];
    Ok(Json(json!({ "date": date, "card": card })))
}

#[derive(Deserialize)]
struct Drawn {
    slug: String,
    #[serde(default)]
    reversed: bool,
}

#[derive(Deserialize)]
struct ReadingReq {
    spread: String,
    #[serde(default)]
    question: String,
    cards: Vec<Drawn>,
    /// Deck slug from `data/decks/<slug>.json`; empty or "raider-ueit" means the built-in RWS deck.
    #[serde(default)]
    deck: String,
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct DeckFile {
    name: String,
    family: String,
    cards: Vec<Card>,
}

/// A deck file by slug (letters, digits, dashes only).
fn read_deck(st: &AppState, slug: &str) -> Option<DeckFile> {
    if slug.is_empty() || !slug.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-') {
        return None;
    }
    let raw = std::fs::read_to_string(st.cfg.data_dir.join("decks").join(format!("{slug}.json"))).ok()?;
    serde_json::from_str(&raw).map_err(|e| tracing::warn!(deck = slug, error = %e, "deck data")).ok()
}

/// Spreads of a deck family: tarot uses the tarot spreads, runes and oracles their own files.
fn family_spreads(st: &AppState, family: &str) -> Vec<Spread> {
    match family {
        "runes" => read_array(&st.cfg.data_dir.join("decks").join("_spreads-runes.json")),
        "oracle" => read_array(&st.cfg.data_dir.join("decks").join("_spreads-oracle.json")),
        _ => spreads(st),
    }
}

fn system_prompt(family: &str, deck: &str) -> String {
    let (who, what) = match family {
        "runes" => ("рунолог", "руны"),
        "oracle" => ("толкователь гадательных карт", "карты"),
        _ => ("таролог", "карты"),
    };
    SYSTEM.replace("таролог", who).replace("Колода Райдера — Уэйта", &format!("Система: {deck}")).replace("выпавшие карты", &format!("выпавшие {what}"))
}

const SYSTEM: &str = "Ты — таролог сайта Somnifex. Колода Райдера — Уэйта. Тебе дают вопрос, расклад, позиции и выпавшие карты вместе с их значениями.
Правила:
- Отвечай по-русски, спокойно и по делу, без воды: 4–7 абзацев.
- Разбери каждую карту в её позиции, опираясь на приложенные значения, затем сведи карты в общий вывод и дай практический совет.
- Перевёрнутая карта читается по её отдельному значению. Для «Да или нет» начни с короткого ответа («скорее да», «скорее нет» или «пока неясно») и объясни его.
- Не пугай и не предсказывай беды как факт: расклад показывает тенденции, а не приговор. Не давай медицинских, юридических и финансовых советов.
- Если вопроса нет, толкуй расклад как общий взгляд на ситуацию.";

/// Builds the user prompt from the spread, the question and the drawn cards.
fn build_prompt(spread: &Spread, question: &str, drawn: &[(&Card, bool)]) -> String {
    let mut s = format!("Расклад: {}\n", spread.name);
    s += &format!("Вопрос: {}\n\n", if question.trim().is_empty() { "(без вопроса, общий взгляд)" } else { question.trim() });
    for (i, (card, rev)) in drawn.iter().enumerate() {
        let pos = &spread.positions[i];
        let meaning: String = if *rev && !card.reversed.is_empty() { card.reversed.clone() } else { card.upright.clone() };
        let meaning: String = meaning.chars().take(900).collect();
        s += &format!(
            "{}. Позиция «{}» ({}): {}, {}.\nКлючевые слова: {}\nЗначение: {}\nВ любви: {}\nВ работе: {}\n\n",
            i + 1,
            pos.name,
            pos.meaning,
            card.name,
            if *rev { "перевёрнутая" } else { "прямая" },
            card.keywords.join(", "),
            meaning,
            card.love.chars().take(300).collect::<String>(),
            card.work.chars().take(300).collect::<String>(),
        );
        if spread.slug == "da-ili-net" && !card.yes_no.is_empty() {
            // A reversed card turns the answer over (the site shows the same).
            let yn = match (card.yes_no.as_str(), *rev) {
                ("да", true) => "нет",
                ("нет", true) => "да",
                (other, _) => other,
            };
            s += &format!("Ответ карты в раскладе «да или нет»: {yn}\n\n");
        }
    }
    s
}

fn err(code: StatusCode, e: &str, msg: &str) -> Response {
    (code, Json(json!({ "error": e, "message": msg }))).into_response()
}

async fn reading(State(st): State<AppState>, headers: HeaderMap, Json(req): Json<ReadingReq>) -> Response {
    if !crate::llm::available(&st) {
        return err(StatusCode::SERVICE_UNAVAILABLE, "no_key", "Толкование от таролога сейчас недоступно");
    }
    if !st.allow(&format!("tarot:{}", crate::dream::client_ip(&headers)), st.cfg.rate_per_hour) {
        return err(StatusCode::TOO_MANY_REQUESTS, "rate_limited", "Слишком много запросов, попробуйте позже");
    }
    let custom = if req.deck.is_empty() || req.deck == "raider-ueit" {
        None
    } else {
        match read_deck(&st, &req.deck) {
            Some(d) => Some(d),
            None => return err(StatusCode::BAD_REQUEST, "bad_deck", "Неизвестная колода"),
        }
    };
    let (all, family, deck_name) = match &custom {
        Some(d) => (Arc::new(d.cards.clone()), d.family.clone(), d.name.clone()),
        None => (cards(&st), "tarot".to_string(), "Колода Райдера — Уэйта".to_string()),
    };
    let Some(spread) = family_spreads(&st, &family).into_iter().find(|s| s.slug == req.spread) else {
        return err(StatusCode::BAD_REQUEST, "bad_spread", "Неизвестный расклад");
    };
    if req.cards.len() != spread.positions.len() {
        return err(StatusCode::BAD_REQUEST, "bad_cards", "Число карт не совпадает с раскладом");
    }
    let mut drawn: Vec<(&Card, bool)> = Vec::new();
    for d in &req.cards {
        let Some(c) = all.iter().find(|c| c.slug == d.slug) else {
            return err(StatusCode::BAD_REQUEST, "bad_card", "Неизвестная карта");
        };
        if drawn.iter().any(|(x, _)| x.slug == c.slug) {
            return err(StatusCode::BAD_REQUEST, "dup_card", "Карты не должны повторяться");
        }
        drawn.push((c, d.reversed));
    }
    let question: String = req.question.chars().take(500).collect();
    let messages = vec![
        json!({ "role": "system", "content": system_prompt(&family, &deck_name) }),
        json!({ "role": "user", "content": build_prompt(&spread, &question, &drawn) }),
    ];
    match crate::llm::stream(&st, messages, 1400, &[]).await {
        Ok(r) => r,
        Err(e) => {
            tracing::warn!(error = %e, "tarot upstream error");
            err(StatusCode::BAD_GATEWAY, "upstream", "Не удалось получить толкование, попробуйте ещё раз")
        }
    }
}

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/cards", get(all_cards))
        .route("/spreads", get(all_spreads))
        .route("/card-of-day", get(card_of_day))
        .route("/reading", post(reading))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fixture() -> Vec<Card> {
        serde_json::from_str(
            r#"[{"slug":"shut","name":"Шут","arcana":"major","suit":null,"number":0,"keywords":["начало","риск"],"upright":"Новый путь.","reversed":"Безрассудство.","love":"Лёгкость.","work":"Новый проект.","advice":"Решайтесь.","yes_no":"да","image":"/tarot/shut.jpg"},
                {"slug":"tuz-kubki","name":"Туз Кубков","arcana":"minor","suit":"kubki","number":1,"keywords":["чувства"],"upright":"Новая любовь.","reversed":"Закрытость.","love":"","work":"","advice":"","yes_no":"да","image":"/tarot/tuz-kubki.jpg"}]"#,
        )
        .unwrap()
    }

    #[test]
    fn pick_is_deterministic_and_in_range() {
        let a = pick("visitor-1", "2026-12-16", 78);
        assert_eq!(a, pick("visitor-1", "2026-12-16", 78));
        assert!(a < 78);
        let days: std::collections::HashSet<_> = (1..=28).map(|d| pick("visitor-1", &format!("2026-12-{d:02}"), 78)).collect();
        assert!(days.len() > 10);
    }

    #[test]
    fn prompt_uses_reversed_meaning() {
        let c = fixture();
        let sp = Spread { slug: "da-ili-net".into(), name: "Да или нет".into(), positions: vec![Position { name: "Ответ".into(), meaning: "x".into() }], ..Default::default() };
        let p = build_prompt(&sp, "Стоит ли ехать?", &[(&c[0], true)]);
        assert!(p.contains("Безрассудство.") && !p.contains("Новый путь.") && p.contains("перевёрнутая") && p.contains("«да или нет»: нет"));
    }

    #[test]
    fn spreads_file_is_valid() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../data/tarot/spreads.json");
        let s: Vec<Spread> = read_array(&path);
        let n: Vec<usize> = s.iter().map(|x| x.positions.len()).collect();
        assert_eq!(n, vec![1, 1, 3, 10, 7]);
    }
}
