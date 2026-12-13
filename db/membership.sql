BEGIN;

CREATE TABLE IF NOT EXISTS sc_predictions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title text NOT NULL,
  analysis text NOT NULL,
  release_at timestamptz NOT NULL
);

ALTER TABLE sc_predictions ADD COLUMN IF NOT EXISTS audience text NOT NULL DEFAULT 'public'
  CHECK (audience IN ('public', 'member'));

CREATE TABLE IF NOT EXISTS sc_members (
  username text PRIMARY KEY CHECK (username ~ '^[a-z0-9_.-]{3,32}$' AND username <> 'admin'),
  password_hash text NOT NULL,
  slot smallint UNIQUE CHECK (slot BETWEEN 1 AND 10),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sc_member_sessions (
  id_hash text PRIMARY KEY,
  username text NOT NULL REFERENCES sc_members(username) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sc_member_sessions_user ON sc_member_sessions(username);
CREATE INDEX IF NOT EXISTS sc_member_sessions_expiry ON sc_member_sessions(expires_at);

CREATE TABLE IF NOT EXISTS sc_free_signals (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  symbol text NOT NULL,
  timeframe text NOT NULL,
  direction text NOT NULL CHECK (direction IN ('BUY','SELL')),
  entry numeric NOT NULL CHECK (entry > 0),
  tp numeric NOT NULL CHECK (tp > 0),
  sl numeric NOT NULL CHECK (sl > 0),
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((direction='BUY' AND sl < entry AND entry < tp) OR
         (direction='SELL' AND tp < entry AND entry < sl))
);

COMMIT;
