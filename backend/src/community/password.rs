//! Sign-up and sign-in by phone or email plus a password, without confirmation codes.
use super::settings::enabled;
use crate::{error::{ApiError, ApiResult}, AppState};
use argon2::{
    password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};
use axum::{
    extract::State,
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use serde::Deserialize;
use serde_json::json;
use uuid::Uuid;

#[derive(Debug, PartialEq)]
pub enum Login {
    Email(String),
    Phone(String),
}

/// Email as typed (lowercased) or a phone as +digits; Russian 8XXXXXXXXXX becomes +7XXXXXXXXXX.
pub fn parse_login(raw: &str) -> Option<Login> {
    let s = raw.trim();
    if s.contains('@') {
        let e = s.to_lowercase();
        return super::auth::valid_email(&e).then_some(Login::Email(e));
    }
    if !s.chars().all(|c| c.is_ascii_digit() || " +-()".contains(c)) {
        return None;
    }
    let mut d: String = s.chars().filter(char::is_ascii_digit).collect();
    if d.len() == 11 && d.starts_with('8') && !s.starts_with('+') {
        d.replace_range(0..1, "7");
    } else if d.len() == 10 && d.starts_with('9') {
        d.insert(0, '7');
    }
    (10..=15).contains(&d.len()).then(|| Login::Phone(format!("+{d}")))
}

fn hash(password: &str) -> Option<String> {
    let salt = SaltString::encode_b64(Uuid::new_v4().as_bytes()).ok()?;
    Argon2::default().hash_password(password.as_bytes(), &salt).ok().map(|h| h.to_string())
}

fn verify(password: &str, stored: &str) -> bool {
    PasswordHash::new(stored).is_ok_and(|h| Argon2::default().verify_password(password.as_bytes(), &h).is_ok())
}

fn check_password(p: &str) -> ApiResult<()> {
    let n = p.chars().count();
    if !(6..=128).contains(&n) {
        return Err(ApiError::bad("bad_password", "Пароль от 6 до 128 символов"));
    }
    Ok(())
}

#[derive(Deserialize)]
pub struct Body {
    login: String,
    password: String,
    name: Option<String>,
    consent: Option<bool>,
}

fn off() -> ApiError {
    ApiError::bad("password_off", "Вход по паролю отключён")
}

fn bad_login() -> ApiError {
    ApiError::bad("bad_login", "Введите почту или номер телефона")
}

async fn signed_in(st: &AppState, id: Uuid) -> ApiResult<Response> {
    if sqlx::query_scalar::<_, bool>("SELECT banned FROM users WHERE id = $1").bind(id).fetch_one(super::db(st)?).await? {
        return Err(ApiError(StatusCode::FORBIDDEN, "banned", "Этот аккаунт заблокирован".into()));
    }
    let cookie = super::auth::start_session(st, id).await?;
    Ok(([(header::SET_COOKIE, cookie)], Json(json!({ "ok": true }))).into_response())
}

pub async fn register(State(st): State<AppState>, headers: HeaderMap, Json(b): Json<Body>) -> ApiResult<Response> {
    let pool = super::db(&st)?;
    if !enabled("password") {
        return Err(off());
    }
    let login = parse_login(&b.login).ok_or_else(bad_login)?;
    check_password(&b.password)?;
    if let Login::Email(e) = &login {
        if !super::auth::email_ok(e) {
            return Err(super::auth::foreign_email());
        }
    }
    if b.consent != Some(true) {
        return Err(super::auth::no_consent());
    }
    let (dev, _) = super::device(&st, &headers);
    if !st.allow(&format!("reg:{dev}"), 5) {
        return Err(ApiError(StatusCode::TOO_MANY_REQUESTS, "rate_limit", "Слишком много регистраций, попробуйте через час".into()));
    }
    let name: String = b.name.unwrap_or_default().trim().chars().take(40).collect();
    let (email, phone) = match &login {
        Login::Email(e) => (Some(e.clone()), None),
        Login::Phone(p) => (None, Some(p.clone())),
    };
    let name = if name.chars().count() >= 2 {
        name
    } else {
        email.as_deref().map(|e| e.split('@').next().unwrap_or("Читатель").chars().take(30).collect()).unwrap_or_else(|| "Читатель".into())
    };
    if !super::auth::may_create(email.as_deref()) {
        return Err(ApiError(StatusCode::FORBIDDEN, "signup_off", "Регистрация пока закрыта".into()));
    }
    let role = if email.as_deref().is_some_and(super::auth::is_admin_email) { "admin" } else { "user" };
    let taken: bool = sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM users WHERE email = $1 OR phone = $2)")
        .bind(&email)
        .bind(&phone)
        .fetch_one(pool)
        .await?;
    if taken {
        return Err(ApiError(StatusCode::CONFLICT, "taken", "Такой аккаунт уже есть. Войдите".into()));
    }
    let h = hash(&b.password).ok_or_else(|| ApiError::bad("bad_password", "Не удалось сохранить пароль"))?;
    let id: Uuid = sqlx::query_scalar("INSERT INTO users (id, email, phone, name, password_hash, role) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id")
        .bind(Uuid::new_v4())
        .bind(&email)
        .bind(&phone)
        .bind(&name)
        .bind(h)
        .bind(role)
        .fetch_one(pool)
        .await?;
    signed_in(&st, id).await
}

pub async fn login(State(st): State<AppState>, headers: HeaderMap, Json(b): Json<Body>) -> ApiResult<Response> {
    let pool = super::db(&st)?;
    if !enabled("password") {
        return Err(off());
    }
    let login = parse_login(&b.login).ok_or_else(bad_login)?;
    if let Login::Email(e) = &login {
        if !super::auth::email_ok(e) {
            return Err(super::auth::foreign_email());
        }
    }
    let key = match &login {
        Login::Email(e) | Login::Phone(e) => e.clone(),
    };
    let (dev, _) = super::device(&st, &headers);
    if !st.allow(&format!("pw:{key}"), 10) || !st.allow(&format!("pwdev:{dev}"), 30) {
        return Err(ApiError(StatusCode::TOO_MANY_REQUESTS, "rate_limit", "Слишком много попыток, попробуйте через час".into()));
    }
    let row: Option<(Uuid, Option<String>)> = sqlx::query_as("SELECT id, password_hash FROM users WHERE email = $1 OR phone = $1")
        .bind(&key)
        .fetch_optional(pool)
        .await?;
    match row {
        Some((id, Some(h))) if verify(&b.password, &h) => signed_in(&st, id).await,
        _ => Err(ApiError(StatusCode::UNAUTHORIZED, "wrong", "Неверный логин или пароль".into())),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn logins() {
        assert_eq!(parse_login("Ann@Mail.ru"), Some(Login::Email("ann@mail.ru".into())));
        assert_eq!(parse_login("8 (912) 345-67-89"), Some(Login::Phone("+79123456789".into())));
        assert_eq!(parse_login("+7 912 345 67 89"), Some(Login::Phone("+79123456789".into())));
        assert_eq!(parse_login("9123456789"), Some(Login::Phone("+79123456789".into())));
        assert_eq!(parse_login("+374 91 123456"), Some(Login::Phone("+37491123456".into())));
        assert_eq!(parse_login("ann"), None);
        assert_eq!(parse_login("123"), None);
    }

    #[test]
    fn hash_roundtrip() {
        let h = hash("секрет42").unwrap();
        assert!(verify("секрет42", &h));
        assert!(!verify("секрет43", &h));
    }
}
