# SimpleCuan - public navigation and 7-day news archive

## User-visible changes

- Home and package pages share the same responsive public navigation (Sinyal, Kalender, Prediksi News, Kalkulator, Member). No standalone Beranda button. Active member/admin links open portal sections; expired accounts remain on renewal flow.
- Promo tag and savings badges use separate accessible light/dark foreground and background colors.
- Removed the public new-account request block from the package page and the long general-context footnote from news previews. General explanatory context remains separately labelled from article facts.
- Existing prices, membership, indicators, Golden signals and Biquote feeds remain unchanged.

## News storage

36 sources; up to 100 recent results per source per collection, depending on available public feeds/indexes. The Neon archive retains up to 10,000 most recent unique entries, with an absolute seven-day (168-hour) publication-date window. Unknown publication dates and future timestamps are excluded; publication dates are not inferred from first-seen time. Sources are collected through registered RSS feeds, Google News site-specific indexing and date-matched direct listings. Same-source normalized headline/day and repeated URLs are deduplicated; direct publisher URLs are preferred over equivalent wrappers. The API serves eight articles per page, with server-side search and filters. Only headline, timestamp, category, URL and bounded publisher preview are archived, not full article bodies.

A shared Neon lease coordinates refreshes across Vercel instances. A news request starts a refresh if the shared ten-minute interval has elapsed. The open news page also requests a refresh check every minute and upon return to the tab. Failed/empty collections retry after two minutes and retain still-fresh articles. A request in another session can read the existing archive during refresh. Expired rows are deleted during the next collection; every read excludes expired rows even before physical deletion. There is no always-on worker or Vercel cron, so no physical cleanup or ingestion occurs while nobody uses the page. Actual article counts depend on feed availability and traffic; 10,000 is a capacity, not guaranteed volume. Previously displayed items are not backfilled if sources no longer provide them.

## Deployment

1. Use Node.js 24 and the existing Git repository. Run `DEPLOY-SimpleCuan-News-Archive.cmd` next to the full-source ZIP. It installs dependencies, executes the feature tests and builds before allowing a push.
2. Run `db/news-archive.sql` in the existing Neon branch/database used by Vercel `DATABASE_URL`. It creates two tables and two indexes without altering member records. The SQL is safe to rerun. The same schema is appended to `db/schema.sql` for new installations.
3. Run `db/news-archive-verify.sql` and confirm all four values are true; then type YES in the CMD to push. Existing membership/device migrations must already be installed. No new environment variables are needed.

## Validation

31 targeted automated tests passed, syntax transpilation of 69 TS/TSX files passed, and mocked SQL collector control flow checked batch size/lease/age filter/page response. Static Chromium layout checks of the shared header and package page passed at widths 320, 390, 768, 1101 and 1440 px in both themes. These are not a live Next.js render. Full build is blocked locally by missing cached npm dependencies (whatwg-mimetype) and installed Node.js 22 instead of 24. Actual Neon execution, source availability, and Vercel deployment remain unverified. The deployment script stops on test/build failure or missing migration confirmation.
