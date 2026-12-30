<div align="center">

<img src="app/icon.png" width="88" alt="Somnifex">

# Somnifex

**Dream dictionary, horoscopes, natal chart, tarot, runes and a lunar calendar in one website**

[somnifex.ru](https://somnifex.ru) · [Русский](README.md) · **English** · [Հայերեն](README.hy.md)

![Next.js 16](https://img.shields.io/badge/Next.js-16-111?logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![Rust](https://img.shields.io/badge/API-Rust%20·%20axum-b7410e?logo=rust)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-336791?logo=postgresql&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-ready-5a0fc8)

<img src="docs/screenshots/home.jpg" alt="Somnifex home page" width="100%">

</div>

## About

Somnifex is a Russian-language website about dreams and astrology. At its core is the complete *Erazahan* dream dictionary: 4,049 interpretations translated from the Armenian original. Around it are horoscopes, a natal chart computed on the server from real ephemerides, 37 tarot decks, oracles and rune systems illustrated with scans of historical decks, a lunar calendar, the meanings of 1,473 names and an AI dream interpreter.

The site behaves like an app: it installs on a phone as a PWA, and on mobile it has a bottom tab bar and its own pickers, calendars and time selectors instead of the system ones.

> The interface and content are in Russian. The site is planned to become multilingual.

## Sections

| Section | What is inside |
|---|---|
| **Dream dictionary** | 4,049 interpretations A to Z, search, related dreams, an AI interpreter for your own dream |
| **Horoscopes** | Daily, weekly and monthly horoscopes for all 12 signs, sign compatibility in love, marriage and friendship |
| **Natal chart** | Planet positions, ascendant, houses (Placidus, Koch, Equal, Whole Sign), aspects and interpretations. The birthplace is looked up in a world city database with time zones |
| **Tarot** | 21 decks: Rider–Waite, Marseille, Visconti–Sforza, Thoth, Manara and more. Card of the day, Three Cards, Celtic Cross, Relationship and Yes/No spreads with AI readings |
| **Runes** | Elder Futhark, Slavic, Turkic, Gothic and Wiccan runes. Rune of the day and spreads |
| **Oracles** | Lenormand, Gypsy and playing cards, Osho Zen and others |
| **Moon** | Lunar calendar: phases, lunar day, Moon sign, favourable activities |
| **Names** | 1,473 names: origin, meaning, character. The catalogue searches on button press, and an unknown name is analysed by AI |
| **Fortune telling** | By numbers, by letters, an alphabet of interpretations |
| **Journal** | Articles on astrology basics, numerology, dreams and traditions |
| **Community** | Comments and ratings under every tool, profiles, moderation |

## Screenshots

<table>
<tr>
<td width="50%"><img src="docs/screenshots/sonnik.jpg" alt="Dream dictionary"><br><sub>Dream dictionary</sub></td>
<td width="50%"><img src="docs/screenshots/agent.jpg" alt="AI dream interpreter"><br><sub>AI dream interpreter</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/natal.jpg" alt="Natal chart"><br><sub>Natal chart</sub></td>
<td><img src="docs/screenshots/horoscope.jpg" alt="Sign horoscope"><br><sub>Sign horoscope</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/deck.jpg" alt="Tarot deck"><br><sub>Jean Dodal's Marseille tarot, c. 1701</sub></td>
<td><img src="docs/screenshots/spread.jpg" alt="Tarot spread"><br><sub>Three Cards spread</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/runes.jpg" alt="Runes"><br><sub>Rune systems</sub></td>
<td><img src="docs/screenshots/compat.jpg" alt="Sign compatibility"><br><sub>Sign compatibility</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/moon.jpg" alt="Lunar calendar"><br><sub>Lunar calendar</sub></td>
<td><img src="docs/screenshots/names.jpg" alt="Name meanings"><br><sub>Name meanings</sub></td>
</tr>
</table>

### On a phone

<p>
<img src="docs/screenshots/m-home.jpg" width="24%" alt="Home on a phone">
<img src="docs/screenshots/m-dream.jpg" width="24%" alt="Dream on a phone">
<img src="docs/screenshots/m-deck.jpg" width="24%" alt="Deck on a phone">
<img src="docs/screenshots/m-moon.jpg" width="24%" alt="Moon on a phone">
</p>

## Architecture

```
Browser / PWA
   │
   ▼
Next.js 16 (App Router, React 19)      app/, components/, lib/
   │  static pages from data/ + API calls
   ▼
Rust API (axum, sqlx)                  backend/
   ├─ astrology: xalen-ephemeris, natal chart, Moon, horoscopes
   ├─ tarot and runes: decks, spreads, card of the day
   ├─ AI: dream, spread and name readings through an OpenAI-compatible API
   └─ community: sign-in, comments, ratings, moderation, admin panel
   │
   ▼
PostgreSQL                             users, comments, ratings, settings
```

- **Content lives in files.** The dream dictionary, decks, zodiac, Moon, journal and legal documents are Markdown and JSON in `data/`. Pages are built from them, no database is needed for content.
- **Astrology is computed on the server.** Planet positions, houses and Moon phases come from the `xalen-ephemeris` library, with no third-party services.
- **AI works with any OpenAI-compatible API.** The main and fallback providers are set in the admin panel. Every AI answer on the site is labelled.
- **Admin panel** (`/admin/`): user statistics, comment moderation, names, VK ID and email/password sign-in keys, AI settings, owner details, ads.
- **Russian law compliance.** Privacy policy, a separate consent to data processing (152-FZ), terms, cookie policy, a cookie banner with a choice, account deletion, sign-in only through Russian services and email (149-FZ), 16+ rating. Documents are in `data/legal/`.

## Project layout

```
app/            Next.js pages
components/     UI: shell, dream dictionary, tarot, astrology, community, admin
lib/            data readers, API client, cookies, legal documents
data/           site content (Markdown, JSON)
public/decks/   deck scans, the source of every card in SOURCES.md
public/tarot/   Rider–Waite, 1909 edition
backend/        Rust API: src/, migrations/, tests/
deploy/         Dockerfiles and compose
scripts/        data preparation scripts
docs/           guides to data, design and decks
```

## Getting started

You need Node.js 22+, Rust 1.85+ and PostgreSQL 16 or newer.

```bash
git clone https://github.com/GorOhanyan/somnifex.git
cd somnifex
npm install
cp .env.example .env.local     # AI and sign-in keys, may stay empty
npm run dev                    # http://localhost:3000
```

The API in a second terminal:

```bash
createdb erazahan
cd backend
DATABASE_URL=postgres://localhost/erazahan cargo run --release   # http://127.0.0.1:8787
```

Database migrations run when the API starts. Without AI keys everything works except the AI readings.

### Docker

```bash
cd deploy
echo "DB_PASSWORD=$(openssl rand -hex 16)" > .env
docker compose up -d --build
```

## Decks and image rights

Every deck scan in `public/` comes from Wikimedia Commons and is public domain or CC0: Jean Dodal's Marseille tarot (c. 1701), Visconti–Sforza (15th century), a Piedmontese tarot from the Bibliothèque nationale de France (19th century), Lenormand (BnF, 19th century), Oswald Wirth's major arcana (1889), Russian Atlas playing cards (CC0) and Rider–Waite (1909). The link to the source file and licence of every card is in `SOURCES.md` inside each deck folder. Deck texts are written from scratch and do not copy guidebooks.

## Documentation (in Russian)

- [docs/BUILD-GUIDE.md](docs/BUILD-GUIDE.md) — data and build
- [docs/DECKS.md](docs/DECKS.md) — deck, rune and oracle format
- [docs/DESIGN.md](docs/DESIGN.md) — design system
