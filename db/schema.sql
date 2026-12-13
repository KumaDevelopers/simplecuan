CREATE TABLE IF NOT EXISTS azusa_workspace_snapshots (
  key_hash text PRIMARY KEY,
  snapshot jsonb NOT NULL,
  revision integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS azusa_admin_sessions (
  id_hash text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS azusa_admin_sessions_expiry ON azusa_admin_sessions (expires_at);

CREATE TABLE IF NOT EXISTS azusa_admin_login_limits (
  client_hash text PRIMARY KEY,
  attempts integer NOT NULL,
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS sc_predictions (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 title text NOT NULL, analysis text NOT NULL, release_at timestamptz NOT NULL
);
BEGIN;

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
BEGIN;

ALTER TABLE sc_predictions
  ADD COLUMN IF NOT EXISTS reveal_at timestamptz,
  ADD COLUMN IF NOT EXISTS bias text CHECK (bias IN ('usd_up','usd_down','mixed')),
  ADD COLUMN IF NOT EXISTS verdict text CHECK (verdict IN ('valid','failed')),
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

UPDATE sc_predictions SET reveal_at=release_at WHERE reveal_at IS NULL AND bias IS NOT NULL;
CREATE INDEX IF NOT EXISTS sc_predictions_public_latest ON sc_predictions(id DESC) WHERE audience='public';

COMMIT;
ALTER TABLE sc_free_signals
  ADD COLUMN IF NOT EXISTS result_pips numeric(9,1);
