# Production deployment (Render + Cloudflare R2)

NexCV is deployed **separately from TicketNest**: new Render services, new database, new bot, new secrets.

## 0. Before you start
* Code pushed to `https://github.com/Horth168/nexcv`
* A domain (optional but recommended), e.g. `nexcv.app` and `api.nexcv.app`
* Accounts: Render, Cloudflare (R2), Telegram (BotFather), ABA PayWay merchant (sandbox first)

## Free setup (current render.yaml)
| Piece | Free option | Limits to know |
|---|---|---|
| API | Render **free** web service (Docker) | Sleeps after ~15 min idle; the next request waits ~30–60 s. 512 MB RAM, so PDFs are made one at a time (`PDF_MAX_CONCURRENT=1`). 750 free instance-hours per workspace per month. |
| Website | Render static site | Free. |
| Database | **Neon** free PostgreSQL (neon.tech) | Does not expire (Render's free Postgres is deleted after 30 days, so it is not used). |
| Photos | `STORAGE_PROVIDER=inline` | Photos are stored inside the CV data, so no paid disk or bucket is needed. |

When NexCV gets real users, change `plan: free` to `starter` (no sleeping) in `render.yaml`; no code changes needed.
Telegram webhooks and ABA callbacks still work on the free plan: the first request wakes the server, and
Telegram retries if it is slow. Payments are also confirmed by the page itself while the user waits.

## 1. Create everything with the blueprint
1. Render dashboard → **New → Blueprint** → choose the `nexcv` repository. Render reads `render.yaml` and creates:
   * `nexcv-api` — Docker web service (FastAPI + Chromium for PDFs). Plan **Starter** or higher: it must not sleep
     (Telegram webhooks and ABA callbacks need it awake) and Chromium needs ~1 GB RAM.
   * `nexcv-web` — static website (also serves `/tg` and `/admin`).
   * `nexcv-db` — PostgreSQL.
2. Fill every value Render asks for (`sync: false`). Minimum:
   * `SITE_URL` = `https://nexcv-web.onrender.com` (or your domain)
   * `API_PUBLIC_URL` = `https://nexcv-api.onrender.com`
   * `CORS_ORIGINS` = same as `SITE_URL`
   * `INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD` (remove the password after the first login)
   * on `nexcv-web`: `VITE_API_URL` = the API URL
3. The API container runs `alembic upgrade head` on every start, so the schema is always current.

## 2. Cloudflare R2 (profile photos)
1. Cloudflare → R2 → **Create bucket** `nexcv-private` (keep it **private**; do not enable public access).
2. R2 → **Manage API tokens** → create a token with *Object Read & Write* on that bucket.
3. Put `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET=nexcv-private` into Render.

## 3. Telegram
Follow [TELEGRAM_SETUP.md](TELEGRAM_SETUP.md). After setting `TELEGRAM_BOT_TOKEN` the API registers the webhook
automatically on start (it needs `API_PUBLIC_URL` to be `https://…`).

## 4. Payments
Follow [PAYMENT_SETUP.md](PAYMENT_SETUP.md). Stay on the PayWay **sandbox** until a full test purchase works.

## 5. Custom domain
Render → each service → Settings → Custom Domains. Then update `SITE_URL`, `API_PUBLIC_URL`, `CORS_ORIGINS`,
`VITE_API_URL` (and redeploy the website so the new API URL is built in).

## 6. Checklist after the first deploy
- [ ] `https://API/api/health` returns ok
- [ ] Website loads; switch languages; create a CV as a guest; download a PDF (Khmer + Chinese)
- [ ] Register; guest CV moved into the account
- [ ] Admin → System health shows database OK, Telegram OK, ABA PayWay OK, storage `r2`
- [ ] Bot answers `/start`; Mini App opens and signs in automatically
- [ ] Sandbox ABA payment activates Premium; Stars test payment activates Premium

## Backups and recovery
* **Automatic:** use Render PostgreSQL's daily backups / point-in-time recovery (paid plans), or Neon branches.
* **Manual logical backup** (any time, also before upgrades):
  ```powershell
  cd backend
  $env:DATABASE_URL="postgresql://…"   # production URL from Render (keep it secret)
  .venv\Scripts\python scripts\backup.py backups\nexcv-2026-12-01.jsonl
  ```
  Store the file somewhere private (it contains personal data).
* **Restore:** create a new database, set `DATABASE_URL` to it, run `alembic upgrade head`, then restore
  from the provider backup (recommended) or re-insert the JSONL rows table by table.
* R2 photos: enable R2 object versioning or periodic `rclone sync` to a second private bucket.

## Updating
Push to `main` → Render redeploys both services automatically. Migrations run on API start.
