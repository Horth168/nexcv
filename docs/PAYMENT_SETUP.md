# Payments: ABA PayWay (website) and Telegram Stars (Telegram)

Both providers grant the **same lifetime Premium** (`user_entitlements`), so paying on one side unlocks the other.
A user who already has Premium cannot start a new payment, and a Stars payment that still arrives (race) is
refunded automatically — nobody is charged twice.

## ABA PayWay KHQR (website, USD $1.99 by default)

### Flow
1. User clicks **Pay with ABA KHQR** → `POST /api/payments/aba` creates a `pending` payment and calls PayWay
   `generate-qr` (HMAC-SHA512 signed). A live QR is reused instead of creating parallel orders.
2. The page shows the KHQR (and an “Open ABA Mobile” deep link on phones).
3. The user pays. PayWay calls `POST /api/payments/aba/callback`. **The callback is only a hint**: NexCV always
   asks PayWay `check-transaction-2` and requires status `APPROVED`, the exact amount and currency, and our own
   order reference. Duplicate callbacks are stored once (`payment_webhook_events`) and ignored.
4. The page also polls `GET /api/payments/{ref}`, which re-checks with PayWay — so payment confirmation works even
   if the callback can't reach the server.
5. Premium is granted in the same database transaction that marks the payment paid; the linked Telegram account
   is notified; an audit log row is written.

### Sandbox setup
1. Ask ABA for a **PayWay sandbox** merchant (merchant ID + API key) with the QR API enabled.
2. Set in the API environment:
   ```
   PAYWAY_MERCHANT_ID=ec000xxx
   PAYWAY_API_KEY=xxxxxxxx
   PAYWAY_BASE_URL=https://checkout-sandbox.payway.com.kh
   ```
3. Make sure `API_PUBLIC_URL` is public HTTPS so the callback URL (`/api/payments/aba/callback`) is reachable.
4. Buy Premium on the website with a sandbox account. Check **Admin → Payments** and **Admin → Webhook events**.
5. Only when everything works: switch to production values and `PAYWAY_BASE_URL=https://checkout.payway.com.kh`.

> The request/hash formats follow PayWay's QR API and Check Transaction documentation
> (developer.payway.com.kh). They are covered by unit tests with a fake PayWay, **but have not yet been run
> against the real sandbox** because no credentials exist yet. Do the sandbox test above before going live.

### Refunds (ABA)
Refund the money in the PayWay merchant portal, then press **Refund** in Admin → Payments to record it and remove
Premium. (ABA has no refund API in this integration.)

## Telegram Stars

* Price: `PREMIUM_PRICE_STARS` (default 250), editable in **Admin → Settings → pricing** independently of USD.
* Mini App: `POST /api/payments/stars/link` → `createInvoiceLink` (currency `XTR`, empty provider token) →
  `Telegram.WebApp.openInvoice`. Bot: `/premium` sends the invoice with `sendInvoice`.
* `pre_checkout_query` is approved only if the invoice belongs to the payer, is still pending, the amount and
  currency are exact and the user is not already Premium.
* `successful_payment`: the `telegram_payment_charge_id` is stored and is unique, so a repeated update can't
  grant twice. Wrong amount/payer → refunded automatically with `refundStarPayment`.
* Refunds: Admin → Payments → **Refund** calls `refundStarPayment` and removes Premium. Refunds made by Telegram
  (`refunded_payment` updates) are applied too.
* `/paysupport` answers payment questions (required by Telegram for Stars).

### Testing Stars
Use Telegram's **test environment** (a separate test bot and test account), or make a real low-price purchase
with your own account and refund it from the admin page.

## Prices
Stored as integers: USD **cents** and whole **Stars**. Change them in Admin → Settings → pricing
(`{"usd_cents": 199, "stars": 250}`); the change is audit-logged and applies to new orders only.
