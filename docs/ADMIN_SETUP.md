# Admin dashboard

Open `https://YOUR-SITE/admin` while signed in with an admin account. Roles:
* **admin** — everything (grant/revoke Premium, refunds, templates, pricing, settings, disable users)
* **support** — read-only view of the same pages

## Create the first admin
**Local / any machine with access to the database:**
```powershell
cd backend
.venv\Scripts\python scripts\create_admin.py you@yourdomain.com
```
It asks for a password (min 12 characters). If the email already has an account, it is promoted to admin.

**On Render (no shell needed):** set `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD`, deploy, log in, change
the password in Account → Security, then delete `INITIAL_ADMIN_PASSWORD` from Render.

Make another user support/admin: `POST /api/admin/users/{id}/role` (or promote with the script above).

## What you can do
| Tab | Actions |
|---|---|
| Overview | users, new users, premium/free, CVs, letters, revenue (ABA / Stars), conversion, guest→account, popular templates, languages, events |
| Users | search (email, name, Telegram username, ID); view payments & entitlement; grant/revoke Premium **with a required reason**; disable/enable |
| Payments | filter by status; re-check an ABA payment with PayWay; refund (Stars via Telegram API; ABA recorded after you refund in the PayWay portal) |
| Templates | set free/premium, active/inactive, upload a custom preview image |
| Settings | pricing (USD cents + Stars), limits, support contacts, FAQ, translation overrides, job-example overrides (JSON) |
| Webhook events / Audit log | every payment callback and every admin/security action |
| System health | database, Telegram, PayWay, storage, fonts, email provider |

Admins never see CV contents in the dashboard — only counts and metadata.

### Translation overrides example
```json
{"en": {"home.headline": "Your next job starts here."}, "km": {}, "zh": {}}
```
### FAQ example
```json
{"items": [{"q": {"en": "Question?", "km": "សំណួរ?", "zh": "问题？"}, "a": {"en": "Answer.", "km": "ចម្លើយ។", "zh": "回答。"}}]}
```
