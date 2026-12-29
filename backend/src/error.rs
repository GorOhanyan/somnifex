//! JSON error responses: `{"error": "<code>", "message": "<Russian text for the user>"}`.
use axum::{http::StatusCode, response::{IntoResponse, Response}, Json};
use serde_json::json;

pub struct ApiError(pub StatusCode, pub &'static str, pub String);

impl ApiError {
    pub fn bad(code: &'static str, msg: impl Into<String>) -> Self { Self(StatusCode::BAD_REQUEST, code, msg.into()) }
    pub fn not_found(msg: impl Into<String>) -> Self { Self(StatusCode::NOT_FOUND, "not_found", msg.into()) }
    pub fn unauthorized() -> Self { Self(StatusCode::UNAUTHORIZED, "unauthorized", "Нужно войти".into()) }
    pub fn forbidden() -> Self { Self(StatusCode::FORBIDDEN, "forbidden", "Недостаточно прав".into()) }
    pub fn unavailable(code: &'static str, msg: impl Into<String>) -> Self { Self(StatusCode::SERVICE_UNAVAILABLE, code, msg.into()) }
    pub fn internal(e: impl std::fmt::Display) -> Self {
        tracing::error!(error = %e, "internal error");
        Self(StatusCode::INTERNAL_SERVER_ERROR, "internal", "Внутренняя ошибка, попробуйте позже".into())
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        (self.0, Json(json!({ "error": self.1, "message": self.2 }))).into_response()
    }
}

impl From<anyhow::Error> for ApiError {
    fn from(e: anyhow::Error) -> Self { Self::internal(e) }
}
impl From<sqlx::Error> for ApiError {
    fn from(e: sqlx::Error) -> Self { Self::internal(e) }
}

pub type ApiResult<T> = Result<T, ApiError>;
