# NexCV — *Your Career. Your Next Move.*

**Build a CV That Opens New Opportunities.** NexCV is a multilingual (Khmer · English · 中文) CV and cover-letter
builder made for Cambodia, with three connected products that share **one backend, one database and one account**:

| Product | Where | What it is |
|---|---|---|
| Website | `https://your-site/` | Full CV builder, gallery, quality checker, cover letters, pricing (ABA KHQR), account, admin |
| Telegram Mini App | `https://your-site/tg` opened from the bot | The same app, mobile-first, auto sign-in with Telegram, Telegram Stars payments |
| Telegram Bot | `@YourNexCVBot` | `/start /app /myaccount /mycv /premium /language /help /support /terms /privacy /paysupport` |

## Architecture

```
            ┌──────────── web/ (React 18 + Vite + TypeScript + Tailwind) ────────────┐
 Browser ──▶│  /            website           /tg/*   Telegram Mini App (same pages) │
            │  /admin       admin dashboard   /s/:t   private share viewer           │
            └──────────────────────────────┬─────────────────────────────────────────┘
                                           │ HTTPS JSON (Bearer JWT)
Telegram ── webhook (secret header) ──▶ ┌──┴───────────── backend/ (FastAPI) ─────────────┐
ABA PayWay ── callback (hint only) ──▶  │ auth · cvs/letters · templates · quality · share │
                                        │ pdf (Chromium) · payments · entitlements · bot   │
                                        │ admin · analytics · notifications · storage      │
                                        └──┬───────────────┬──────────────────┬─────────────┘
                                   PostgreSQL (SQLAlchemy  Cloudflare R2       ABA PayWay API /
                                   + Alembic)              (private photos)    Telegram Bot API
```

Key design decisions
* **Content ≠ design.** A CV is JSON content (`cv_documents.data`); templates are design config (`cv_templates.layout`).
  Switching templates never touches content.
* **One renderer.** The backend renders the HTML for the live preview, share viewer and PDF, so the preview is what
  you download. PDFs are printed by headless Chromium → real selectable text, embedded fonts, correct Khmer shaping.
* **Premium is decided only on the server** (`services/entitlements.py`). ABA and Stars both grant the same
  lifetime entitlement; frontend flags are never trusted.
* **Sync with optimistic locking.** Every save sends the version it was based on; a stale save gets `409` and the
  user chooses which version to keep. Edits are kept in IndexedDB first, so nothing is lost offline.
* **Guests first.** No sign-up needed to edit or download. Drafts live in IndexedDB and are migrated into the
  account exactly once (`client_id` is unique per user) when the guest registers.

## Folder structure

```
NexCV/
├── backend/
│   ├── app/
│   │   ├── main.py            app, security headers, CORS, error handling
│   │   ├── config.py          all settings from environment variables
│   │   ├── models.py          database schema (see docs/DATABASE.md)
│   │   ├── cvschema.py        validated CV / letter content model
│   │   ├── i18n.py            bot / email / PDF translations (km, en, zh)
│   │   ├── security.py        bcrypt, JWT, rotating refresh tokens, roles
│   │   ├── routers/           auth, account, documents, public, share, payments, telegram, admin
│   │   ├── services/          render, pdf, catalog, quality, examples, payway, payments,
│   │   │                      entitlements, accounts, telegram, storage, email, analytics, audit, ai (stub)
│   │   ├── templates/         cv.html.j2, letter.html.j2, _style.css.j2 (22 template designs)
│   │   └── assets/fonts/      Inter, Noto Sans Khmer, Noto Sans SC, Noto Serif (OFL)
│   ├── migrations/            Alembic
│   ├── scripts/               create_admin, bot_polling (dev), backup, generate_assets
│   ├── tests/                 pytest (62 tests)
│   ├── Dockerfile · requirements.txt · .env.example
├── web/
│   ├── src/
│   │   ├── i18n/              en.ts, km.ts, zh.ts (same keys, checked by TypeScript + tests)
│   │   ├── lib/               api, app (auth), drafts (IndexedDB), sync (autosave), useDocument, telegram, cv
│   │   ├── components/        Layout, Logo, Preview, Templates, EditorSections, QualityReport, SharePanel …
│   │   ├── pages/             Home, Editor, LetterEditor, Docs, Pricing/Upgrade, Auth, Misc, Info
│   │   └── admin/             AdminApp
│   └── public/                favicons, PWA icons, og-image, brand/, templates/ (real preview renders)
├── brand/                     logo SVGs (light/dark, icon, wordmark) + png/ (Telegram avatar, Mini App icon …)
├── docs/                      SETUP, DEPLOYMENT, TELEGRAM_SETUP, PAYMENT_SETUP, DATABASE, ADMIN_SETUP, TICKETNEST_AUDIT
└── render.yaml                Render blueprint (API + website + PostgreSQL)
```

## Reused from TicketNest
See [docs/TICKETNEST_AUDIT.md](docs/TICKETNEST_AUDIT.md). In short: FastAPI/SQLAlchemy/Alembic structure, the
Postgres URL handling, bcrypt + JWT + rotating refresh tokens, Telegram initData / Login Widget verification,
webhook secret + after-commit outbox, magic-byte upload checks with Pillow re-encoding, slowapi rate limiting,
the three-language approach and the Render deployment pattern. TicketNest itself was only read, never changed.

## Quick start on Windows
Full beginner guide: **[docs/SETUP.md](docs/SETUP.md)**.

```powershell
cd backend; py -3.13 -m venv .venv; .venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m playwright install chromium
copy .env.example .env   # then put a long random SECRET_KEY in .env
.venv\Scripts\alembic upgrade head
.venv\Scripts\python -m uvicorn app.main:app --port 8000
```
```powershell
cd web; npm install; copy .env.example .env; npm run dev   # open http://localhost:5173
```

## Tests
```powershell
cd backend; .venv\Scripts\python -m pytest        # 62 tests: auth, CV, sync, quality, sharing, payments, PDF, Telegram
cd web; npx vitest run                            # guest drafts + translation completeness
```

## What still needs YOUR credentials
Nothing below has been tested against the real services yet, because no credentials exist yet:
Telegram bot token, ABA PayWay sandbox merchant ID + API key, Brevo/SMTP, Google client ID, Cloudflare R2,
a production PostgreSQL database. Each is optional for local development and explained in `docs/`.
