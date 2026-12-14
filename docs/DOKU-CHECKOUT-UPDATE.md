# DOKU Checkout & activation — SimpleCuan

## Changes
- Public pricing title and copy refreshed. Logout and forced session termination now use an animated SimpleCuan logo instead of the spinner/progress bar; reasons for forced logout remain visible.
- New purchases use `/checkout?plan=quarter|year|lifetime`. Before payment, collect full name, WhatsApp number and email. Phone numbers are normalized to international numeric format.
- A new visitor reserves a seat for 10 minutes, then starts a DOKU-hosted checkout with an immutable invoice and exact server-side plan price. The purchase is not an account until payment is independently confirmed. The existing ten-seat cap is retained; reservations and admin create/restore share the same database lock.
- Save the private recovery code before going to DOKU. A return to `/checkout?order=...` checks the private HttpOnly cookie or a recovery code. Keep the code private; it grants access to the paid order. The last order can be reopened in the same browser. No recovery token is in the callback URL. If the code and browser cookie are both lost, the admin must resolve the order using merchant records; there is no automated email/WhatsApp recovery in this version.
- Verified payment unlocks username, password, and password confirmation. Username unique, password 10–128 characters, scrypt hash; a DB transaction creates the account once per paid order. The plan starts on account activation. Lifetime expires never. Default device limit remains three.
- Existing members renew their original account through DOKU. Finite plans extend from the later of the existing expiry or now; lifetime is permanent. Existing historical/manual/Midtrans orders remain available for reconciliation, but new legacy-provider orders are rejected.
- Admin can see buyer contacts, DOKU order status, and member information, and check DOKU again. Only close an unpaid order after verifying cancellation/expiry and no payment in the DOKU dashboard. A late signup payment without a seat is flagged for review; no second account is created. A refund is flagged for admin review, not automatically revoked; reconcile it manually.

## Install / migrate
1. Build using Node.js 24.x (`npm ci`, `npm run build`). Run `node --test tests/doku-checkout.test.mjs tests/news-archive.test.mjs tests/membership.test.mjs tests/access-duration.test.mjs tests/market-news.test.mjs`.
2. Use the same Neon project, branch and database as `DATABASE_URL`. The prior membership/device/news-archive migrations must already be applied. Run `db/doku-checkout.sql` in SQL Editor. Run `db/doku-verify.sql` and check that all seven columns are true. For a fresh DB use `db/schema.sql` instead.
3. In Vercel Project Settings > Environment Variables configure server-side values:
   - `DOKU_CLIENT_ID`: DOKU API Keys Client ID.
   - `DOKU_SECRET_KEY`: active Secret Key for that environment. Never share it or use `NEXT_PUBLIC_`.
   - `DOKU_MODE`: `production` for Production, `sandbox` for testing with sandbox credentials. Preview must use sandbox, and **a separate Neon database/branch**; never share production Neon with simulated payments.
   - `SIMPLECUAN_URL`: canonical HTTPS origin, e.g. `https://your-domain.example` (no path).
   - Optional `DOKU_PAYMENT_METHOD_TYPES`: comma-separated activated compatible methods, e.g. `QRIS,VIRTUAL_ACCOUNT_BCA` if those are activated. Enable only methods that support the non-SNAP Checkout / Check Status / Notification integration and that do not require extra customer fields (some paylater channels require address and line item data). Configure and test the activated channels in DOKU before offering them.
4. In DOKU Back Office, ensure Checkout and your intended compatible payment channels are activated. Under Settings > Payment Settings, configure the notification URL for each enabled method as `https://YOUR-ACTUAL-DOMAIN/api/checkout/webhook`. Use the matching sandbox host for sandbox. Disable Recover Abandoned Cart for the reserved-seat flow. The callback/result URL is supplied by the server as `/checkout?order=INVOICE`. Webhook must reach the public deployed route without Vercel Deployment Protection, and use exactly that path. Do not expose the rest of a protected environment merely to test a webhook; use a separate publicly reachable sandbox test deployment.
5. Push and deploy. In sandbox (with a separate Neon DB), perform a test order and DOKU payment simulator. Test success, insufficient/mismatched amount, abandoned payment, replay, account name collision, duplicate claim, two simultaneous checkouts near capacity, and renewal. Only switch Production to real payment after all pass. No live transaction is performed by this release.

## Verification and operational behavior
- Non-SNAP POST `/checkout/v1/payment` and GET `/orders/v1/status/{invoice}` use signed requests to the configured DOKU API, HTTPS only. Callback query parameters never confer membership. Webhook verifies Client ID and HMAC SHA-256 of raw payload before checking exact invoice, amount, status and mode. A fallback server-side status request is rate-limited per order (60s). A payment must be in SUCCESS state, not PENDING or authorization-only. Payment and account fulfilment are separate idempotent DB operations. DOKU initiation uncertainties are retained for admin review rather than creating duplicate invoices.
- Public checkout is rate limited by buyer session / hashed network address. Uninitiated reservations expire locally; initiated reservations are retained until DOKU confirms expiry or admin verifies non-payment. Monitor pending orders and apply additional Vercel firewall/bot protections as needed. No scheduled background jobs are required.
- New contact information is stored in Neon for order fulfilment and admin only; credentials/secret keys are never returned by API. Keep customer information private and publish a privacy/retention policy before accepting real customers.
- Tests in this package are mock/unit tests and source-level checks, not a successful live payment or SQL transaction test. Verify database migration and full build yourself before deployment.

## Official references
- https://developers.doku.com/accept-payments/doku-checkout/integration-guide/backend-integration
- https://developers.doku.com/get-started-with-doku-api/signature-component/non-snap/signature-component-from-request-header
- https://developers.doku.com/get-started-with-doku-api/check-status-api/non-snap
- https://developers.doku.com/get-started-with-doku-api/notification/best-practice
- https://docs.doku.com/get-started/manage-business/set-up-integration/webhook-payment-notification
