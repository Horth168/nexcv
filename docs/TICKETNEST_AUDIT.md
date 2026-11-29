# Phase 1 — TicketNest audit and NexCV reuse plan

TicketNest (https://github.com/Horth168/ticketnest) was cloned **read-only** into a temp folder outside this
project. Nothing was modified, pushed or deployed, and no TicketNest secrets were read (the repo only contains
`.env.example` files).

## What TicketNest uses

| Area | TicketNest | Reused in NexCV? |
|---|---|---|
| Frontend | React 18 + Vite 5 + Tailwind 3 (JavaScript), react-router, lucide icons | **Yes**, upgraded to TypeScript |
| Mini App | Same SPA served at `/tg`, `window.Telegram.WebApp` helpers | **Yes** (same pattern: one SPA, `/tg` routes) |
| Admin | Same SPA at `/admin` | **Yes** (same pattern) |
| Backend | FastAPI + SQLAlchemy 2 + Alembic + pydantic-settings | **Yes** |
| DB | PostgreSQL (Neon) in production, SQLite for dev/tests; `postgres://` URL normalisation, PgBouncer-safe | **Yes** (`database.py` pattern) |
| Auth | bcrypt (sha256 pre-hash), JWT access + rotating refresh tokens with re-use detection, `token_version` for "log out everywhere" | **Yes** (`security.py` pattern) |
| Social login | Google ID-token verify, Telegram Login Widget + Mini App `initData` HMAC verification with `auth_date` age check | **Yes** (`social.py` verification logic) |
| Telegram bot | Raw Bot API over httpx, webhook with secret path + `X-Telegram-Bot-Api-Secret-Token`, after-commit outbox | **Yes** (webhook + outbox pattern) |
| Payments | Static merchant KHQR + a Telegram *user-account listener* reading @PayWayByABA_bot messages, optional Bakong md5 check | **Partly.** NexCV uses the **official ABA PayWay QR API** (`generate-qr` + signed `check-transaction-2` verification) which is stronger. The KHQR TLV/CRC code was reviewed but is not needed because PayWay returns the QR. |
| Storage | `local` / Cloudflare R2 (boto3), magic-byte sniffing, Pillow re-encode to strip EXIF | **Yes** (`storage.py` pattern) |
| Rate limiting / body limit | slowapi keyed by IP, streaming body-size middleware | **Yes** |
| i18n | English source strings, `km.js` / `zh.js` dictionaries, fallback to English, Telegram language suggestion | **Yes**, but NexCV uses **keyed** dictionaries in all three languages (`en.ts`, `km.ts`, `zh.ts`) |
| PDF | ReportLab invoices | **No.** ReportLab cannot shape Khmer correctly. NexCV uses headless Chromium (Playwright) which shapes Khmer/Chinese with HarfBuzz and embeds subset fonts. |
| Deploy | Render blueprint (API web service + static site), keep-awake worker | **Yes** (new, separate `render.yaml`) |
| Tests | pytest with SQLite temp DB, Telegram `call` monkeypatched | **Yes** (same approach) |

## Not reused (ticket-marketplace specific)
Listings, seat maps, orders, wallets/payouts, buyer protection, PayWay Telegram listener, demo concerts, chatbot.

## Separation guarantees
* New folder, new git repository (`github.com/Horth168/nexcv`), new database, new bot token, new secrets.
* No code imports TicketNest; reused patterns were rewritten for NexCV and are covered by NexCV's own tests.
