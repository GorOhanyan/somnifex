# Erazahan — build guide for section agents

Russian astrology portal. Frontend: Next.js 16 (App Router, React 19, Tailwind 4) in the repo root. Backend: Rust (axum) in `backend/`. Read `AGENTS.md` (Next.js 16 differs from older versions: `params`/`searchParams` are Promises; check `node_modules/next/dist/docs/` when unsure).

The approved plan with every section and tool: `docs/plan.html` (open it and read your section).

## Hard rules

- The site is **Russian only**. All UI text, content and errors in Russian.
- Work **only in the files and folders your brief gives you**. Other agents are editing other parts in parallel. Never edit someone else's files, never reformat files you do not own, never run `git` commands, never `chmod`/`chown` anything.
- Do not edit `package.json`, `next.config.ts`, `backend/Cargo.toml`, `backend/src/main.rs`, `components/Shell.tsx`, `components/pages.tsx`, `app/layout.tsx`, `app/globals.css`. Everything you need is already there. If you truly need a new Rust crate, run `cargo add <crate>` once (it edits Cargo.toml safely) and say so in your report; no new npm packages.
- Free/open libraries only. The astrology engine is **XALEN** (`xalen_ephemeris::*`, already in Cargo.toml). Never Swiss Ephemeris or paid APIs.
- macOS external disk: after creating files, delete AppleDouble junk with `find <your dirs> -name '._*' -delete`.

## Design (keep it consistent)

Dark night palette from `app/globals.css`, Tailwind classes:
- surfaces `bg-bg`, `bg-card`, `bg-raised`; hairlines `border-line`, `border-line-strong`
- text `text-ink` (primary), `text-ink-2` (secondary), `text-ink-3` (muted, meta only)
- one accent `candle` (primary buttons `bg-candle text-[#1b1408]`, selection, one key figure) — used rarely
- `paper` / `paper-ink` for "printed book" moments (quotes from old books, a tarot card face)
- headings `font-display font-normal`; body sans; weights 400/500 (600 rare)
- Icons: `lucide-react`, `strokeWidth={1.5}`, size 16–18, colour of the text role. **No emoji** in the UI.
- Radius: controls 8–10 (`rounded-lg`), cards 12–16 (`rounded-xl`/`rounded-2xl`). 4px spacing grid.
- Copy: sentence case, no exclamation marks, no trailing periods on labels/buttons, no hype words.
- Motion: only `transition-colors`/`transition-[transform,opacity]`, `duration-150`, class `rise` for a page entrance. No pulsing/looping.
- Page frame: wrap pages in `<Shell lang="ru">…</Shell>` from `@/components/Shell`; use `Container` and `SectionTitle` exported from `@/components/pages` for width (max-w-6xl, px-6); reading columns `max-w-[720px]`.
- Look at `components/pages.tsx` (dream book pages), `components/DreamChat.tsx` (AI chat with streaming), `components/SearchBox.tsx` for the established patterns, and reuse them.
- Every page: `export const metadata` (or `generateMetadata`) with a Russian title and description.

## Routes (Russian transliterated slugs, trailing slash)

| Section | Route prefix | Owner |
| --- | --- | --- |
| Натальная карта | `/natalnaya-karta/` | natal |
| Луна | `/luna/` (`kalendar/`, `bez-kursa/`, `strizhki/`, `lunnyi-den-rozhdeniya/`, `lunnye-dni/[n]/`) | moon |
| Таро | `/taro/` (`karta-dnya/`, `karty/[slug]/`, `rasklady/[slug]/`) | tarot |
| Гороскопы | `/goroskop/` (`[sign]/`, `sovmestimost/`, `sovmestimost/[pair]/`) | horoscope |
| Разделы старого сайта | `/imena/`, `/vazhnye-daty/`, `/gadaniya/`, `/sections…` as the brief says | sections |
| Журнал | `/zhurnal/` (`[rubric]/`, `[rubric]/[slug]/`) | sections |
| Сообщество | components + `/admin/`, `/voiti/` | community |
| Сонник | `/sonnik/`, `/erazahan-*/` (existing) | — |

Sign slugs: oven, telec, bliznecy, rak, lev, deva, vesy, skorpion, strelec, kozerog, vodolei, ryby (`backend/src/astro/mod.rs` `SIGN_SLUGS`).

## Backend conventions

- Your module exposes `pub fn router() -> Router<AppState>`; it is already mounted in `main.rs`:
  `/api/natal` → `astro::natal`, `/api/moon` → `astro::moon`, `/api/tarot` → `tarot`, `/api/horoscope` → `horoscope`, `/api/sections` → `sections`, `/api/community` → `community`. Routes inside are relative (`.route("/chart", post(...))` → `/api/natal/chart`). You may add submodules under your own folder/file.
- Shared helpers (read, do not edit): `crate::astro` (time zones → Julian day with historical DST, `all_positions`, signs, Russian planet names, `fmt_deg`), `crate::llm::{chat, stream, urlencode}` (OpenRouter, returns `no_key` error when no key — always handle that gracefully with a Russian message), `crate::error::{ApiError, ApiResult}` (JSON errors), `AppState { store, cfg (data_dir, site_url…), http, db: Option<PgPool>, allow(key, per_hour) }`.
- Data files live in `data/<your-section>/` (JSON or Markdown). Read them at startup or lazily with `LazyLock`, path from `st.cfg.data_dir`.
- The frontend calls `/api/...` without trailing slash (Next proxies to the Rust service on 127.0.0.1:8787).
- Unit tests for calculations (`#[cfg(test)]`) — at least one known reference value per calculation.
- Check: `cd backend && cargo check` and `cargo test <your module>`; fix warnings in your files. Other agents compile at the same time: if an error is in a file you do not own, ignore it and mention it.
- Frontend check: `npx tsc --noEmit` from the repo root; only errors in your files are yours.

## Content

Texts are written in Russian by you, well and specifically, as a knowledgeable astrologer/tarologist would, with no filler, no invented statistics, no fake quotes. Store them as data (JSON/Markdown) under `data/<section>/`, not hard-coded in components. Keep Markdown simple (##/###, paragraphs, lists, **bold**, links) — `lib/markdown.ts` `mdToHtml` renders it and `prose-dream` styles it.
