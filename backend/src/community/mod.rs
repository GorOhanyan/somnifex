//! Community: passwordless accounts, ratings, comments with moderation, admin.
//! Every handler answers 503 when the database is not configured.
mod admin;
mod auth;
mod comments;
mod moderation;
mod password;
mod ratings;
pub mod settings;

use crate::{error::{ApiError, ApiResult}, AppState};
use axum::{
    http::{header, HeaderMap, HeaderValue},
    routing::{get, post},
    Router,
};
use chrono::{DateTime, Duration, Utc};
use serde::Serialize;
use sha2::{Digest, Sha256};
use sqlx::PgPool;
use uuid::Uuid;

pub const SESSION_COOKIE: &str = "eraz_session";
pub const DEVICE_COOKIE: &str = "eraz_device";
pub const SESSION_DAYS: i64 = 30;
pub const EDIT_WINDOW_MINUTES: i64 = 15;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/auth/providers", get(auth::providers))
        .route("/auth/email", post(auth::email_start))
        .route("/auth/callback", get(auth::email_callback))
        .route("/auth/telegram", get(auth::telegram))
        .route("/auth/register", post(password::register))
        .route("/auth/login", post(password::login))
        .route("/auth/vk/start", get(auth::vk_start))
        .route("/auth/vk/callback", get(auth::vk_callback))
        .route("/auth/google/start", get(auth::google_start))
        .route("/auth/google/callback", get(auth::google_callback))
        .route("/auth/logout", post(auth::logout))
        .route("/me", get(auth::me).post(auth::update_profile).delete(auth::delete_me))
        .route("/legal", get(settings::public_legal))
        .route("/me/comments", get(comments::my_comments))
        .route("/rating", get(ratings::get_rating).post(ratings::post_rating))
        .route("/comments", get(comments::list).post(comments::create))
        .route("/comments/{id}", axum::routing::patch(comments::edit).delete(comments::remove))
        .route("/comments/{id}/like", post(comments::like))
        .route("/comments/{id}/report", post(comments::report))
        .nest("/admin", admin::router())
}

pub fn db(st: &AppState) -> ApiResult<&PgPool> {
    st.db.as_ref().ok_or_else(|| ApiError::unavailable("no_db", "Сообщество временно недоступно"))
}

// ---- tokens and sessions (pure helpers, unit tested) ----

/// SHA-256 of a secret token, hex. Only hashes are stored in the database.
pub fn hash_token(token: &str) -> String {
    hex::encode(Sha256::digest(token.as_bytes()))
}

/// A fresh unguessable token (two random UUIDs, 244 random bits).
pub fn new_token() -> String {
    format!("{}{}", Uuid::new_v4().simple(), Uuid::new_v4().simple())
}

pub fn session_expiry(now: DateTime<Utc>) -> DateTime<Utc> {
    now + Duration::days(SESSION_DAYS)
}

/// Mirrors the `expires_at > now()` check done in SQL; kept for tests and documentation.
#[allow(dead_code)]
pub fn is_expired(expires_at: DateTime<Utc>, now: DateTime<Utc>) -> bool {
    expires_at <= now
}

/// Whether an author may still edit or delete a comment.
pub fn within_edit_window(created_at: DateTime<Utc>, now: DateTime<Utc>) -> bool {
    now - created_at <= Duration::minutes(EDIT_WINDOW_MINUTES)
}

// ---- cookies ----

pub fn cookie_value(headers: &HeaderMap, name: &str) -> Option<String> {
    let raw = headers.get(header::COOKIE)?.to_str().ok()?;
    raw.split(';').find_map(|p| {
        let (k, v) = p.trim().split_once('=')?;
        (k == name && !v.is_empty()).then(|| v.to_string())
    })
}

pub fn set_cookie(st: &AppState, name: &str, value: &str, max_age_secs: i64) -> HeaderValue {
    let secure = if st.cfg.site_url.starts_with("https://") { "; Secure" } else { "" };
    HeaderValue::from_str(&format!("{name}={value}; Path=/; Max-Age={max_age_secs}; HttpOnly; SameSite=Lax{secure}")).unwrap()
}

// ---- current user ----

#[derive(Clone, Debug, sqlx::FromRow)]
pub struct User {
    pub id: Uuid,
    pub email: Option<String>,
    pub name: String,
    pub avatar: Option<String>,
    pub role: String,
    pub banned: bool,
    pub created_at: DateTime<Utc>,
}

impl User {
    pub fn is_admin(&self) -> bool { self.role == "admin" }
    pub fn public(&self) -> PublicUser {
        PublicUser { id: self.id, email: self.email.clone(), name: self.name.clone(), avatar: self.avatar.clone(), admin: self.is_admin(), banned: self.banned, created_at: self.created_at }
    }
}

#[derive(Serialize)]
pub struct PublicUser {
    pub id: Uuid,
    pub email: Option<String>,
    pub name: String,
    pub avatar: Option<String>,
    pub admin: bool,
    pub banned: bool,
    pub created_at: DateTime<Utc>,
}

pub async fn current_user(st: &AppState, headers: &HeaderMap) -> ApiResult<Option<User>> {
    let Some(token) = cookie_value(headers, SESSION_COOKIE) else { return Ok(None) };
    let pool = db(st)?;
    let user = sqlx::query_as::<_, User>(
        "SELECT u.id, u.email, u.name, u.avatar, u.role, u.banned, u.created_at
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = $1 AND s.expires_at > now()",
    )
    .bind(hash_token(&token))
    .fetch_optional(pool)
    .await?;
    Ok(user)
}

pub async fn require_user(st: &AppState, headers: &HeaderMap) -> ApiResult<User> {
    current_user(st, headers).await?.ok_or_else(ApiError::unauthorized)
}

pub async fn require_admin(st: &AppState, headers: &HeaderMap) -> ApiResult<User> {
    let u = require_user(st, headers).await?;
    if u.is_admin() && !u.banned { Ok(u) } else { Err(ApiError::forbidden()) }
}

/// Targets are page identifiers like "natal", "taro/karta-dnya", "erazahan-atam".
pub fn valid_target(t: &str) -> bool {
    !t.is_empty() && t.len() <= 120 && t.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '/' | '-' | '_' | '.'))
}

pub fn clean_target(t: &str) -> ApiResult<String> {
    let t = t.trim().trim_matches('/').to_lowercase();
    if valid_target(&t) { Ok(t) } else { Err(ApiError::bad("bad_target", "Некорректный адрес страницы")) }
}

/// Anonymous device id from the cookie, hashed. Returns (hash, new cookie header if just created).
pub fn device(st: &AppState, headers: &HeaderMap) -> (String, Option<HeaderValue>) {
    match cookie_value(headers, DEVICE_COOKIE) {
        Some(id) => (hash_token(&id), None),
        None => {
            let id = new_token();
            let c = set_cookie(st, DEVICE_COOKIE, &id, 60 * 60 * 24 * 365);
            (hash_token(&id), Some(c))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn token_hash_is_stable_hex() {
        // sha256("abc")
        assert_eq!(hash_token("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        assert_ne!(hash_token("abc"), hash_token("abd"));
    }

    #[test]
    fn tokens_are_unique_and_long() {
        let (a, b) = (new_token(), new_token());
        assert_ne!(a, b);
        assert_eq!(a.len(), 64);
    }

    #[test]
    fn session_lasts_thirty_days() {
        let now = Utc::now();
        let exp = session_expiry(now);
        assert!(!is_expired(exp, now + Duration::days(29)));
        assert!(is_expired(exp, now + Duration::days(30)));
        assert!(is_expired(exp, now + Duration::days(31)));
    }

    #[test]
    fn edit_window_is_fifteen_minutes() {
        let now = Utc::now();
        assert!(within_edit_window(now - Duration::minutes(14), now));
        assert!(!within_edit_window(now - Duration::minutes(16), now));
    }

    #[test]
    fn target_validation() {
        assert_eq!(clean_target("/Taro/karta-dnya/").ok().as_deref(), Some("taro/karta-dnya"));
        assert!(clean_target("a b").is_err());
        assert!(clean_target("").is_err());
        assert!(clean_target(&"a".repeat(121)).is_err());
    }

    #[test]
    fn cookie_parsing() {
        let mut h = HeaderMap::new();
        h.insert(header::COOKIE, HeaderValue::from_static("a=1; eraz_session=xyz; b=2"));
        assert_eq!(cookie_value(&h, "eraz_session").as_deref(), Some("xyz"));
        assert_eq!(cookie_value(&h, "nope"), None);
    }
}
