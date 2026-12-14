# SimpleCuan - News preview and 36 sources

Base: SimpleCuan-News-Golden-Mobile.zip. No database migration or new environment variable.

- Clicking an article opens a native modal. Mobile uses a bottom sheet; Escape, close button and backdrop close it.
- News summaries are short, plain-text excerpts (at most 25 words) from publisher RSS descriptions or public article description metadata. No generated facts, full-article copying, paywall bypass or new AI API.
- If unavailable, display an explicit unavailable state and the original article link. Google News fallback links may still route through Google News; the modal labels them accordingly. Direct publisher URLs are preferred for matching headlines.
- 36 configured sources (16 Indonesian and 20 international/official); source counters reflect actual returned articles rather than claiming all sources are online. Publisher feeds, listing fallback where available, and domain-scoped Google News search. Feed fetches have bounded concurrency and timeouts. Article detail fetch validates HTTPS/registered hosts and manually validates redirect targets.
- Pagination, search, category/source filters, themes, member authentication and mobile portal are retained. The news fetch timeout is separate from other API calls.

## Verification in the authoring environment
- 8/8 targeted news tests passed.
- Full suite: 597 passed, 6 failed; previous release: 594 passed, the same 6 failed due to unavailable acorn, pinets and quickjs-emscripten dependencies.
- Syntax transpilation of 60 TS/TSX files: no syntax errors. This is not a full TypeScript check or Next.js build.
- npm registry DNS failure (EAI_AGAIN), offline cache incomplete, local Node 22 rather than project Node 24. Full build and real feed availability not verified; deployment CMD requires npm ci and successful npm run build before committing and pushing.

## Source endpoint references
- Federal Reserve RSS directory: https://www.federalreserve.gov/feeds/feeds.htm
- Crypto RSS references: https://feeder.co/knowledge-base/rss-content/crypto-news-rss-feeds/ and https://rssly.io/feeds/crypto
- Other sources without a configured RSS URL use domain-scoped fallback search and listing parsing where supported. Feed availability may change.
