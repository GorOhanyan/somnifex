//! Somnifex API: the whole backend of the site. Next.js renders pages and proxies /api/* here.
//!
//! Each feature lives in its own module with `pub fn router() -> Router<AppState>`, mounted below.
mod astro;
mod community;
mod deckimg;
mod data;
mod dream;
mod error;
mod horoscope;
mod llm;
mod names;
mod sections;
mod tarot;

use axum::{extract::State, routing::{get, post}, Json, Router};
use serde_json::{json, Value};
use std::{collections::HashMap, env, path::PathBuf, sync::{Arc, Mutex}, time::Instant};
use tower_http::trace::TraceLayer;

pub struct Config {
    pub openrouter_key: Option<String>,
    pub openrouter_base: String,
    pub model: String,
    pub rate_per_hour: usize,
    /// Repository data directory (dream book, tarot, library texts…).
    pub data_dir: PathBuf,
    /// Public site URL, used in emails and links.
    pub site_url: String,
}

#[derive(Clone)]
pub struct AppState {
    pub store: Arc<data::Store>,
    pub cfg: Arc<Config>,
    pub http: reqwest::Client,
    /// Simple per-IP rate limiting for AI endpoints: key -> request instants.
    pub hits: Arc<Mutex<HashMap<String, Vec<Instant>>>>,
    /// Postgres; None when DATABASE_URL is not set (community features then answer 503).
    pub db: Option<sqlx::PgPool>,
    search: Arc<Value>,
}

impl AppState {
    /// Returns false when `key` made more than `per_hour` calls in the last hour.
    pub fn allow(&self, key: &str, per_hour: usize) -> bool {
        let mut hits = self.hits.lock().unwrap();
        let now = Instant::now();
        let list = hits.entry(key.to_string()).or_default();
        list.retain(|t| now.duration_since(*t).as_secs() < 3600);
        list.push(now);
        list.len() <= per_hour
    }
}

async fn health(State(st): State<AppState>) -> Json<Value> {
    Json(json!({ "ok": true, "entries": st.store.docs.len(), "translated": st.store.translated(), "db": st.db.is_some(), "ai": llm::available(&st) }))
}

/// Search index for the client: [slug, original title, russian title].
async fn search(State(st): State<AppState>) -> Json<Value> {
    Json((*st.search).clone())
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let _ = dotenvy::from_filename("../.env.local");
    let _ = dotenvy::dotenv();
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()))
        .init();

    let data_dir = PathBuf::from(env::var("DATA_DIR").unwrap_or_else(|_| "../data".into()));
    let store = data::Store::load(&data_dir);
    tracing::info!(entries = store.docs.len(), translated = store.translated(), dir = %data_dir.display(), "dream book loaded");
    let search_index = json!(store
        .docs
        .iter()
        .map(|d| json!([d.slug, d.hy_title, d.ru_title.clone().unwrap_or_default()]))
        .collect::<Vec<_>>());

    let db = match env::var("DATABASE_URL").ok().filter(|v| !v.is_empty()) {
        Some(url) => {
            let pool = sqlx::postgres::PgPoolOptions::new().max_connections(10).connect(&url).await?;
            sqlx::migrate!("./migrations").run(&pool).await?;
            community::settings::load(&pool).await?;
            tracing::info!("database connected, migrations applied");
            Some(pool)
        }
        None => {
            tracing::warn!("DATABASE_URL not set: community features disabled");
            None
        }
    };

    let cfg = Config {
        openrouter_key: env::var("OPENROUTER_API_KEY").ok().filter(|k| !k.is_empty()),
        openrouter_base: env::var("OPENROUTER_BASE_URL").unwrap_or_else(|_| "https://openrouter.ai/api/v1".into()),
        model: env::var("OPENROUTER_MODEL").unwrap_or_else(|_| "qwen/qwen4-35b-a3b".into()),
        rate_per_hour: env::var("DREAM_RATE_PER_HOUR").ok().and_then(|v| v.parse().ok()).unwrap_or(20),
        data_dir,
        site_url: env::var("SITE_URL").unwrap_or_else(|_| "http://localhost:3000".into()),
    };
    let state = AppState {
        store: Arc::new(store),
        cfg: Arc::new(cfg),
        http: reqwest::Client::new(),
        hits: Arc::default(),
        db,
        search: Arc::new(search_index),
    };

    let app = Router::new()
        .route("/api/health", get(health))
        .route("/api/search", get(search))
        .route("/api/dream", post(dream::dream))
        .nest("/api/natal", astro::natal::router())
        .nest("/api/moon", astro::moon::router())
        .nest("/api/tarot", tarot::router())
        .nest("/api/horoscope", horoscope::router())
        .nest("/api/sections", sections::router())
        .nest("/api/community", community::router())
        .nest("/api/names", names::router())
        .nest("/api/deck-images", deckimg::public_router())
        .nest("/api/community/admin/decks", deckimg::admin_router())
        .with_state(state)
        .layer(TraceLayer::new_for_http());

    let addr = env::var("API_ADDR").unwrap_or_else(|_| "127.0.0.1:8787".into());
    let listener = tokio::net::TcpListener::bind(&addr).await?;
    tracing::info!(%addr, "listening");
    axum::serve(listener, app).await?;
    Ok(())
}
