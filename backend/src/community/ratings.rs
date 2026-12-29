//! Ratings: 1-5 stars per target. No login: anonymous voters are told apart by a device cookie.
use super::{clean_target, current_user, db, device};
use crate::{error::{ApiError, ApiResult}, AppState};
use axum::{
    extract::{Query, State},
    http::{header, HeaderMap},
    response::{IntoResponse, Response},
    Json,
};
use serde::Deserialize;
use serde_json::json;

#[derive(Deserialize)]
pub struct TargetQ {
    target: String,
}

#[derive(Deserialize)]
pub struct VoteBody {
    target: String,
    stars: i64,
}

#[derive(Debug, PartialEq)]
pub enum VoteChange {
    Created,
    Updated,
    Unchanged,
}

pub fn validate_stars(s: i64) -> Option<i16> {
    (1..=5).contains(&s).then_some(s as i16)
}

/// One vote per voter per target: a second vote replaces the first.
pub fn vote_change(existing: Option<i16>, new: i16) -> VoteChange {
    match existing {
        None => VoteChange::Created,
        Some(old) if old == new => VoteChange::Unchanged,
        Some(_) => VoteChange::Updated,
    }
}

/// Average rounded to one decimal place; 0 when there are no votes.
pub fn average(sum: i64, count: i64) -> f64 {
    if count == 0 { 0.0 } else { (sum as f64 / count as f64 * 10.0).round() / 10.0 }
}

pub fn voter_key(user: Option<&uuid::Uuid>, device_hash: &str) -> String {
    match user {
        Some(id) => format!("u:{id}"),
        None => format!("d:{device_hash}"),
    }
}

async fn summary(st: &AppState, target: &str, keys: &[String]) -> ApiResult<serde_json::Value> {
    let pool = db(st)?;
    let (sum, count): (Option<i64>, i64) = sqlx::query_as("SELECT sum(stars)::bigint, count(*) FROM ratings WHERE target = $1")
        .bind(target)
        .fetch_one(pool)
        .await?;
    let mine: Option<i16> = sqlx::query_scalar("SELECT stars FROM ratings WHERE target = $1 AND voter_key = ANY($2) ORDER BY updated_at DESC LIMIT 1")
        .bind(target)
        .bind(keys)
        .fetch_optional(pool)
        .await?;
    Ok(json!({ "target": target, "avg": average(sum.unwrap_or(0), count), "count": count, "mine": mine }))
}

async fn keys_for(st: &AppState, headers: &HeaderMap) -> ApiResult<(Vec<String>, String, Option<header::HeaderValue>)> {
    let (dev, cookie) = device(st, headers);
    let user = current_user(st, headers).await?;
    let mut keys = vec![voter_key(None, &dev)];
    if let Some(u) = &user {
        keys.push(voter_key(Some(&u.id), &dev));
    }
    let primary = voter_key(user.as_ref().map(|u| &u.id), &dev);
    Ok((keys, primary, cookie))
}

pub async fn get_rating(State(st): State<AppState>, headers: HeaderMap, Query(q): Query<TargetQ>) -> ApiResult<Json<serde_json::Value>> {
    db(&st)?;
    let target = clean_target(&q.target)?;
    let (keys, _, _) = keys_for(&st, &headers).await?;
    Ok(Json(summary(&st, &target, &keys).await?))
}

pub async fn post_rating(State(st): State<AppState>, headers: HeaderMap, Json(b): Json<VoteBody>) -> ApiResult<Response> {
    let pool = db(&st)?;
    let target = clean_target(&b.target)?;
    let stars = validate_stars(b.stars).ok_or_else(|| ApiError::bad("bad_stars", "Оценка от 1 до 5"))?;
    let (keys, primary, cookie) = keys_for(&st, &headers).await?;
    if !st.allow(&format!("rate:{primary}"), 60) {
        return Err(ApiError(axum::http::StatusCode::TOO_MANY_REQUESTS, "rate_limit", "Слишком много оценок, попробуйте позже".into()));
    }
    let existing: Option<i16> = sqlx::query_scalar("SELECT stars FROM ratings WHERE target = $1 AND voter_key = $2")
        .bind(&target)
        .bind(&primary)
        .fetch_optional(pool)
        .await?;
    if vote_change(existing, stars) != VoteChange::Unchanged {
        sqlx::query(
            "INSERT INTO ratings (target, voter_key, stars) VALUES ($1, $2, $3)
             ON CONFLICT (target, voter_key) DO UPDATE SET stars = EXCLUDED.stars, updated_at = now()",
        )
        .bind(&target)
        .bind(&primary)
        .bind(stars)
        .execute(pool)
        .await?;
    }
    let body = summary(&st, &target, &keys).await?;
    let mut resp = Json(body).into_response();
    if let Some(c) = cookie {
        resp.headers_mut().append(header::SET_COOKIE, c);
    }
    Ok(resp)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stars_range() {
        assert_eq!(validate_stars(0), None);
        assert_eq!(validate_stars(6), None);
        assert_eq!(validate_stars(5), Some(5));
        assert_eq!(validate_stars(1), Some(1));
    }

    #[test]
    fn upsert_logic() {
        assert_eq!(vote_change(None, 4), VoteChange::Created);
        assert_eq!(vote_change(Some(4), 4), VoteChange::Unchanged);
        assert_eq!(vote_change(Some(4), 2), VoteChange::Updated);
    }

    #[test]
    fn average_rounding() {
        assert_eq!(average(0, 0), 0.0);
        assert_eq!(average(14, 3), 4.7);
        assert_eq!(average(10, 2), 5.0);
    }

    #[test]
    fn voter_keys_differ() {
        let id = uuid::Uuid::nil();
        assert_eq!(voter_key(None, "abc"), "d:abc");
        assert_eq!(voter_key(Some(&id), "abc"), format!("u:{id}"));
    }
}
