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
-- Run once (safe to rerun) in the Neon database used by DATABASE_URL.
BEGIN;
ALTER TABLE sc_members ADD COLUMN IF NOT EXISTS device_limit smallint NOT NULL DEFAULT 3 CHECK (device_limit BETWEEN 1 AND 20);
CREATE TABLE IF NOT EXISTS sc_member_devices (
  username text NOT NULL REFERENCES sc_members(username) ON DELETE CASCADE,
  device_hash text NOT NULL,
  device_label text NOT NULL,
  location_label text NOT NULL DEFAULT '',
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (username, device_hash)
);
ALTER TABLE sc_member_sessions ADD COLUMN IF NOT EXISTS device_hash text;
-- Old sessions have no stable device identifier. Require a fresh login once.
DELETE FROM sc_member_sessions WHERE device_hash IS NULL;
-- Keep the column nullable during rolling deployment; new sessions always have a device hash.
-- The new authentication code rejects any legacy session with a NULL device hash.
CREATE INDEX IF NOT EXISTS sc_member_sessions_device ON sc_member_sessions(username, device_hash, expires_at);

-- Serialize all login decisions for one account, including concurrent logins.
CREATE OR REPLACE FUNCTION sc_open_member_device(
  p_username text, p_password_hash text, p_device_hash text, p_device_label text,
  p_location_label text, p_session_hash text, p_seconds integer
) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_limit integer; v_count integer;
BEGIN
  SELECT device_limit INTO v_limit FROM sc_members
  WHERE username=p_username AND password_hash=p_password_hash AND slot IS NOT NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN 'invalid'; END IF;
  DELETE FROM sc_member_sessions WHERE username=p_username AND (expires_at<=now() OR device_hash IS NULL);
  INSERT INTO sc_member_devices(username,device_hash,device_label,location_label)
    VALUES(p_username,p_device_hash,p_device_label,p_location_label)
    ON CONFLICT(username,device_hash) DO UPDATE SET device_label=excluded.device_label,
      location_label=excluded.location_label,last_seen_at=now();
  SELECT count(DISTINCT device_hash) INTO v_count FROM sc_member_sessions
    WHERE username=p_username AND expires_at>now() AND device_hash<>p_device_hash;
  IF v_count>=v_limit THEN
    DELETE FROM sc_member_sessions WHERE username=p_username;
    RETURN 'limit';
  END IF;
  -- One valid session per browser identity; reuse the device row.
  DELETE FROM sc_member_sessions WHERE username=p_username AND device_hash=p_device_hash;
  INSERT INTO sc_member_sessions(id_hash,username,device_hash,expires_at)
    VALUES(p_session_hash,p_username,p_device_hash,now()+make_interval(secs=>p_seconds));
  UPDATE sc_member_devices SET last_login_at=now(),last_seen_at=now()
    WHERE username=p_username AND device_hash=p_device_hash;
  RETURN 'ok';
END; $$;

CREATE OR REPLACE FUNCTION sc_set_device_limit(p_username text,p_limit integer)
RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE v_count integer;
BEGIN
  IF p_limit<1 OR p_limit>20 THEN RETURN false; END IF;
  PERFORM 1 FROM sc_members WHERE username=p_username FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE sc_members SET device_limit=p_limit WHERE username=p_username;
  SELECT count(DISTINCT device_hash) INTO v_count FROM sc_member_sessions
    WHERE username=p_username AND expires_at>now();
  IF v_count>p_limit THEN DELETE FROM sc_member_sessions WHERE username=p_username; END IF;
  RETURN true;
END; $$;

CREATE OR REPLACE FUNCTION sc_revoke_member_devices(p_username text)
RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
  PERFORM 1 FROM sc_members WHERE username=p_username FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  DELETE FROM sc_member_sessions WHERE username=p_username;
  RETURN true;
END; $$;
COMMIT;
