-- Run once in the existing Neon database. Safe to rerun. No changes to member accounts.
CREATE TABLE IF NOT EXISTS sc_market_news_archive (
 article_key text PRIMARY KEY,
 source text NOT NULL,
 title text NOT NULL,
 url text NOT NULL,
 category text NOT NULL,
 published_at timestamptz NOT NULL,
 summary text,
 first_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sc_market_news_archive_recent ON sc_market_news_archive(published_at DESC,article_key);
CREATE INDEX IF NOT EXISTS sc_market_news_archive_source ON sc_market_news_archive(source,published_at DESC);
CREATE TABLE IF NOT EXISTS sc_market_news_refresh (
 id integer PRIMARY KEY CHECK(id=1),
 next_refresh_at timestamptz NOT NULL DEFAULT now(),
 lease_until timestamptz NOT NULL DEFAULT now(),
 refresh_token text,
 last_success_at timestamptz,
 last_error boolean NOT NULL DEFAULT false
);
INSERT INTO sc_market_news_refresh(id) VALUES(1) ON CONFLICT(id) DO NOTHING;
