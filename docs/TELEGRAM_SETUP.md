# Telegram Bot + Mini App setup

## 1. Create the bot (BotFather)
1. In Telegram open **@BotFather** → `/newbot`.
2. Name: `NexCV` · Username: e.g. `NexCVBot` (must end with “bot”).
3. Copy the **token** → `TELEGRAM_BOT_TOKEN`. Never share it or commit it.
4. `TELEGRAM_BOT_USERNAME=NexCVBot`.
5. Branding: `/setuserpic` → upload `brand/png/telegram-bot-avatar-640.png`.
   `/setdescription` and `/setabouttext` → e.g. “Build a professional CV in Khmer, English or Chinese.”

## 2. Create the Mini App
1. BotFather → `/newapp` → choose your bot.
2. Title `NexCV`, description, photo `brand/png/telegram-miniapp-cover-640x360.png`, icon
   `brand/png/telegram-miniapp-icon-512.png`.
3. **Web App URL:** `https://YOUR-SITE/tg`
4. Short name: `app` → the link is `https://t.me/NexCVBot/app` → set `TELEGRAM_MINI_APP_URL` to it.
5. (Optional) BotFather → `/setdomain` → your website domain, so the **Telegram Login Widget** works on the website.

## 3. Webhook (production)
Set `TELEGRAM_WEBHOOK_SECRET` to a random string (Render generates one). On start the API calls `setWebhook` with
`https://API/api/telegram/webhook` and that secret; Telegram then sends it in the
`X-Telegram-Bot-Api-Secret-Token` header and the API rejects any request without it. The API also registers the
command list in English, Khmer and Chinese, and the menu button that opens the Mini App.

## 4. Local development (polling)
Webhooks need a public HTTPS URL. Locally, use polling **with a separate test bot** (never your production bot,
because polling removes the webhook):

```powershell
cd backend
.venv\Scripts\python scripts\bot_polling.py
```

The Mini App itself must be served over HTTPS to open inside Telegram. For local testing use a tunnel
(e.g. `cloudflared tunnel --url http://localhost:5173`) and set that URL as the test bot's Mini App URL.

## 5. How sign-in is secured
* The Mini App sends the **raw `initData`** to `/api/auth/telegram/miniapp`. The backend checks the HMAC-SHA256
  signature (key = HMAC("WebAppData", bot token)) and that `auth_date` is recent. `initDataUnsafe` and any user ID
  typed by the frontend are never trusted.
* First Mini App open creates the account automatically. Users who already have a website account link Telegram
  from **Account → Telegram**; a Telegram-only account created earlier is merged (documents, payments, premium kept).

## 6. Telegram Stars (digital goods inside Telegram)
Inside Telegram, Premium is sold only with **Telegram Stars (currency `XTR`)** — no external checkout. See
[PAYMENT_SETUP.md](PAYMENT_SETUP.md#telegram-stars). `/paysupport` is implemented as Telegram requires.

## 7. Notifications
The bot only messages users who opened it. It sends: account created, payment successful / Premium activated,
security events (password changed/reset), refunds. **It never sends CV content.** Optional reminders are
off by default (Account → “Send me occasional tips”).

## 8. "Continue with Telegram" on the website
The website's Telegram button uses Telegram's login popup. It only works after BotFather knows your site:
BotFather → `/setdomain` → choose the bot → enter `nexcv-web.onrender.com` (or your own domain).
Until `TELEGRAM_BOT_TOKEN` is set, the button shows "Coming soon".

## 9. "Continue with Google"
Google Cloud Console → APIs & Services → Credentials → **Create OAuth client ID** → *Web application*.
Add your site under **Authorized JavaScript origins** (e.g. `https://nexcv-web.onrender.com`), then put the client ID
in Render → nexcv-api → Environment → `GOOGLE_CLIENT_ID`. The client ID is public; there is no secret to store.
The backend checks with Google that every sign-in token was issued to this client ID.
