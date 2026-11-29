# Local setup on Windows (step by step)

You need: **Python 3.12 or 3.13**, **Node.js 20+**, **Git**. Check in PowerShell:

```powershell
py -3.13 --version
node --version
git --version
```

## 1. Backend (API)

```powershell
cd "C:\Users\<you>\Desktop\My App Project\NexCV\backend"
py -3.13 -m venv .venv                                  # a private Python just for NexCV
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m playwright install chromium     # the browser that prints PDFs (~150 MB, once)
copy .env.example .env
```

Open `backend\.env` in Notepad and set `SECRET_KEY` to a long random value. You can generate one with:

```powershell
.venv\Scripts\python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Leave `DATABASE_URL` empty for local development: a SQLite file is created in `backend\data\`.

Create the tables and start the API:

```powershell
.venv\Scripts\alembic upgrade head
.venv\Scripts\python -m uvicorn app.main:app --port 8000 --reload
```

Check http://localhost:8000/api/health — it should show `{"ok": true, "brand": "NexCV"}`.
Interactive API docs (development only): http://localhost:8000/api/docs

## 2. Website + Mini App

In a second PowerShell window:

```powershell
cd "C:\Users\<you>\Desktop\My App Project\NexCV\web"
npm install
copy .env.example .env        # VITE_API_URL=http://localhost:8000
npm run dev
```

Open http://localhost:5173. The Mini App layout is at http://localhost:5173/tg (Telegram sign-in only works
inside Telegram — see TELEGRAM_SETUP.md).

## 3. Admin account
See [ADMIN_SETUP.md](ADMIN_SETUP.md):

```powershell
cd backend
.venv\Scripts\python scripts\create_admin.py you@example.com
```

## 4. Payments without a bank (development only)
With `ENVIRONMENT=development` and no PayWay keys, the Upgrade page shows a **“Simulate payment (development
only)”** button so you can test Premium. It is disabled automatically in production and whenever PayWay keys
are configured.

## 5. Run the tests

```powershell
cd backend; .venv\Scripts\python -m pytest
cd ..\web; npx vitest run; npx tsc -b
```

## Regenerating brand images and template previews
After changing a template design (`backend/app/templates/`) or the logo (`brand/*.svg`):

```powershell
cd backend
.venv\Scripts\python scripts\generate_assets.py
```

## Common problems
| Problem | Fix |
|---|---|
| `SECRET_KEY` error on start | Set a 32+ character `SECRET_KEY` in `backend\.env` |
| PDF download fails with “server_error” | Run `.venv\Scripts\python -m playwright install chromium` |
| Website shows “Network error” | Is the API running on port 8000? Is `VITE_API_URL` correct? |
| CORS error in the browser console | Add your site address to `CORS_ORIGINS` in `backend\.env` |
