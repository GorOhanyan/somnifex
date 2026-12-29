//! OpenAI-compatible chat: OpenRouter and Timeweb AI, one falls back to the other. Shared by every AI feature: dream reader, tarot reader, moderation, horoscopes.
use crate::AppState;
use anyhow::{anyhow, Result};
use axum::{
    body::Body,
    http::{header, HeaderValue},
    response::Response,
};
use serde_json::{json, Value};

/// One OpenAI-compatible endpoint: OpenRouter or Timeweb AI.
pub struct Provider {
    pub id: &'static str,
    base: String,
    key: String,
    model: String,
}

fn setting(key: &str) -> Option<String> {
    crate::community::settings::get(key)
}

fn openrouter(st: &AppState) -> Option<Provider> {
    Some(Provider {
        id: "openrouter",
        key: setting("OPENROUTER_API_KEY").or_else(|| st.cfg.openrouter_key.clone())?,
        base: setting("OPENROUTER_BASE_URL").unwrap_or_else(|| st.cfg.openrouter_base.clone()),
        model: setting("OPENROUTER_MODEL").unwrap_or_else(|| st.cfg.model.clone()),
    })
}

fn timeweb() -> Option<Provider> {
    Some(Provider {
        id: "timeweb",
        key: setting("TIMEWEB_API_KEY")?,
        base: setting("TIMEWEB_BASE_URL").unwrap_or_else(|| "https://api.timeweb.ai/v1".into()),
        model: setting("TIMEWEB_MODEL")?,
    })
}

/// Configured providers, the preferred one (AI_PROVIDER) first; the other is the fallback.
pub fn providers(st: &AppState) -> Vec<Provider> {
    let mut v: Vec<Provider> = [openrouter(st), timeweb()].into_iter().flatten().collect();
    if setting("AI_PROVIDER").as_deref() == Some("timeweb") {
        v.reverse();
    }
    v
}

pub fn available(st: &AppState) -> bool {
    !providers(st).is_empty()
}

fn body(p: &Provider, messages: &[Value], max_tokens: u32, temperature: f32, stream: bool) -> Value {
    let mut b = json!({ "model": p.model, "temperature": temperature, "max_tokens": max_tokens, "messages": messages });
    if stream {
        b["stream"] = json!(true);
    }
    if p.id == "openrouter" {
        b["reasoning"] = json!({ "enabled": false });
    }
    b
}

fn request(st: &AppState, p: &Provider, b: &Value) -> reqwest::RequestBuilder {
    let r = st.http.post(format!("{}/chat/completions", p.base.trim_end_matches('/'))).bearer_auth(&p.key).json(b);
    if p.id == "openrouter" { r.header("X-Title", "Somnifex") } else { r }
}

/// One-shot completion, returns the assistant text. Falls back to the next provider on failure.
pub async fn chat(st: &AppState, messages: Vec<Value>, max_tokens: u32) -> Result<String> {
    let mut last = anyhow!("no_key");
    for p in providers(st) {
        let res: Result<String> = async {
            let resp: Value = request(st, &p, &body(&p, &messages, max_tokens, 0.4, false)).send().await?.error_for_status()?.json().await?;
            resp["choices"][0]["message"]["content"].as_str().map(str::to_string).ok_or_else(|| anyhow!("empty answer"))
        }
        .await;
        match res {
            Ok(t) => return Ok(t),
            Err(e) => {
                tracing::warn!(provider = p.id, error = %e, "llm chat failed");
                last = e;
            }
        }
    }
    Err(last)
}

/// Streaming completion proxied to the browser as SSE (OpenAI chunk format).
/// `extra_headers` are added to the response, e.g. ("x-sources", percent-encoded JSON).
pub async fn stream(st: &AppState, messages: Vec<Value>, max_tokens: u32, extra_headers: &[(&'static str, String)]) -> Result<Response> {
    let mut last = anyhow!("no_key");
    for p in providers(st) {
        let resp = match request(st, &p, &body(&p, &messages, max_tokens, 0.5, true)).send().await.and_then(|r| r.error_for_status()) {
            Ok(r) => r,
            Err(e) => {
                tracing::warn!(provider = p.id, error = %e, "llm stream failed");
                last = e.into();
                continue;
            }
        };
        let mut out = Response::new(Body::from_stream(resp.bytes_stream()));
        let h = out.headers_mut();
        h.insert(header::CONTENT_TYPE, HeaderValue::from_static("text/event-stream; charset=utf-8"));
        h.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
        for (k, v) in extra_headers {
            if let Ok(v) = HeaderValue::from_str(v) {
                h.insert(*k, v);
            }
        }
        return Ok(out);
    }
    Err(last)
}

/// Model ids a provider offers (admin panel helper).
pub async fn list_models(st: &AppState, id: &str) -> Result<Vec<String>> {
    let (base, key) = match id {
        "timeweb" => (
            setting("TIMEWEB_BASE_URL").unwrap_or_else(|| "https://api.timeweb.ai/v1".into()),
            setting("TIMEWEB_API_KEY").ok_or_else(|| anyhow!("no_key"))?,
        ),
        _ => (
            setting("OPENROUTER_BASE_URL").unwrap_or_else(|| st.cfg.openrouter_base.clone()),
            setting("OPENROUTER_API_KEY").or_else(|| st.cfg.openrouter_key.clone()).ok_or_else(|| anyhow!("no_key"))?,
        ),
    };
    let v: Value = st.http.get(format!("{}/models", base.trim_end_matches('/'))).bearer_auth(key).send().await?.error_for_status()?.json().await?;
    let mut ids: Vec<String> = v["data"].as_array().into_iter().flatten().filter_map(|m| m["id"].as_str().map(str::to_string)).collect();
    ids.sort();
    Ok(ids)
}

/// Percent-encode for a header value (the browser decodes with decodeURIComponent).
pub fn urlencode(s: &str) -> String {
    s.bytes()
        .map(|b| match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => (b as char).to_string(),
            _ => format!("%{b:02X}"),
        })
        .collect()
}
