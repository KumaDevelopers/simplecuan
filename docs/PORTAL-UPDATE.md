# SimpleCuan portal and device update

## Deployment (existing production database)

1. Open Neon SQL Editor for the exact branch/database in Vercel `DATABASE_URL`.
2. Run `db/device-sessions.sql` before deploying this source. It is idempotent and preserves member credentials, slots, predictions, and signals. It removes legacy member sessions without device IDs; members must sign in again once. Admin sessions remain intact.
3. Copy the new source, commit and push main. Keep Vercel Node.js 24.x and existing environment variables unchanged.
4. Sign in as admin; use Akun & perangkat. Default limit is 3 per member; change it from 1 to 20. Admin can open the member portal directly without impersonation.

## Behavior

- Member portal uses separate routes `/portal/beranda`, `/portal/sinyal`, `/portal/kalender`, `/portal/prediksi`, `/portal/golden`, `/portal/berita`, `/portal/indikator`, `/portal/kalkulator`. Admin uses separate linked views under `/admin?tab=...`. Public landing remains accessible while signed out.
- Device identifier is a random HttpOnly first-party cookie (hashed in Neon); it identifies a browser profile, not a physical hardware serial number. Incognito, a different browser, cookie deletion, or copied cookies can affect recognition. Active means an unexpired session (7 days), not necessarily a currently open tab. Closing a browser does not log it out. Same device updates its existing record. Exceeding the active-device limit revokes all sessions and rejects that login; the next login can start a new set. Lowering a limit below the current active count also revokes all sessions. Protected APIs reject revoked tokens immediately; open pages check every 15 seconds and on focus, subject to browser background throttling.
- Admin can view device/browser/OS, approximate region from Vercel headers, first seen, most recent successful login, and latest activity. This is not GPS and can be inaccurate under VPNs or unavailable. No raw IP or precise coordinates are stored by this feature. Device history persists after logout. Passwords remain hashed; no password or session token is displayed to admin.
- News prediction editor obtains today's USD high-impact events with exact release times from the existing Biquote calendar adapter. Day boundaries follow WIB. Select an event (first event selected by default) to fill the release timestamp. Admin chooses prediction reveal time and direction. The backend revalidates the selected event against the feed. No fake releases or fallback high-impact classifications are generated if unavailable. Public visibility and scheduled reveal behavior are unchanged.

## Verification

Targeted Node tests: `node --test tests/portal-devices.test.mjs tests/public-market.test.mjs tests/site-theme.test.mjs tests/forex-calculator.test.mjs tests/signal-results.test.mjs`.

SQL integration test: `db/tests/device-sessions-check.sql` on a TEST Neon branch (requires a free member slot, rolls back changes). It is not part of the migration. Verify actual multi-browser login and logout after deployment.

This package was syntax-checked and targeted JS tests passed; Next.js build, real Neon integration, and real Biquote HTTP requests have not been executed here.
