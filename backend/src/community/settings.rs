//! Login and AI provider settings editable from the admin panel.
//! A value saved in the `settings` table wins over the environment variable of the same name.
use super::{db, require_admin};
use crate::{error::{ApiError, ApiResult}, AppState};
use axum::{extract::State, http::HeaderMap, Json};
use serde::Deserialize;
use serde_json::{json, Value};
use sqlx::PgPool;
use std::{
    collections::HashMap,
    env,
    sync::{OnceLock, RwLock},
};

/// (provider, key, label, secret)
pub const FIELDS: &[(&str, &str, &str, bool)] = &[
    ("signup", "AUTH_SIGNUP_ENABLED", "Включена", false),
    ("password", "AUTH_PASSWORD_ENABLED", "Включён", false),
    ("vk", "AUTH_VK_ENABLED", "Включён", false),
    ("vk", "VK_CLIENT_ID", "ID приложения VK ID", false),
    ("telegram", "AUTH_TELEGRAM_ENABLED", "Включён", false),
    ("telegram", "TELEGRAM_BOT_USERNAME", "Имя бота", false),
    ("telegram", "TELEGRAM_BOT_TOKEN", "Токен бота", true),
    ("email", "AUTH_EMAIL_ENABLED", "Включён", false),
    ("email", "SMTP_HOST", "SMTP-сервер", false),
    ("email", "SMTP_PORT", "Порт", false),
    ("email", "SMTP_USER", "Логин", false),
    ("email", "SMTP_PASS", "Пароль", true),
    ("email", "SMTP_FROM", "Адрес отправителя", false),
    ("ai", "AI_PROVIDER", "Основной провайдер", false),
    ("ai", "OPENROUTER_API_KEY", "Ключ OpenRouter", true),
    ("ai", "OPENROUTER_MODEL", "Модель OpenRouter", false),
    ("ai", "TIMEWEB_API_KEY", "Ключ Timeweb AI", true),
    ("ai", "TIMEWEB_MODEL", "Модель Timeweb AI", false),
    ("google", "AUTH_GOOGLE_ENABLED", "Включён", false),
    ("google", "GOOGLE_CLIENT_ID", "Client ID", false),
    ("google", "GOOGLE_CLIENT_SECRET", "Client secret", true),
    ("legal", "LEGAL_OPERATOR", "Оператор: ФИО полностью (или ИП, организация)", false),
    ("legal", "LEGAL_INN", "ИНН и ОГРН — только для ИП или организации", false),
    ("legal", "LEGAL_ADDRESS", "Почтовый адрес (можно абонентский ящик)", false),
    ("legal", "LEGAL_EMAIL", "Почта для обращений", false),
    ("legal", "LEGAL_RKN", "Номер в реестре операторов РКН", false),
    ("ads", "ADS_RSA_BLOCKS", "ID блоков РСЯ через запятую: R-A-123456-1, R-A-123456-2", false),
    ("ads", "METRIKA_ID", "Номер счётчика Яндекс Метрики", false),
    ("legal", "EMAIL_DOMAINS", "Почтовые домены для входа (* — любые)", false),
];

/// Russian mail services allowed for sign-in (149-ФЗ ст. 8: no foreign services for authorisation).
pub const RU_MAIL: &str = "yandex.ru, ya.ru, yandex.com, narod.ru, mail.ru, bk.ru, inbox.ru, list.ru, internet.ru, rambler.ru, lenta.ru, autorambler.ru, myrambler.ru, ro.ru, vk.com";

/// Defaults for the on/off switches: Google is off until turned on.
fn default_of(key: &str) -> Option<&'static str> {
    match key {
        "AUTH_GOOGLE_ENABLED" => Some("0"),
        // Telegram is a foreign service: off by default (149-ФЗ ст. 8, КоАП 13.55).
        "AUTH_TELEGRAM_ENABLED" => Some("0"),
        // Timeweb AI keeps requests inside Russia; OpenRouter is the fallback.
        "AI_PROVIDER" => Some("timeweb"),
        "EMAIL_DOMAINS" => Some(RU_MAIL),
        "AUTH_SIGNUP_ENABLED" | "AUTH_PASSWORD_ENABLED" | "AUTH_VK_ENABLED" | "AUTH_EMAIL_ENABLED" => Some("1"),
        _ => None,
    }
}

fn cache() -> &'static RwLock<HashMap<String, String>> {
    static C: OnceLock<RwLock<HashMap<String, String>>> = OnceLock::new();
    C.get_or_init(Default::default)
}

pub async fn load(pool: &PgPool) -> Result<(), sqlx::Error> {
    let rows: Vec<(String, String)> = sqlx::query_as("SELECT key, value FROM settings").fetch_all(pool).await?;
    let mut c = cache().write().unwrap();
    c.clear();
    c.extend(rows);
    Ok(())
}

fn from_db(key: &str) -> Option<String> {
    cache().read().unwrap().get(key).cloned().filter(|v| !v.trim().is_empty())
}

fn from_env(key: &str) -> Option<String> {
    env::var(key).ok().map(|v| v.trim().to_string()).filter(|v| !v.is_empty())
}

/// Setting value: admin panel first, then environment, then the built-in default.
pub fn get(key: &str) -> Option<String> {
    from_db(key).or_else(|| from_env(key)).or_else(|| default_of(key).map(str::to_string))
}

pub fn enabled(provider: &str) -> bool {
    matches!(get(&format!("AUTH_{}_ENABLED", provider.to_uppercase())).as_deref(), Some("1" | "true" | "on"))
}

/// Sign-in by e-mail only on the allowed (Russian) mail domains.
pub fn email_domain_ok(email: &str) -> bool {
    let list = get("EMAIL_DOMAINS").unwrap_or_default();
    if list.trim() == "*" {
        return true;
    }
    let Some(domain) = email.rsplit_once('@').map(|(_, d)| d.trim().to_lowercase()) else { return false };
    list.split([',', ' ', '\n']).map(|d| d.trim().trim_start_matches('@').to_lowercase()).any(|d| !d.is_empty() && d == domain)
}

/// Public operator details for the legal pages (149-ФЗ ст. 10, 152-ФЗ ст. 18.1).
pub async fn public_legal() -> Json<Value> {
    let v = |k: &str| get(k).unwrap_or_default();
    Json(json!({
        "operator": v("LEGAL_OPERATOR"),
        "inn": v("LEGAL_INN"),
        "address": v("LEGAL_ADDRESS"),
        "email": v("LEGAL_EMAIL"),
        "rkn": v("LEGAL_RKN"),
        "domains": v("EMAIL_DOMAINS"),
        "rsa": v("ADS_RSA_BLOCKS"),
        "metrika": v("METRIKA_ID"),
    }))
}

fn mask(v: &str) -> String {
    let tail: String = v.chars().rev().take(4).collect::<Vec<_>>().into_iter().rev().collect();
    format!("••••{tail}")
}

pub async fn read(State(st): State<AppState>, headers: HeaderMap) -> ApiResult<Json<Value>> {
    db(&st)?;
    require_admin(&st, &headers).await?;
    let fields: Vec<Value> = FIELDS
        .iter()
        .map(|(provider, key, label, secret)| {
            let (val, source) = match (from_db(key), from_env(key)) {
                (Some(v), _) => (Some(v), "admin"),
                (None, Some(v)) => (Some(v), "env"),
                _ => (default_of(key).map(str::to_string), "default"),
            };
            let shown = match (&val, secret) {
                (Some(v), true) => mask(v),
                (Some(v), false) => v.clone(),
                (None, _) => String::new(),
            };
            json!({ "provider": provider, "key": key, "label": label, "secret": secret, "set": val.is_some(), "value": shown, "source": source })
        })
        .collect();
    Ok(Json(json!({ "fields": fields })))
}

#[derive(Deserialize)]
pub struct SaveBody {
    values: HashMap<String, String>,
}

pub async fn save(State(st): State<AppState>, headers: HeaderMap, Json(b): Json<SaveBody>) -> ApiResult<Json<Value>> {
    let pool = db(&st)?;
    require_admin(&st, &headers).await?;
    for (key, value) in &b.values {
        if !FIELDS.iter().any(|f| f.1 == key) {
            return Err(ApiError::bad("bad_key", "Неизвестная настройка"));
        }
        let value = value.trim();
        if value.len() > 500 {
            return Err(ApiError::bad("too_long", "Слишком длинное значение"));
        }
        if value.is_empty() {
            sqlx::query("DELETE FROM settings WHERE key = $1").bind(key).execute(pool).await?;
        } else {
            sqlx::query("INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()")
                .bind(key)
                .bind(value)
                .execute(pool)
                .await?;
        }
    }
    load(pool).await?;
    read(State(st), headers).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn masks_secrets() {
        assert_eq!(mask("abcdef123456"), "••••3456");
    }

    #[test]
    fn google_off_by_default() {
        assert_eq!(default_of("AUTH_GOOGLE_ENABLED"), Some("0"));
        assert_eq!(default_of("AUTH_VK_ENABLED"), Some("1"));
    }
}
