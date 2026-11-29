# Database

PostgreSQL in production (SQLite for local development and tests). SQLAlchemy 2 models in
`backend/app/models.py`; schema changes only through **Alembic** migrations in `backend/migrations/versions`.

## Tables

| Table | Purpose | Notable constraints |
|---|---|---|
| `users` | account, language, role (`user`/`support`/`admin`), `token_version` for "log out everywhere" | unique email, unique `public_id` |
| `user_auth_providers` | email / google / telegram identities | unique (`provider`,`provider_uid`) and (`user_id`,`provider`) → no duplicate accounts |
| `telegram_accounts` | Telegram user ↔ NexCV user, bot language, can-message flag | unique `telegram_id`, unique `user_id` |
| `refresh_tokens` | rotating refresh tokens (re-use → all sessions revoked) | unique `jti` |
| `email_tokens` | email verification / password reset (SHA-256 only) | unique `token_hash` |
| `cv_templates` | design config only: style, categories, premium flag, languages, layout JSON, version, active | PK = slug |
| `cv_documents` | CV content JSON, template, language, **version** (optimistic locking) | UUID id, unique (`user_id`,`client_id`) → guest import once |
| `cv_versions` | snapshots for history / restore (max 30 per CV) | FK cascade |
| `cover_letters` | letter content, template (shares CV designs), version | unique (`user_id`,`client_id`) |
| `cv_share_links` | SHA-256 of a random token, optional bcrypt password, expiry, revoked_at | unique `token_hash` |
| `payments` | ABA + Stars orders, integer `amount_minor`, status | unique `order_ref`, unique `provider_txn_id`, unique `provider_charge_id` |
| `user_entitlements` | lifetime Premium, source (aba/stars/admin), revoked_at + reason | unique (`user_id`,`kind`) |
| `payment_webhook_events` | ABA callbacks, Stars charges, Telegram update IDs (idempotency) | unique (`provider`,`event_key`) |
| `notifications` | Telegram/email delivery log (no content) | |
| `audit_logs` | who did what (payments, entitlements, admin actions, security events) | indexed by action/time |
| `system_settings` | admin-editable JSON: pricing, limits, support, FAQ, translation overrides, examples | PK = key |
| `analytics_events` | event name + whitelisted non-personal props | index (name, created_at) |

`admin_users` / `admin_roles` from the brief are implemented as the `users.role` column (`support` = read-only
admin, `admin` = full) — one account system, no separate admin logins.

## Money
Never floats. `payments.amount_minor` is USD cents or whole Stars; PayWay amounts are converted with `Decimal`.
Payment + entitlement changes happen in one transaction with row locks (`SELECT … FOR UPDATE` on PostgreSQL).

## Migrations
```powershell
cd backend
.venv\Scripts\alembic upgrade head                                  # apply
.venv\Scripts\alembic revision --autogenerate -m "describe change"  # after editing models.py
```
Always review a generated migration before committing it.
