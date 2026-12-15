-- Apply once in the production Neon branch. No access from browser clients.
CREATE TABLE IF NOT EXISTS sc_golden_shared (
  symbol text PRIMARY KEY CHECK (symbol IN ('XAUUSD','BTCUSDT')),
  revision bigint NOT NULL DEFAULT 0,
  payload text,
  owner_id text,
  lease_until timestamptz,
  refresh_at timestamptz NOT NULL DEFAULT now(),
  failed boolean NOT NULL DEFAULT false
);
INSERT INTO sc_golden_shared(symbol) VALUES ('XAUUSD'),('BTCUSDT') ON CONFLICT DO NOTHING;
REVOKE ALL ON sc_golden_shared FROM PUBLIC;
