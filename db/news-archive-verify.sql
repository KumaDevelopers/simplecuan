SELECT
 to_regclass('public.sc_market_news_archive') IS NOT NULL AS archive,
 to_regclass('public.sc_market_news_archive_recent') IS NOT NULL AS archive_recent_index,
 to_regclass('public.sc_market_news_archive_source') IS NOT NULL AS archive_source_index,
 to_regclass('public.sc_market_news_refresh') IS NOT NULL AS refresh_state;
