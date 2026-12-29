//! Card scans uploaded from the admin panel: UPLOADS_DIR/decks/<deck>/<card>.jpg.
//! The site reads the same folder to pick the scan instead of the drawn face; the API serves the files.
use crate::{
    community::require_admin,
    error::{ApiError, ApiResult},
    AppState,
};
use axum::{
    body::{Body, Bytes},
    extract::{DefaultBodyLimit, Path, State},
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde_json::{json, Value};
use std::{env, path::PathBuf};

pub fn root() -> PathBuf {
    PathBuf::from(env::var("UPLOADS_DIR").unwrap_or_else(|_| "../uploads".into())).join("decks")
}

fn slug_ok(s: &str) -> bool {
    !s.is_empty() && s.len() <= 60 && s.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

fn deck_exists(st: &AppState, deck: &str) -> bool {
    deck == "raider-ueit" || st.cfg.data_dir.join("decks").join(format!("{deck}.json")).is_file()
}

/// Public: GET /api/deck-images/{deck}/{card}.jpg
pub fn public_router() -> Router<AppState> {
    Router::new().route("/{deck}/{file}", get(serve))
}

/// Admin: POST (raw image/jpeg body) or DELETE /api/community/admin/decks/{deck}/{card}
pub fn admin_router() -> Router<AppState> {
    Router::new()
        .route("/{deck}/{card}", post(upload).delete(remove))
        .layer(DefaultBodyLimit::max(8 * 1024 * 1024))
}

async fn serve(Path((deck, file)): Path<(String, String)>) -> Response {
    let Some(card) = file.strip_suffix(".jpg") else { return StatusCode::NOT_FOUND.into_response() };
    if !slug_ok(&deck) || !slug_ok(card) {
        return StatusCode::NOT_FOUND.into_response();
    }
    match tokio::fs::read(root().join(&deck).join(format!("{card}.jpg"))).await {
        Ok(bytes) => (
            [(header::CONTENT_TYPE, "image/jpeg"), (header::CACHE_CONTROL, "public, max-age=31536000, immutable")],
            Body::from(bytes),
        )
            .into_response(),
        Err(_) => StatusCode::NOT_FOUND.into_response(),
    }
}

async fn upload(State(st): State<AppState>, headers: HeaderMap, Path((deck, card)): Path<(String, String)>, body: Bytes) -> ApiResult<Json<Value>> {
    require_admin(&st, &headers).await?;
    if !slug_ok(&deck) || !slug_ok(&card) || !deck_exists(&st, &deck) {
        return Err(ApiError::not_found("Нет такой колоды или карты"));
    }
    if body.len() < 100 || !body.starts_with(&[0xFF, 0xD8, 0xFF]) {
        return Err(ApiError::bad("bad_image", "Нужен файл JPEG"));
    }
    let dir = root().join(&deck);
    tokio::fs::create_dir_all(&dir).await.map_err(ApiError::internal)?;
    let tmp = dir.join(format!(".{card}.tmp"));
    tokio::fs::write(&tmp, &body).await.map_err(ApiError::internal)?;
    tokio::fs::rename(&tmp, dir.join(format!("{card}.jpg"))).await.map_err(ApiError::internal)?;
    Ok(Json(json!({ "ok": true, "url": format!("/api/deck-images/{deck}/{card}.jpg") })))
}

async fn remove(State(st): State<AppState>, headers: HeaderMap, Path((deck, card)): Path<(String, String)>) -> ApiResult<Json<Value>> {
    require_admin(&st, &headers).await?;
    if !slug_ok(&deck) || !slug_ok(&card) {
        return Err(ApiError::not_found("Нет такой колоды или карты"));
    }
    let _ = tokio::fs::remove_file(root().join(&deck).join(format!("{card}.jpg"))).await;
    Ok(Json(json!({ "ok": true })))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slugs() {
        assert!(slug_ok("koroleva-kubkov"));
        assert!(!slug_ok("../etc"));
        assert!(!slug_ok("a/b"));
        assert!(!slug_ok(""));
    }
}
