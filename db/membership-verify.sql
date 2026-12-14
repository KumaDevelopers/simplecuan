SELECT
 EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sc_members' AND column_name='membership_plan') AS plan,
 EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sc_members' AND column_name='membership_expires_at') AS expiry,
 EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sc_member_sessions' AND column_name='revoked_reason') AS logout_reason,
 to_regclass('public.sc_renewal_orders') IS NOT NULL AS orders,
 to_regclass('public.sc_news_summaries') IS NOT NULL AS news_cache,
 to_regclass('public.sc_news_summary_budget') IS NOT NULL AS news_quota,
 to_regprocedure('public.sc_apply_renewal(text,text)') IS NOT NULL AS renewal_function,
 coalesce((SELECT position('revoked_reason' in prosrc)>0 FROM pg_proc WHERE oid=to_regprocedure('public.sc_open_member_device(text,text,text,text,text,text,integer)')),false) AS device_function;
