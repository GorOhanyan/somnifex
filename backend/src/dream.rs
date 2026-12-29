//! AI dream reader: retrieval from the dream book + streaming completion via an OpenAI-compatible API (OpenRouter).
use crate::AppState;
use axum::{

    extract::State,
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use serde::Deserialize;
use serde_json::json;


const SYSTEM: &str = "Ты — толкователь снов сайта Somnifex. Опирайся на традиционные армянские толкования из блока «Выдержки из сонника», который приложен к вопросу.
Правила:
- Отвечай по-русски, коротко и тепло: 3–6 абзацев или список.
- Сначала объясни значения основных образов сна по выдержкам и назови, из каких толкований взято (по названиям).
- Если выдержек нет или они не подходят, честно скажи, что в соннике точного толкования не нашлось, и дай осторожное общее толкование, пометив его как «общее».
- Не пугай и не предсказывай беды как факт; отмечай, что толкования традиционные. Не давай медицинских, юридических и финансовых советов.
- Если не хватает деталей (кто, где, что чувствовал), задай 1–2 уточняющих вопроса.";

#[derive(Deserialize)]
pub struct Msg {
    role: String,
    content: String,
}

#[derive(Deserialize)]
pub struct DreamReq {
    #[serde(default)]
    messages: Vec<Msg>,
}

fn err(code: StatusCode, e: &str) -> Response {
    (code, Json(json!({ "error": e }))).into_response()
}

pub fn client_ip(h: &HeaderMap) -> String {
    h.get("x-forwarded-for")
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.split(',').next())
        .map(|s| s.trim().to_string())
        .unwrap_or_else(|| "local".into())
}

pub async fn dream(State(st): State<AppState>, headers: HeaderMap, Json(req): Json<DreamReq>) -> Response {
    if !crate::llm::available(&st) { return err(StatusCode::SERVICE_UNAVAILABLE, "no_key"); }

    if !st.allow(&format!("dream:{}", client_ip(&headers)), st.cfg.rate_per_hour) {
        return err(StatusCode::TOO_MANY_REQUESTS, "rate_limited");
    }

    let msgs: Vec<(String, String)> = req
        .messages
        .into_iter()
        .filter(|m| m.role == "user" || m.role == "assistant")
        .map(|m| (m.role, m.content.chars().take(1500).collect::<String>()))
        .collect();
    let msgs = &msgs[msgs.len().saturating_sub(6)..];
    let Some(last_user) = msgs.iter().rposition(|m| m.0 == "user") else { return err(StatusCode::BAD_REQUEST, "empty") };

    let user_text: String = msgs.iter().filter(|m| m.0 == "user").map(|m| m.1.as_str()).collect::<Vec<_>>().join(" ");
    let found = st.store.retrieve(&user_text, 4);
    let context = if found.is_empty() {
        "(подходящих толкований не найдено)".to_string()
    } else {
        found
            .iter()
            .enumerate()
            .map(|(i, d)| {
                let body: String = d.body.chars().take(1400).collect();
                format!("[{}] {}\n{}", i + 1, d.ru_title.as_deref().unwrap_or(&d.hy_title), body)
            })
            .collect::<Vec<_>>()
            .join("\n\n")
    };

    let mut messages = vec![json!({ "role": "system", "content": SYSTEM })];
    for (i, (role, content)) in msgs.iter().enumerate() {
        let content = if i == last_user { format!("{content}\n\n---\nВыдержки из сонника:\n{context}") } else { content.clone() };
        messages.push(json!({ "role": role, "content": content }));
    }

    let sources = json!(found
        .iter()
        .map(|d| json!({ "s": d.slug, "t": d.ru_title.as_deref().unwrap_or(&d.hy_title) }))
        .collect::<Vec<_>>())
    .to_string();
    match crate::llm::stream(&st, messages, 900, &[("x-sources", crate::llm::urlencode(&sources))]).await {
        Ok(r) => r,
        Err(e) => {
            tracing::warn!(error = %e, "dream upstream error");
            err(StatusCode::BAD_GATEWAY, "upstream")
        }
    }
}
