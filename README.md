# Somnifex

Исходный код [somnifex.ru](https://somnifex.ru): русский сонник, гороскопы, натальная карта, таро и гадания, лунный календарь, значения имён, обсуждения и оценки, ИИ-толкователь снов.

## Устройство

- `app/`, `components/`, `lib/`: фронт на Next.js 16 (App Router), PWA.
- `backend/`: API на Rust (axum, sqlx, Postgres). Пользователи, комментарии, оценки, ИИ-толкования, админка.
- `data/`: содержимое сайта в Markdown и JSON: сонник, колоды, зодиак, луна, юридические документы.
- `public/decks`, `public/tarot`: сканы колод из Wikimedia Commons, только общественное достояние и CC0. Источник каждой карты указан в `SOURCES.md` в папке колоды.
- `deploy/`: Dockerfile и compose для запуска с rootless Docker.
- `scripts/`: служебные скрипты, которыми готовились данные.

## Запуск локально

```bash
npm install
npm run dev
```

API:

```bash
cd backend
DATABASE_URL=postgres://localhost/erazahan cargo run --release
```

Настройки и ключи читаются из `.env.local` (пример в `.env.example`) и из админки сайта. Ключи в репозиторий не кладутся.

## Деплой

`deploy/deploy.sh` берёт адрес сервера из `deploy/deploy.local`. Этого файла нет в репозитории. Секреты сервера лежат в `deploy/.env` (тоже не в git).
