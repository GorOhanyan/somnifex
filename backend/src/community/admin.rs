//! Admin API (role = admin only): moderation queue, decisions, bans, most discussed pages.
use super::{db, require_admin};
use crate::{error::{ApiError, ApiResult}, AppState};
use axum::{
    extract::{Path, State},
    http::HeaderMap,
    routing::{get, post},
    Json, Router,
};
use chrono::{DateTime, Utc};
use serde::Deserialize;
use serde_json::{json, Value};
use uuid::Uuid;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/queue", get(queue))
        .route("/comments/{id}/{action}", post(decide))
        .route("/users/{id}/ban", post(ban))
        .route("/targets", get(targets))
        .route("/stats", get(stats))
        .route("/users/stats", get(user_stats))
        .route("/users", get(users))
        .route("/ai-models/{provider}", get(ai_models))
        .route("/auth-settings", get(super::settings::read).post(super::settings::save))
}

type QueueRow = (i64, String, String, String, Option<String>, DateTime<Utc>, Uuid, String, Option<String>, bool, i64);

pub async fn queue(State(st): State<AppState>, headers: HeaderMap) -> ApiResult<Json<Value>> {
    let pool = db(&st)?;
    require_admin(&st, &headers).await?;
    // Pending comments and published ones that have open reports.
    let rows: Vec<QueueRow> = sqlx::query_as(
        "SELECT c.id, c.target, c.body, c.status, c.moderation_note, c.created_at, u.id, u.name, u.email, u.banned,
                (SELECT count(*) FROM reports r WHERE r.comment_id = c.id AND NOT r.resolved) AS open_reports
         FROM comments c JOIN users u ON u.id = c.user_id
         WHERE c.status = 'pending' OR EXISTS (SELECT 1 FROM reports r WHERE r.comment_id = c.id AND NOT r.resolved)
         ORDER BY open_reports DESC, c.created_at ASC LIMIT 200",
    )
    .fetch_all(pool)
    .await?;
    let mut items = Vec::new();
    for (id, target, body, status, note, created_at, uid, uname, email, banned, open) in rows {
        let reasons: Vec<String> = sqlx::query_scalar("SELECT reason FROM reports WHERE comment_id = $1 AND NOT resolved AND reason <> '' ORDER BY id").bind(id).fetch_all(pool).await?;
        items.push(json!({
            "id": id, "target": target, "body": body, "status": status, "note": note, "created_at": created_at,
            "author": { "id": uid, "name": uname, "email": email, "banned": banned },
            "reports": open, "reasons": reasons,
        }));
    }
    Ok(Json(json!({ "items": items })))
}

pub async fn decide(State(st): State<AppState>, headers: HeaderMap, Path((id, action)): Path<(i64, String)>) -> ApiResult<Json<Value>> {
    let pool = db(&st)?;
    require_admin(&st, &headers).await?;
    let status = match action.as_str() {
        "approve" => "published",
        "reject" => "rejected",
        "hide" => "hidden",
        _ => return Err(ApiError::bad("bad_action", "Неизвестное действие")),
    };
    let n = sqlx::query("UPDATE comments SET status = $1, moderation_note = CASE WHEN $1 = 'published' THEN NULL ELSE COALESCE(moderation_note, 'Решение модератора') END WHERE id = $2")
        .bind(status)
        .bind(id)
        .execute(pool)
        .await?
        .rows_affected();
    if n == 0 {
        return Err(ApiError::not_found("Комментарий не найден"));
    }
    sqlx::query("UPDATE reports SET resolved = true WHERE comment_id = $1").bind(id).execute(pool).await?;
    Ok(Json(json!({ "ok": true, "status": status })))
}

#[derive(Deserialize)]
pub struct BanBody {
    banned: Option<bool>,
}

pub async fn ban(State(st): State<AppState>, headers: HeaderMap, Path(id): Path<Uuid>, body: Option<Json<BanBody>>) -> ApiResult<Json<Value>> {
    let pool = db(&st)?;
    let admin = require_admin(&st, &headers).await?;
    if admin.id == id {
        return Err(ApiError::bad("self_ban", "Нельзя заблокировать себя"));
    }
    let banned = body.and_then(|b| b.0.banned).unwrap_or(true);
    let n = sqlx::query("UPDATE users SET banned = $1 WHERE id = $2 AND role <> 'admin'").bind(banned).bind(id).execute(pool).await?.rows_affected();
    if n == 0 {
        return Err(ApiError::not_found("Пользователь не найден"));
    }
    if banned {
        sqlx::query("DELETE FROM sessions WHERE user_id = $1").bind(id).execute(pool).await?;
        sqlx::query("UPDATE comments SET status = 'hidden', moderation_note = 'Автор заблокирован' WHERE user_id = $1 AND status IN ('published', 'pending')").bind(id).execute(pool).await?;
    }
    Ok(Json(json!({ "ok": true, "banned": banned })))
}

pub async fn targets(State(st): State<AppState>, headers: HeaderMap) -> ApiResult<Json<Value>> {
    let pool = db(&st)?;
    require_admin(&st, &headers).await?;
    let rows: Vec<(String, i64, i64, Option<f64>)> = sqlx::query_as(
        "SELECT t.target, t.comments, coalesce(r.votes, 0), r.avg FROM
           (SELECT target, count(*) AS comments FROM comments WHERE status = 'published' GROUP BY target) t
         LEFT JOIN (SELECT target, count(*) AS votes, avg(stars)::float8 AS avg FROM ratings GROUP BY target) r ON r.target = t.target
         ORDER BY t.comments DESC LIMIT 30",
    )
    .fetch_all(pool)
    .await?;
    let items: Vec<Value> = rows.into_iter().map(|(t, c, v, a)| json!({ "target": t, "comments": c, "votes": v, "avg": a.map(|x| (x * 10.0).round() / 10.0) })).collect();
    Ok(Json(json!({ "items": items })))
}

pub async fn stats(State(st): State<AppState>, headers: HeaderMap) -> ApiResult<Json<Value>> {
    let pool = db(&st)?;
    require_admin(&st, &headers).await?;
    let (users, comments, pending, votes): (i64, i64, i64, i64) = sqlx::query_as(
        "SELECT (SELECT count(*) FROM users), (SELECT count(*) FROM comments WHERE status = 'published'), (SELECT count(*) FROM comments WHERE status = 'pending'), (SELECT count(*) FROM ratings)",
    )
    .fetch_one(pool)
    .await?;
    Ok(Json(json!({ "users": users, "comments": comments, "pending": pending, "votes": votes })))
}

/// Reader counts for the admin panel: total, new, and by sign-in method.
pub async fn user_stats(State(st): State<AppState>, headers: HeaderMap) -> ApiResult<Json<Value>> {
    let pool = db(&st)?;
    require_admin(&st, &headers).await?;
    type Row = (i64, i64, i64, i64, i64, i64, i64, i64, i64, i64);
    let (total, day, week, month, vk, telegram, google, email, banned, password): Row = sqlx::query_as(
        "SELECT count(*),
                count(*) FILTER (WHERE created_at > now() - interval '1 day'),
                count(*) FILTER (WHERE created_at > now() - interval '7 days'),
                count(*) FILTER (WHERE created_at > now() - interval '30 days'),
                count(*) FILTER (WHERE vk_id IS NOT NULL),
                count(*) FILTER (WHERE telegram_id IS NOT NULL),
                count(*) FILTER (WHERE google_id IS NOT NULL),
                count(*) FILTER (WHERE email IS NOT NULL AND password_hash IS NULL AND vk_id IS NULL AND telegram_id IS NULL AND google_id IS NULL),
                count(*) FILTER (WHERE banned),
                count(*) FILTER (WHERE password_hash IS NOT NULL)
         FROM users",
    )
    .fetch_one(pool)
    .await?;
    let online: i64 = sqlx::query_scalar("SELECT count(DISTINCT user_id) FROM sessions WHERE expires_at > now() AND created_at > now() - interval '30 days'")
        .fetch_one(pool)
        .await?;
    Ok(Json(json!({
        "total": total, "day": day, "week": week, "month": month, "banned": banned, "signed_in": online,
        "by": { "password": password, "vk": vk, "telegram": telegram, "google": google, "email": email }
    })))
}

/// Models a configured AI provider offers, to pick one in the admin panel.
pub async fn ai_models(State(st): State<AppState>, headers: HeaderMap, Path(provider): Path<String>) -> ApiResult<Json<Value>> {
    require_admin(&st, &headers).await?;
    match crate::llm::list_models(&st, &provider).await {
        Ok(models) => Ok(Json(json!({ "models": models }))),
        Err(e) => Err(ApiError::bad("models", &format!("Не удалось получить список моделей: {e}"))),
    }
}

type UserRow = (Uuid, String, Option<String>, Option<String>, String, bool, DateTime<Utc>, bool, bool, bool, bool, i64);

/// Latest readers with how they sign in, for the admin panel.
pub async fn users(State(st): State<AppState>, headers: HeaderMap) -> ApiResult<Json<Value>> {
    let pool = db(&st)?;
    require_admin(&st, &headers).await?;
    let rows: Vec<UserRow> = sqlx::query_as(
        "SELECT u.id, u.name, u.email, u.phone, u.role, u.banned, u.created_at,
                u.password_hash IS NOT NULL, u.vk_id IS NOT NULL, u.telegram_id IS NOT NULL, u.google_id IS NOT NULL,
                (SELECT count(*) FROM comments c WHERE c.user_id = u.id)
         FROM users u ORDER BY u.created_at DESC LIMIT 200",
    )
    .fetch_all(pool)
    .await?;
    let items: Vec<Value> = rows
        .into_iter()
        .map(|(id, name, email, phone, role, banned, created_at, pw, vk, tg, google, comments)| {
            let mut via = Vec::new();
            if pw { via.push("Пароль") }
            if vk { via.push("VK") }
            if tg { via.push("Telegram") }
            if google { via.push("Google") }
            if via.is_empty() && email.is_some() { via.push("Ссылка на почту") }
            json!({ "id": id, "name": name, "email": email, "phone": phone, "admin": role == "admin", "banned": banned,
                    "created_at": created_at, "via": via, "comments": comments })
        })
        .collect();
    Ok(Json(json!({ "items": items })))
}
