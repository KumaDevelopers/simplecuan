BEGIN;
CREATE TABLE IF NOT EXISTS sc_market_board (
 id integer PRIMARY KEY CHECK(id=1),
 owner_id text, refresh_at timestamptz NOT NULL DEFAULT now(),
 lease_until timestamptz, checkpoint jsonb, members jsonb, public_feed jsonb
);
REVOKE ALL ON sc_market_board FROM PUBLIC;
INSERT INTO sc_market_board(id) VALUES (1) ON CONFLICT DO NOTHING;
COMMIT;
