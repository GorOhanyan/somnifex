//! Passwordless sign-in: email magic link, Telegram Login Widget, VK ID, Google OAuth (off by default).
use super::{cookie_value, current_user, db, hash_token, new_token, session_expiry, set_cookie, User, SESSION_COOKIE, SESSION_DAYS};
use crate::{error::{ApiError, ApiResult}, llm::urlencode, AppState};
use axum::{
    extract::{Query, State},
    http::{header, HeaderMap, HeaderValue, StatusCode},
    response::{IntoResponse, Redirect, Response},
    Json,
};
use chrono::{Duration, Utc};
use serde::Deserialize;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use super::settings::enabled;
use std::collections::HashMap;
use uuid::Uuid;

fn env_opt(name: &str) -> Option<String> {
    super::settings::get(name)
}

fn smtp_configured() -> bool {
    env_opt("SMTP_HOST").is_some() && env_opt("SMTP_FROM").is_some()
}

fn telegram_bot() -> Option<(String, String)> {
    if !enabled("telegram") {
        return None;
    }
    Some((env_opt("TELEGRAM_BOT_TOKEN")?, env_opt("TELEGRAM_BOT_USERNAME")?))
}

/// Google sign-in is kept but switched off by default (AUTH_GOOGLE_ENABLED).
fn google_config() -> Option<(String, String)> {
    if !enabled("google") {
        return None;
    }
    Some((env_opt("GOOGLE_CLIENT_ID")?, env_opt("GOOGLE_CLIENT_SECRET")?))
}

/// VK ID app id (id.vk.com). A web app with PKCE needs no secret.
fn vk_config() -> Option<String> {
    if !enabled("vk") {
        return None;
    }
    env_opt("VK_CLIENT_ID")
}

/// Only same-site paths are allowed as a return address.
pub fn safe_next(next: Option<&str>) -> String {
    match next {
        Some(n) if n.starts_with('/') && !n.starts_with("//") && !n.contains('\\') && !n.contains('\n') && !n.contains('\r') && n.len() <= 300 => n.to_string(),
        _ => "/".to_string(),
    }
}

pub fn valid_email(e: &str) -> bool {
    let e = e.trim();
    if e.len() < 5 || e.len() > 200 || e.contains(char::is_whitespace) {
        return false;
    }
    match e.split_once('@') {
        Some((l, d)) => !l.is_empty() && !d.contains('@') && d.contains('.') && !d.starts_with('.') && !d.ends_with('.'),
        None => false,
    }
}

pub async fn providers(State(st): State<AppState>) -> Json<Value> {
    // The owner's first sign-up stays possible while registration is closed.
    let bootstrap = match (signup_open(), env_opt("ADMIN_EMAIL"), st.db.as_ref()) {
        (false, Some(a), Some(pool)) => !sqlx::query_scalar::<_, bool>("SELECT EXISTS (SELECT 1 FROM users WHERE email = $1)")
            .bind(a.to_lowercase())
            .fetch_one(pool)
            .await
            .unwrap_or(true),
        _ => false,
    };
    Json(json!({
        "signup": signup_open(),
        "bootstrap": bootstrap,
        "email": enabled("email"),
        "smtp": smtp_configured(),
        "telegram": telegram_bot().map(|(_, name)| name),
        "vk": vk_config().is_some(),
        "password": enabled("password"),
        "google": google_config().is_some(),
    }))
}

// ---- sessions ----

pub async fn start_session(st: &AppState, user_id: Uuid) -> ApiResult<HeaderValue> {
    let pool = db(st)?;
    let token = new_token();
    sqlx::query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)")
        .bind(hash_token(&token))
        .bind(user_id)
        .bind(session_expiry(Utc::now()))
        .execute(pool)
        .await?;
    sqlx::query("DELETE FROM sessions WHERE expires_at < now()").execute(pool).await.ok();
    Ok(set_cookie(st, SESSION_COOKIE, &token, SESSION_DAYS * 86400))
}

/// New accounts are allowed (AUTH_SIGNUP_ENABLED). When closed, only existing users sign in,
/// plus the ADMIN_EMAIL account so the owner can reach the admin panel.
pub fn signup_open() -> bool {
    enabled("signup")
}

pub fn may_create(email: Option<&str>) -> bool {
    signup_open() || email.is_some_and(is_admin_email)
}

async fn email_known(st: &AppState, email: &str) -> ApiResult<bool> {
    Ok(sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM users WHERE email = $1)").bind(email).fetch_one(db(st)?).await?)
}

pub fn is_admin_email(email: &str) -> bool {
    env_opt("ADMIN_EMAIL").is_some_and(|a| a.eq_ignore_ascii_case(email))
}

fn display_name_from_email(email: &str) -> String {
    email.split('@').next().unwrap_or("Читатель").chars().take(30).collect()
}

async fn user_by_email(st: &AppState, email: &str) -> ApiResult<Uuid> {
    let pool = db(st)?;
    let email = email.trim().to_lowercase();
    let role = if is_admin_email(&email) { "admin" } else { "user" };
    if !may_create(Some(&email)) && !email_known(st, &email).await? {
        return Err(ApiError::forbidden());
    }
    let id: Uuid = sqlx::query_scalar(
        "INSERT INTO users (id, email, name, role) VALUES ($1, $2, $3, $4)
         ON CONFLICT (email) DO UPDATE SET role = CASE WHEN $4 = 'admin' THEN 'admin' ELSE users.role END
         RETURNING id",
    )
    .bind(Uuid::new_v4())
    .bind(&email)
    .bind(display_name_from_email(&email))
    .bind(role)
    .fetch_one(pool)
    .await?;
    Ok(id)
}

async fn is_banned(st: &AppState, id: Uuid) -> ApiResult<bool> {
    Ok(sqlx::query_scalar("SELECT banned FROM users WHERE id = $1").bind(id).fetch_one(db(st)?).await?)
}

async fn finish_login(st: &AppState, user_id: Uuid, next: &str) -> Response {
    let fail = |code: &str| Redirect::to(&format!("/voiti/?error={code}")).into_response();
    match is_banned(st, user_id).await {
        Ok(false) => {}
        Ok(true) => return fail("banned"),
        Err(_) => return fail("server"),
    }
    match start_session(st, user_id).await {
        Ok(cookie) => ([(header::SET_COOKIE, cookie)], Redirect::to(next)).into_response(),
        Err(_) => fail("server"),
    }
}

// ---- email magic link ----

#[derive(Deserialize)]
pub struct EmailBody {
    email: String,
    next: Option<String>,
    consent: Option<bool>,
}

/// E-mail sign-in only through Russian mail services; the owner's admin address is exempt.
pub fn email_ok(email: &str) -> bool {
    is_admin_email(email) || super::settings::email_domain_ok(email)
}

pub fn foreign_email() -> ApiError {
    ApiError::bad("foreign_email", "По закону для входа подходит только российская почта (Яндекс, Mail.ru, Рамблер). Или войдите по телефону или через VK ID")
}

pub fn no_consent() -> ApiError {
    ApiError::bad("no_consent", "Нужно согласие на обработку персональных данных")
}

pub async fn email_start(State(st): State<AppState>, headers: HeaderMap, Json(b): Json<EmailBody>) -> ApiResult<Json<Value>> {
    let pool = db(&st)?;
    if !enabled("email") {
        return Err(ApiError::bad("email_off", "Вход по почте отключён"));
    }
    let email = b.email.trim().to_lowercase();
    if !valid_email(&email) {
        return Err(ApiError::bad("bad_email", "Проверьте адрес почты"));
    }
    if !email_ok(&email) {
        return Err(foreign_email());
    }
    let (dev, _) = super::device(&st, &headers);
    if !st.allow(&format!("mail:{email}"), 5) || !st.allow(&format!("maildev:{dev}"), 10) {
        return Err(ApiError(StatusCode::TOO_MANY_REQUESTS, "rate_limit", "Слишком много запросов, попробуйте через час".into()));
    }
    if !email_known(&st, &email).await? {
        if !may_create(Some(&email)) {
            return Err(ApiError(StatusCode::FORBIDDEN, "signup_off", "Регистрация пока закрыта".into()));
        }
        if b.consent != Some(true) {
            return Err(no_consent());
        }
    }
    let token = new_token();
    let next = safe_next(b.next.as_deref());
    sqlx::query("INSERT INTO login_tokens (token_hash, email, next_path, expires_at) VALUES ($1, $2, $3, $4)")
        .bind(hash_token(&token))
        .bind(&email)
        .bind(&next)
        .bind(Utc::now() + Duration::minutes(20))
        .execute(pool)
        .await?;
    sqlx::query("DELETE FROM login_tokens WHERE expires_at < now() - interval '1 day'").execute(pool).await.ok();
    let link = format!("{}/api/community/auth/callback?token={}", st.cfg.site_url.trim_end_matches('/'), token);
    if smtp_configured() {
        send_mail(&email, &link).await.map_err(|e| {
            tracing::error!(error = %e, "smtp send failed");
            ApiError::unavailable("mail_failed", "Не удалось отправить письмо, попробуйте позже")
        })?;
        Ok(Json(json!({ "ok": true, "sent": true })))
    } else {
        tracing::info!("DEV login link for {email}: {link}");
        Ok(Json(json!({ "ok": true, "sent": false, "dev": true })))
    }
}

async fn send_mail(to: &str, link: &str) -> anyhow::Result<()> {
    use lettre::{message::header::ContentType, transport::smtp::authentication::Credentials, AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor};
    let host = env_opt("SMTP_HOST").unwrap_or_default();
    let port: u16 = env_opt("SMTP_PORT").and_then(|p| p.parse().ok()).unwrap_or(587);
    let from = env_opt("SMTP_FROM").unwrap_or_default();
    let mut builder = if port == 465 { AsyncSmtpTransport::<Tokio1Executor>::relay(&host)? } else { AsyncSmtpTransport::<Tokio1Executor>::starttls_relay(&host)? }.port(port);
    if let (Some(u), Some(p)) = (env_opt("SMTP_USER"), env_opt("SMTP_PASS")) {
        builder = builder.credentials(Credentials::new(u, p));
    }
    let mail = Message::builder()
        .from(from.parse()?)
        .to(to.parse()?)
        .subject("Вход на Еразахан")
        .header(ContentType::TEXT_PLAIN)
        .body(format!("Здравствуйте!\n\nЧтобы войти на сайт, перейдите по ссылке. Она действует 20 минут и сработает один раз:\n\n{link}\n\nЕсли вы не запрашивали вход, просто проигнорируйте это письмо.\n"))?;
    builder.build().send(mail).await?;
    Ok(())
}

#[derive(Deserialize)]
pub struct CallbackQ {
    token: Option<String>,
}

pub async fn email_callback(State(st): State<AppState>, Query(q): Query<CallbackQ>) -> Response {
    let fail = || Redirect::to("/voiti/?error=link").into_response();
    let (Some(token), Some(pool)) = (q.token, st.db.as_ref()) else { return fail() };
    // Single use: the UPDATE only matches an unused, unexpired token.
    let row: Result<Option<(String, String)>, _> = sqlx::query_as(
        "UPDATE login_tokens SET used = true WHERE token_hash = $1 AND used = false AND expires_at > now() RETURNING email, next_path",
    )
    .bind(hash_token(&token))
    .fetch_optional(pool)
    .await;
    let Ok(Some((email, next))) = row else { return fail() };
    match user_by_email(&st, &email).await {
        Ok(id) => finish_login(&st, id, &safe_next(Some(&next))).await,
        Err(_) => Redirect::to("/voiti/?error=server").into_response(),
    }
}

// ---- Telegram Login Widget ----

fn hmac_sha256(key: &[u8], msg: &[u8]) -> Vec<u8> {
    let mut k = if key.len() > 64 { Sha256::digest(key).to_vec() } else { key.to_vec() };
    k.resize(64, 0);
    let mut inner = Sha256::new();
    inner.update(k.iter().map(|b| b ^ 0x36).collect::<Vec<_>>());
    inner.update(msg);
    let mut outer = Sha256::new();
    outer.update(k.iter().map(|b| b ^ 0x5c).collect::<Vec<_>>());
    outer.update(inner.finalize());
    outer.finalize().to_vec()
}

const TG_FIELDS: &[&str] = &["auth_date", "first_name", "id", "last_name", "photo_url", "username"];

/// https://core.telegram.org/widgets/login#checking-authorization
pub fn telegram_hash_ok(params: &HashMap<String, String>, bot_token: &str) -> bool {
    let Some(hash) = params.get("hash") else { return false };
    let check: Vec<String> = TG_FIELDS.iter().filter_map(|k| params.get(*k).map(|v| format!("{k}={v}"))).collect();
    let secret = Sha256::digest(bot_token.as_bytes());
    let expected = hex::encode(hmac_sha256(&secret, check.join("\n").as_bytes()));
    constant_eq(expected.as_bytes(), hash.to_lowercase().as_bytes())
}

fn constant_eq(a: &[u8], b: &[u8]) -> bool {
    a.len() == b.len() && a.iter().zip(b).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
}

pub async fn telegram(State(st): State<AppState>, Query(params): Query<HashMap<String, String>>) -> Response {
    let Some((bot_token, _)) = telegram_bot() else { return Redirect::to("/voiti/?error=telegram_off").into_response() };
    let fail = |c: &str| Redirect::to(&format!("/voiti/?error={c}")).into_response();
    if !telegram_hash_ok(&params, &bot_token) {
        return fail("telegram");
    }
    let fresh = params.get("auth_date").and_then(|d| d.parse::<i64>().ok()).is_some_and(|d| Utc::now().timestamp() - d < 86400);
    let Some(tg_id) = params.get("id").and_then(|v| v.parse::<i64>().ok()).filter(|_| fresh) else { return fail("telegram") };
    let Some(pool) = st.db.as_ref() else { return fail("server") };
    let name = [params.get("first_name"), params.get("last_name")].into_iter().flatten().cloned().collect::<Vec<_>>().join(" ");
    let name = if name.trim().is_empty() { params.get("username").cloned().unwrap_or_else(|| "Читатель".into()) } else { name };
    if !signup_open() {
        let known: bool = sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM users WHERE telegram_id = $1)").bind(tg_id).fetch_one(pool).await.unwrap_or(false);
        if !known {
            return fail("signup_off");
        }
    }
    let res: Result<Uuid, sqlx::Error> = sqlx::query_scalar(
        "INSERT INTO users (id, name, avatar, telegram_id) VALUES ($1, $2, $3, $4)
         ON CONFLICT (telegram_id) DO UPDATE SET avatar = COALESCE(EXCLUDED.avatar, users.avatar) RETURNING id",
    )
    .bind(Uuid::new_v4())
    .bind(name.chars().take(40).collect::<String>())
    .bind(params.get("photo_url"))
    .bind(tg_id)
    .fetch_one(pool)
    .await;
    match res {
        Ok(id) => finish_login(&st, id, &safe_next(params.get("next").map(String::as_str))).await,
        Err(_) => fail("server"),
    }
}

// ---- VK ID (OAuth 2.1 + PKCE) ----

fn vk_redirect_uri(st: &AppState) -> String {
    format!("{}/api/community/auth/vk/callback", st.cfg.site_url.trim_end_matches('/'))
}

const OAUTH_COOKIE: &str = "eraz_oauth";

#[derive(Deserialize)]
pub struct NextQ {
    next: Option<String>,
}

fn pkce_challenge(verifier: &str) -> String {
    use base64::Engine;
    base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()))
}

pub async fn vk_start(State(st): State<AppState>, Query(q): Query<NextQ>) -> Response {
    let Some(client_id) = vk_config() else { return Redirect::to("/voiti/?error=vk_off").into_response() };
    let state = new_token();
    let verifier = new_token();
    let next_hex = hex::encode(safe_next(q.next.as_deref()));
    let url = format!(
        "https://id.vk.com/authorize?response_type=code&client_id={}&redirect_uri={}&scope={}&state={}&code_challenge={}&code_challenge_method=S256",
        urlencode(&client_id),
        urlencode(&vk_redirect_uri(&st)),
        urlencode("vkid.personal_info email"),
        state,
        pkce_challenge(&verifier)
    );
    let cookie = set_cookie(&st, OAUTH_COOKIE, &format!("{state}.{verifier}.{next_hex}"), 600);
    ([(header::SET_COOKIE, cookie)], Redirect::to(&url)).into_response()
}

#[derive(Deserialize)]
pub struct VkCb {
    code: Option<String>,
    state: Option<String>,
    device_id: Option<String>,
}

fn json_id(v: &Value) -> Option<i64> {
    v.as_i64().or_else(|| v.as_str().and_then(|s| s.parse().ok()))
}

pub async fn vk_callback(State(st): State<AppState>, headers: HeaderMap, Query(q): Query<VkCb>) -> Response {
    let fail = |c: &str| Redirect::to(&format!("/voiti/?error={c}")).into_response();
    let Some(client_id) = vk_config() else { return fail("vk_off") };
    let (Some(code), Some(state), Some(device), Some(cookie)) = (q.code, q.state, q.device_id, cookie_value(&headers, OAUTH_COOKIE)) else { return fail("vk") };
    let mut parts = cookie.splitn(3, '.');
    let (Some(cstate), Some(verifier), Some(next_hex)) = (parts.next(), parts.next(), parts.next()) else { return fail("vk") };
    if !constant_eq(cstate.as_bytes(), state.as_bytes()) {
        return fail("vk");
    }
    let next = hex::decode(next_hex).ok().and_then(|b| String::from_utf8(b).ok());
    let next = safe_next(next.as_deref());
    let body = format!(
        "grant_type=authorization_code&code={}&code_verifier={}&client_id={}&device_id={}&redirect_uri={}&state={}",
        urlencode(&code),
        urlencode(verifier),
        urlencode(&client_id),
        urlencode(&device),
        urlencode(&vk_redirect_uri(&st)),
        urlencode(&state)
    );
    let form = header::HeaderValue::from_static("application/x-www-form-urlencoded");
    let tok: Result<Value, reqwest::Error> = async {
        st.http.post("https://id.vk.com/oauth2/auth").header(header::CONTENT_TYPE, form.clone()).body(body).send().await?.error_for_status()?.json().await
    }
    .await;
    let Some(access) = tok.ok().and_then(|v| v["access_token"].as_str().map(str::to_string)) else { return fail("vk") };
    let info: Result<Value, reqwest::Error> = async {
        let body = format!("client_id={}&access_token={}", urlencode(&client_id), urlencode(&access));
        st.http.post("https://id.vk.com/oauth2/user_info").header(header::CONTENT_TYPE, form.clone()).body(body).send().await?.error_for_status()?.json().await
    }
    .await;
    let Ok(info) = info else { return fail("vk") };
    let u = &info["user"];
    let Some(vk_id) = json_id(&u["user_id"]) else { return fail("vk") };
    let email = u["email"].as_str().map(|e| e.trim().to_lowercase()).filter(|e| valid_email(e));
    let name = format!("{} {}", u["first_name"].as_str().unwrap_or(""), u["last_name"].as_str().unwrap_or(""));
    let name: String = name.trim().chars().take(40).collect();
    let name = if name.is_empty() { "Читатель".to_string() } else { name };
    let avatar = u["avatar"].as_str().filter(|a| a.starts_with("https://") && a.len() <= 300);
    let Some(pool) = st.db.as_ref() else { return fail("server") };
    let res: Result<Uuid, sqlx::Error> = async {
        if let Some(id) = sqlx::query_scalar::<_, Uuid>("SELECT id FROM users WHERE vk_id = $1").bind(vk_id).fetch_optional(pool).await? {
            return Ok(id);
        }
        let admin = email.as_deref().is_some_and(is_admin_email);
        if let Some(e) = &email {
            let linked: Option<Uuid> = sqlx::query_scalar(
                "UPDATE users SET vk_id = $1, avatar = COALESCE(avatar, $2),
                    role = CASE WHEN $3 THEN 'admin' ELSE role END
                 WHERE email = $4 RETURNING id",
            )
            .bind(vk_id)
            .bind(avatar)
            .bind(admin)
            .bind(e)
            .fetch_optional(pool)
            .await?;
            if let Some(id) = linked {
                return Ok(id);
            }
        }
        if !may_create(email.as_deref()) {
            return Err(sqlx::Error::RowNotFound);
        }
        sqlx::query_scalar("INSERT INTO users (id, email, name, avatar, role, vk_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id")
            .bind(Uuid::new_v4())
            .bind(&email)
            .bind(&name)
            .bind(avatar)
            .bind(if admin { "admin" } else { "user" })
            .bind(vk_id)
            .fetch_one(pool)
            .await
    }
    .await;
    match res {
        Ok(id) => finish_login(&st, id, &next).await,
        Err(e) => {
            if matches!(e, sqlx::Error::RowNotFound) {
                return fail("signup_off");
            }
            tracing::error!(error = %e, "vk login failed");
            fail("server")
        }
    }
}

// ---- Google OAuth (kept, off by default) ----

fn google_redirect_uri(st: &AppState) -> String {
    format!("{}/api/community/auth/google/callback", st.cfg.site_url.trim_end_matches('/'))
}

pub async fn google_start(State(st): State<AppState>, Query(q): Query<NextQ>) -> Response {
    let Some((client_id, _)) = google_config() else { return Redirect::to("/voiti/?error=google_off").into_response() };
    let state = new_token();
    let next_hex = hex::encode(safe_next(q.next.as_deref()));
    let url = format!(
        "https://accounts.google.com/o/oauth2/v2/auth?client_id={}&redirect_uri={}&response_type=code&scope={}&state={}&prompt=select_account",
        urlencode(&client_id),
        urlencode(&google_redirect_uri(&st)),
        urlencode("openid email profile"),
        state
    );
    ([(header::SET_COOKIE, set_cookie(&st, OAUTH_COOKIE, &format!("{state}.g.{next_hex}"), 600))], Redirect::to(&url)).into_response()
}

#[derive(Deserialize)]
pub struct GoogleCb {
    code: Option<String>,
    state: Option<String>,
}

pub async fn google_callback(State(st): State<AppState>, headers: HeaderMap, Query(q): Query<GoogleCb>) -> Response {
    let fail = |c: &str| Redirect::to(&format!("/voiti/?error={c}")).into_response();
    let Some((client_id, secret)) = google_config() else { return fail("google_off") };
    let (Some(code), Some(state), Some(cookie)) = (q.code, q.state, cookie_value(&headers, OAUTH_COOKIE)) else { return fail("google") };
    let mut parts = cookie.splitn(3, '.');
    let (Some(cstate), Some(_), Some(next_hex)) = (parts.next(), parts.next(), parts.next()) else { return fail("google") };
    if !constant_eq(cstate.as_bytes(), state.as_bytes()) {
        return fail("google");
    }
    let next = hex::decode(next_hex).ok().and_then(|b| String::from_utf8(b).ok());
    let next = safe_next(next.as_deref());
    let body = format!(
        "code={}&client_id={}&client_secret={}&redirect_uri={}&grant_type=authorization_code",
        urlencode(&code),
        urlencode(&client_id),
        urlencode(&secret),
        urlencode(&google_redirect_uri(&st))
    );
    let tok: Result<Value, reqwest::Error> = async {
        st.http.post("https://oauth2.googleapis.com/token").header(header::CONTENT_TYPE, "application/x-www-form-urlencoded").body(body).send().await?.error_for_status()?.json().await
    }
    .await;
    let Some(access) = tok.ok().and_then(|v| v["access_token"].as_str().map(str::to_string)) else { return fail("google") };
    let info: Result<Value, reqwest::Error> = async {
        st.http.get("https://openidconnect.googleapis.com/v1/userinfo").bearer_auth(access).send().await?.error_for_status()?.json().await
    }
    .await;
    let Ok(info) = info else { return fail("google") };
    let (Some(sub), Some(email)) = (info["sub"].as_str(), info["email"].as_str()) else { return fail("google") };
    if info["email_verified"].as_bool() != Some(true) {
        return fail("google");
    }
    let Some(pool) = st.db.as_ref() else { return fail("server") };
    let email = email.to_lowercase();
    let name = info["name"].as_str().unwrap_or("").chars().take(40).collect::<String>();
    let name = if name.trim().is_empty() { display_name_from_email(&email) } else { name };
    let role = if is_admin_email(&email) { "admin" } else { "user" };
    if !may_create(Some(&email)) && !email_known(&st, &email).await.unwrap_or(false) {
        return fail("signup_off");
    }
    let res: Result<Uuid, sqlx::Error> = sqlx::query_scalar(
        "INSERT INTO users (id, email, name, avatar, role, google_id) VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (email) DO UPDATE SET google_id = COALESCE(users.google_id, EXCLUDED.google_id),
            avatar = COALESCE(users.avatar, EXCLUDED.avatar),
            role = CASE WHEN EXCLUDED.role = 'admin' THEN 'admin' ELSE users.role END
         RETURNING id",
    )
    .bind(Uuid::new_v4())
    .bind(&email)
    .bind(&name)
    .bind(info["picture"].as_str())
    .bind(role)
    .bind(sub)
    .fetch_one(pool)
    .await;
    match res {
        Ok(id) => finish_login(&st, id, &next).await,
        Err(e) => {
            tracing::error!(error = %e, "google login failed");
            fail("server")
        }
    }
}

// ---- me / logout / profile ----

pub async fn me(State(st): State<AppState>, headers: HeaderMap) -> ApiResult<Json<Value>> {
    db(&st)?;
    let user: Option<User> = current_user(&st, &headers).await?;
    Ok(Json(json!({ "user": user.map(|u| u.public()) })))
}

pub async fn logout(State(st): State<AppState>, headers: HeaderMap) -> ApiResult<Response> {
    let pool = db(&st)?;
    if let Some(token) = cookie_value(&headers, SESSION_COOKIE) {
        sqlx::query("DELETE FROM sessions WHERE token_hash = $1").bind(hash_token(&token)).execute(pool).await?;
    }
    Ok(([(header::SET_COOKIE, set_cookie(&st, SESSION_COOKIE, "", 0))], Json(json!({ "ok": true }))).into_response())
}

/// Withdrawal of consent: the account, its sessions, comments and likes are deleted (152-ФЗ ст. 9, 21).
pub async fn delete_me(State(st): State<AppState>, headers: HeaderMap) -> ApiResult<Response> {
    let pool = db(&st)?;
    let user = super::require_user(&st, &headers).await?;
    sqlx::query("DELETE FROM ratings WHERE voter_key = $1").bind(format!("u:{}", user.id)).execute(pool).await?;
    sqlx::query("DELETE FROM users WHERE id = $1").bind(user.id).execute(pool).await?;
    Ok(([(header::SET_COOKIE, set_cookie(&st, SESSION_COOKIE, "", 0))], Json(json!({ "ok": true }))).into_response())
}

#[derive(Deserialize)]
pub struct ProfileBody {
    name: Option<String>,
    avatar: Option<String>,
}

pub async fn update_profile(State(st): State<AppState>, headers: HeaderMap, Json(b): Json<ProfileBody>) -> ApiResult<Json<Value>> {
    let pool = db(&st)?;
    let user = super::require_user(&st, &headers).await?;
    if let Some(name) = b.name {
        let name = name.trim().to_string();
        if name.chars().count() < 2 || name.chars().count() > 40 {
            return Err(ApiError::bad("bad_name", "Имя от 2 до 40 символов"));
        }
        sqlx::query("UPDATE users SET name = $1 WHERE id = $2").bind(name).bind(user.id).execute(pool).await?;
    }
    if let Some(av) = b.avatar {
        let av = av.trim().to_string();
        if !av.is_empty() && (!av.starts_with("https://") || av.len() > 300) {
            return Err(ApiError::bad("bad_avatar", "Ссылка на аватар должна начинаться с https://"));
        }
        sqlx::query("UPDATE users SET avatar = $1 WHERE id = $2").bind(if av.is_empty() { None } else { Some(av) }).bind(user.id).execute(pool).await?;
    }
    let fresh = current_user(&st, &headers).await?;
    Ok(Json(json!({ "user": fresh.map(|u| u.public()) })))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn next_path_is_sanitised() {
        assert_eq!(safe_next(Some("/taro/")), "/taro/");
        assert_eq!(safe_next(Some("//evil.com")), "/");
        assert_eq!(safe_next(Some("https://evil.com")), "/");
        assert_eq!(safe_next(None), "/");
    }

    #[test]
    fn emails() {
        assert!(valid_email("a@b.ru"));
        assert!(!valid_email("a@b"));
        assert!(!valid_email("a b@c.ru"));
        assert!(!valid_email("@c.ru"));
    }

    #[test]
    fn pkce_challenge_is_s256() {
        assert_eq!(pkce_challenge("dBjftJeZ4CVP-mB92K9uXUVNLeaDuHhsEhOQxPv8tFR"), "NI4ISyCtJo4MLo90SCO-akGDLxthcX0pjAj8ObQfkNI");
    }

    #[test]
    fn hmac_known_vector() {
        // RFC 4231 test case 2
        let mac = hmac_sha256(b"Jefe", b"what do ya want for nothing?");
        assert_eq!(hex::encode(mac), "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
    }

    #[test]
    fn telegram_signature_roundtrip() {
        let token = "123456:TEST";
        let mut p: HashMap<String, String> = [("id", "42"), ("first_name", "Ann"), ("auth_date", "1700000000")].into_iter().map(|(a, b)| (a.into(), b.into())).collect();
        let check = "auth_date=1700000000\nfirst_name=Ann\nid=42";
        let secret = Sha256::digest(token.as_bytes());
        p.insert("hash".into(), hex::encode(hmac_sha256(&secret, check.as_bytes())));
        assert!(telegram_hash_ok(&p, token));
        p.insert("first_name".into(), "Eve".into());
        assert!(!telegram_hash_ok(&p, token));
    }
}
