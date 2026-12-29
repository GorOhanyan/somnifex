//! Comments: two-level threads, likes, reports, edit/delete within 15 minutes, moderation on every write.
use super::{clean_target, current_user, db, moderation, require_user, within_edit_window};
use crate::{error::{ApiError, ApiResult}, AppState};
use axum::{
    extract::{Path, Query, State},
    http::{HeaderMap, StatusCode},
    Json,
};
use chrono::{DateTime, Utc};
use serde::Deserialize;
use serde_json::{json, Value};
use uuid::Uuid;

const MAX_LEN: usize = 2000;
const MIN_LEN: usize = 2;

#[derive(sqlx::FromRow)]
struct Row {
    id: i64,
    parent_id: Option<i64>,
    user_id: Uuid,
    author_name: String,
    author_avatar: Option<String>,
    body: String,
    status: String,
    likes: i32,
    moderation_note: Option<String>,
    created_at: DateTime<Utc>,
    edited_at: Option<DateTime<Utc>>,
    liked: bool,
}

fn row_json(r: &Row, me: Option<Uuid>) -> Value {
    let mine = me == Some(r.user_id);
    let now = Utc::now();
    json!({
        "id": r.id,
        "parent_id": r.parent_id,
        "author": { "name": r.author_name, "avatar": r.author_avatar },
        "body": r.body,
        "status": r.status,
        "note": if mine { r.moderation_note.clone() } else { None },
        "likes": r.likes,
        "liked": r.liked,
        "mine": mine,
        "can_edit": mine && within_edit_window(r.created_at, now),
        "created_at": r.created_at,
        "edited_at": r.edited_at,
    })
}

const SELECT: &str = "SELECT c.id, c.parent_id, c.user_id, u.name AS author_name, u.avatar AS author_avatar, c.body, c.status, c.likes, c.moderation_note, c.created_at, c.edited_at,
    EXISTS (SELECT 1 FROM comment_likes l WHERE l.comment_id = c.id AND l.user_id = $2) AS liked
    FROM comments c JOIN users u ON u.id = c.user_id";

#[derive(Deserialize)]
pub struct ListQ {
    target: String,
    sort: Option<String>,
}

pub async fn list(State(st): State<AppState>, headers: HeaderMap, Query(q): Query<ListQ>) -> ApiResult<Json<Value>> {
    let pool = db(&st)?;
    let target = clean_target(&q.target)?;
    let me = current_user(&st, &headers).await?.map(|u| u.id);
    let order = if q.sort.as_deref() == Some("new") { "c.created_at DESC" } else { "c.likes DESC, c.created_at DESC" };
    let rows: Vec<Row> = sqlx::query_as(sqlx::AssertSqlSafe(format!(
        "{SELECT} WHERE c.target = $1 AND u.banned = false AND (c.status = 'published' OR (c.user_id = $2 AND c.status IN ('pending', 'rejected')))
         ORDER BY {order} LIMIT 500"
    )))
    .bind(&target)
    .bind(me)
    .fetch_all(pool)
    .await?;
    let total = rows.iter().filter(|r| r.status == "published").count();
    let threads: Vec<Value> = rows
        .iter()
        .filter(|r| r.parent_id.is_none())
        .map(|top| {
            let mut replies: Vec<&Row> = rows.iter().filter(|r| r.parent_id == Some(top.id)).collect();
            replies.sort_by_key(|r| r.created_at);
            let mut v = row_json(top, me);
            v["replies"] = Value::Array(replies.into_iter().map(|r| row_json(r, me)).collect());
            v
        })
        .collect();
    Ok(Json(json!({ "target": target, "total": total, "comments": threads })))
}

#[derive(Deserialize)]
pub struct CreateBody {
    target: String,
    body: String,
    parent_id: Option<i64>,
}

fn clean_body(b: &str) -> ApiResult<String> {
    let b = b.trim().to_string();
    let n = b.chars().count();
    if n < MIN_LEN {
        return Err(ApiError::bad("too_short", "Комментарий слишком короткий"));
    }
    if n > MAX_LEN {
        return Err(ApiError::bad("too_long", "Комментарий длиннее 2000 символов"));
    }
    Ok(b)
}

fn verdict_message(status: &str) -> &'static str {
    match status {
        "published" => "Комментарий опубликован",
        "pending" => "Комментарий отправлен на проверку и появится после неё",
        _ => "Комментарий не прошёл модерацию",
    }
}

async fn recent_bodies(st: &AppState, user: Uuid, exclude: Option<i64>) -> ApiResult<Vec<String>> {
    Ok(sqlx::query_scalar("SELECT body FROM comments WHERE user_id = $1 AND id <> $2 AND created_at > now() - interval '1 day' ORDER BY id DESC LIMIT 20")
        .bind(user)
        .bind(exclude.unwrap_or(0))
        .fetch_all(db(st)?)
        .await?)
}

pub async fn create(State(st): State<AppState>, headers: HeaderMap, Json(b): Json<CreateBody>) -> ApiResult<Json<Value>> {
    let pool = db(&st)?;
    let user = require_user(&st, &headers).await?;
    if user.banned {
        return Err(ApiError::forbidden());
    }
    let target = clean_target(&b.target)?;
    let body = clean_body(&b.body)?;
    if !st.allow(&format!("comment:{}", user.id), 10) {
        return Err(ApiError(StatusCode::TOO_MANY_REQUESTS, "rate_limit", "Слишком часто. Подождите немного перед следующим комментарием".into()));
    }
    // Replies attach to the top-level comment (two levels only).
    let parent = match b.parent_id {
        Some(pid) => {
            let p: Option<(Option<i64>, String)> = sqlx::query_as("SELECT parent_id, target FROM comments WHERE id = $1 AND status = 'published'")
                .bind(pid)
                .fetch_optional(pool)
                .await?;
            let (grand, ptarget) = p.ok_or_else(|| ApiError::not_found("Комментарий, на который вы отвечаете, не найден"))?;
            if ptarget != target {
                return Err(ApiError::bad("bad_parent", "Комментарий относится к другой странице"));
            }
            Some(grand.unwrap_or(pid))
        }
        None => None,
    };
    let recent = recent_bodies(&st, user.id, None).await?;
    let (verdict, note) = moderation::moderate(&st, &body, &recent).await;
    let status = verdict.as_str();
    let id: i64 = sqlx::query_scalar("INSERT INTO comments (target, parent_id, user_id, body, status, moderation_note) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id")
        .bind(&target)
        .bind(parent)
        .bind(user.id)
        .bind(&body)
        .bind(status)
        .bind(&note)
        .fetch_one(pool)
        .await?;
    let row: Row = sqlx::query_as(sqlx::AssertSqlSafe(format!("{SELECT} WHERE c.id = $1 AND $2::uuid IS NOT NULL"))).bind(id).bind(user.id).fetch_one(pool).await?;
    Ok(Json(json!({ "status": status, "message": verdict_message(status), "note": note, "comment": row_json(&row, Some(user.id)) })))
}

#[derive(Deserialize)]
pub struct EditBody {
    body: String,
}

async fn own_comment(st: &AppState, id: i64, user: Uuid) -> ApiResult<(DateTime<Utc>, String)> {
    let r: Option<(Uuid, DateTime<Utc>, String)> = sqlx::query_as("SELECT user_id, created_at, status FROM comments WHERE id = $1").bind(id).fetch_optional(db(st)?).await?;
    let (owner, created, status) = r.ok_or_else(|| ApiError::not_found("Комментарий не найден"))?;
    if owner != user {
        return Err(ApiError::forbidden());
    }
    Ok((created, status))
}

pub async fn edit(State(st): State<AppState>, headers: HeaderMap, Path(id): Path<i64>, Json(b): Json<EditBody>) -> ApiResult<Json<Value>> {
    let pool = db(&st)?;
    let user = require_user(&st, &headers).await?;
    if user.banned {
        return Err(ApiError::forbidden());
    }
    let (created, status) = own_comment(&st, id, user.id).await?;
    if !within_edit_window(created, Utc::now()) || status == "hidden" {
        return Err(ApiError::bad("edit_closed", "Редактировать можно в течение 15 минут после отправки"));
    }
    let body = clean_body(&b.body)?;
    let recent = recent_bodies(&st, user.id, Some(id)).await?;
    let (verdict, note) = moderation::moderate(&st, &body, &recent).await;
    sqlx::query("UPDATE comments SET body = $1, status = $2, moderation_note = $3, edited_at = now() WHERE id = $4")
        .bind(&body)
        .bind(verdict.as_str())
        .bind(&note)
        .bind(id)
        .execute(pool)
        .await?;
    let row: Row = sqlx::query_as(sqlx::AssertSqlSafe(format!("{SELECT} WHERE c.id = $1 AND $2::uuid IS NOT NULL"))).bind(id).bind(user.id).fetch_one(pool).await?;
    Ok(Json(json!({ "status": verdict.as_str(), "message": verdict_message(verdict.as_str()), "comment": row_json(&row, Some(user.id)) })))
}

pub async fn remove(State(st): State<AppState>, headers: HeaderMap, Path(id): Path<i64>) -> ApiResult<Json<Value>> {
    let pool = db(&st)?;
    let user = require_user(&st, &headers).await?;
    let (created, _) = own_comment(&st, id, user.id).await?;
    if !within_edit_window(created, Utc::now()) {
        return Err(ApiError::bad("delete_closed", "Удалить можно в течение 15 минут после отправки"));
    }
    sqlx::query("DELETE FROM comments WHERE id = $1").bind(id).execute(pool).await?;
    Ok(Json(json!({ "ok": true })))
}

pub async fn like(State(st): State<AppState>, headers: HeaderMap, Path(id): Path<i64>) -> ApiResult<Json<Value>> {
    let pool = db(&st)?;
    let user = require_user(&st, &headers).await?;
    if user.banned {
        return Err(ApiError::forbidden());
    }
    let exists: Option<i64> = sqlx::query_scalar("SELECT id FROM comments WHERE id = $1 AND status = 'published'").bind(id).fetch_optional(pool).await?;
    exists.ok_or_else(|| ApiError::not_found("Комментарий не найден"))?;
    let mut tx = pool.begin().await?;
    let inserted = sqlx::query("INSERT INTO comment_likes (comment_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING").bind(id).bind(user.id).execute(&mut *tx).await?.rows_affected();
    let liked = if inserted == 0 {
        sqlx::query("DELETE FROM comment_likes WHERE comment_id = $1 AND user_id = $2").bind(id).bind(user.id).execute(&mut *tx).await?;
        false
    } else {
        true
    };
    let likes: i32 = sqlx::query_scalar("UPDATE comments SET likes = (SELECT count(*) FROM comment_likes WHERE comment_id = $1) WHERE id = $1 RETURNING likes").bind(id).fetch_one(&mut *tx).await?;
    tx.commit().await?;
    Ok(Json(json!({ "likes": likes, "liked": liked })))
}

#[derive(Deserialize)]
pub struct ReportBody {
    reason: Option<String>,
}

pub async fn report(State(st): State<AppState>, headers: HeaderMap, Path(id): Path<i64>, Json(b): Json<ReportBody>) -> ApiResult<Json<Value>> {
    let pool = db(&st)?;
    let user = require_user(&st, &headers).await?;
    let exists: Option<i64> = sqlx::query_scalar("SELECT id FROM comments WHERE id = $1 AND status = 'published'").bind(id).fetch_optional(pool).await?;
    exists.ok_or_else(|| ApiError::not_found("Комментарий не найден"))?;
    let reason: String = b.reason.unwrap_or_default().trim().chars().take(300).collect();
    sqlx::query("INSERT INTO reports (comment_id, user_id, reason) VALUES ($1, $2, $3) ON CONFLICT (comment_id, user_id) DO NOTHING").bind(id).bind(user.id).bind(reason).execute(pool).await?;
    let open: i64 = sqlx::query_scalar("SELECT count(*) FROM reports WHERE comment_id = $1 AND NOT resolved").bind(id).fetch_one(pool).await?;
    if open >= 3 {
        sqlx::query("UPDATE comments SET status = 'pending', moderation_note = 'Несколько жалоб, скрыт до проверки' WHERE id = $1 AND status = 'published'").bind(id).execute(pool).await?;
    }
    Ok(Json(json!({ "ok": true, "message": "Спасибо, жалоба отправлена модератору" })))
}

pub async fn my_comments(State(st): State<AppState>, headers: HeaderMap) -> ApiResult<Json<Value>> {
    let pool = db(&st)?;
    let user = require_user(&st, &headers).await?;
    let rows: Vec<(i64, String, String, String, Option<String>, i32, DateTime<Utc>)> = sqlx::query_as(
        "SELECT id, target, body, status, moderation_note, likes, created_at FROM comments WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100",
    )
    .bind(user.id)
    .fetch_all(pool)
    .await?;
    let items: Vec<Value> = rows
        .into_iter()
        .map(|(id, target, body, status, note, likes, created_at)| json!({ "id": id, "target": target, "body": body, "status": status, "note": note, "likes": likes, "created_at": created_at }))
        .collect();
    Ok(Json(json!({ "comments": items })))
}
