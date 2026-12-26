-- Run once on the production Neon branch before deploying the new scanner.
BEGIN;
ALTER TABLE sc_golden_shared DROP CONSTRAINT IF EXISTS sc_golden_shared_symbol_check;
ALTER TABLE sc_golden_shared ADD CONSTRAINT sc_golden_shared_symbol_check
 CHECK(symbol IN ('XAUUSD','BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT','XRPUSDT','ADAUSDT','DOGEUSDT'));
INSERT INTO sc_golden_shared(symbol) VALUES ('ETHUSDT'),('SOLUSDT'),('BNBUSDT'),('XRPUSDT'),('ADAUSDT'),('DOGEUSDT') ON CONFLICT DO NOTHING;
-- Clean row arrays without modifying trades released in December or later.
CREATE OR REPLACE FUNCTION pg_temp.sc_december(items jsonb) RETURNS jsonb LANGUAGE sql AS $$
 SELECT coalesce(jsonb_agg(item ORDER BY n),'[]'::jsonb)
 FROM jsonb_array_elements(items) WITH ORDINALITY AS x(item,n)
 WHERE (item->>'createdAt')::numeric >= extract(epoch from timestamptz '2026-12-01 00:00:00+07')
$$;
UPDATE sc_market_board SET
 members=jsonb_set(members,'{rows}',pg_temp.sc_december(members->'rows')),
 public_feed=jsonb_set(public_feed,'{rows}',pg_temp.sc_december(public_feed->'rows')),
 checkpoint=jsonb_set(jsonb_set(checkpoint,'{fx,rows}',pg_temp.sc_december(checkpoint#>'{fx,rows}')),
 '{golden}',coalesce((SELECT jsonb_object_agg(k,jsonb_set(v,'{rows}',pg_temp.sc_december(v->'rows')))
 FROM jsonb_each(checkpoint->'golden') AS t(k,v) WHERE jsonb_typeof(v)='object'),'{}'::jsonb)),
 refresh_at=now(),owner_id=NULL,lease_until=NULL WHERE id=1;
UPDATE sc_market_results SET summary=coalesce((SELECT jsonb_agg(x) FROM jsonb_array_elements(summary) x WHERE x->>'date'>='2026-12-01'),'[]'::jsonb);
UPDATE sc_golden_shared SET refresh_at=now(),owner_id=NULL,lease_until=NULL;
COMMIT;
