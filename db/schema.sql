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
ALTER TABLE sc_member_sessions ADD COLUMN IF NOT EXISTS revoked_reason text;

DELETE FROM sc_member_sessions WHERE device_hash IS NULL;


CREATE INDEX IF NOT EXISTS sc_member_sessions_device ON sc_member_sessions(username, device_hash, expires_at);

CREATE OR REPLACE FUNCTION sc_open_member_device(
  p_username text, p_password_hash text, p_device_hash text, p_device_label text,
  p_location_label text, p_session_hash text, p_seconds integer
) RETURNS text LANGUAGE plpgsql AS E'
DECLARE v_limit integer\073 v_count integer\073
BEGIN
  SELECT device_limit INTO v_limit FROM sc_members
  WHERE username=p_username AND password_hash=p_password_hash AND slot IS NOT NULL FOR UPDATE\073
  IF NOT FOUND THEN RETURN ''invalid''\073 END IF\073
  DELETE FROM sc_member_sessions WHERE username=p_username AND ((revoked_reason IS NULL AND expires_at<=now()) OR (revoked_reason IS NOT NULL AND expires_at<now()-interval ''7 days'') OR device_hash IS NULL)\073
  INSERT INTO sc_member_devices(username,device_hash,device_label,location_label)
    VALUES(p_username,p_device_hash,p_device_label,p_location_label)
    ON CONFLICT(username,device_hash) DO UPDATE SET device_label=excluded.device_label,
      location_label=excluded.location_label,last_seen_at=now()\073
  SELECT count(DISTINCT device_hash) INTO v_count FROM sc_member_sessions
    WHERE username=p_username AND expires_at>now() AND revoked_reason IS NULL AND device_hash<>p_device_hash\073
  IF v_count>=v_limit THEN
    UPDATE sc_member_sessions SET revoked_reason=''device_limit'',expires_at=LEAST(expires_at,now()) WHERE username=p_username AND revoked_reason IS NULL\073
    RETURN ''limit''\073
  END IF\073

  UPDATE sc_member_sessions SET revoked_reason=''replaced'',expires_at=LEAST(expires_at,now()) WHERE username=p_username AND device_hash=p_device_hash AND revoked_reason IS NULL\073
  INSERT INTO sc_member_sessions(id_hash,username,device_hash,expires_at)
    VALUES(p_session_hash,p_username,p_device_hash,now()+make_interval(secs=>p_seconds))\073
  UPDATE sc_member_devices SET last_login_at=now(),last_seen_at=now()
    WHERE username=p_username AND device_hash=p_device_hash\073
  RETURN ''ok''\073
END\073 ';

CREATE OR REPLACE FUNCTION sc_set_device_limit(p_username text,p_limit integer)
RETURNS boolean LANGUAGE plpgsql AS E'
DECLARE v_count integer\073
BEGIN
  IF p_limit<1 OR p_limit>20 THEN RETURN false\073 END IF\073
  PERFORM 1 FROM sc_members WHERE username=p_username FOR UPDATE\073
  IF NOT FOUND THEN RETURN false\073 END IF\073
  UPDATE sc_members SET device_limit=p_limit WHERE username=p_username\073
  SELECT count(DISTINCT device_hash) INTO v_count FROM sc_member_sessions
    WHERE username=p_username AND expires_at>now() AND revoked_reason IS NULL\073
  IF v_count>p_limit THEN UPDATE sc_member_sessions SET revoked_reason=''device_limit'',expires_at=LEAST(expires_at,now()) WHERE username=p_username AND revoked_reason IS NULL\073 END IF\073
  RETURN true\073
END\073 ';

CREATE OR REPLACE FUNCTION sc_revoke_member_devices(p_username text)
RETURNS boolean LANGUAGE plpgsql AS E'
BEGIN
  PERFORM 1 FROM sc_members WHERE username=p_username FOR UPDATE\073
  IF NOT FOUND THEN RETURN false\073 END IF\073
  UPDATE sc_member_sessions SET revoked_reason=''admin_logout'',expires_at=LEAST(expires_at,now()) WHERE username=p_username AND revoked_reason IS NULL\073
  RETURN true\073
END\073 ';

COMMIT;

-- Apply AFTER device-sessions.sql, before deployment. Safe to rerun.
BEGIN;
ALTER TABLE sc_members ADD COLUMN IF NOT EXISTS membership_plan text NOT NULL DEFAULT 'legacy';
ALTER TABLE sc_members ADD COLUMN IF NOT EXISTS membership_expires_at timestamptz;
ALTER TABLE sc_member_sessions ADD COLUMN IF NOT EXISTS revoked_reason text;
CREATE TABLE IF NOT EXISTS sc_renewal_orders (
 id text PRIMARY KEY,
 username text NOT NULL REFERENCES sc_members(username) ON DELETE CASCADE,
 plan text NOT NULL CHECK (plan IN ('quarter','year','lifetime')),
 amount integer NOT NULL CHECK (amount>0),
 provider text NOT NULL CHECK (provider IN ('manual','midtrans','midtrans_sandbox')),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','cancelled','review')),
 checkout_url text,
 created_at timestamptz NOT NULL DEFAULT now(),
 paid_at timestamptz
);
-- Optional AI summary cache and a global daily quota for paid requests.
CREATE TABLE IF NOT EXISTS sc_news_summaries (
 cache_key text PRIMARY KEY, summary text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sc_news_summary_budget (
 day date PRIMARY KEY, used integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS sc_renewal_orders_user ON sc_renewal_orders(username,created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS sc_renewal_pending_user ON sc_renewal_orders(username) WHERE status='pending';
CREATE OR REPLACE FUNCTION sc_open_member_device(
  p_username text, p_password_hash text, p_device_hash text, p_device_label text,
  p_location_label text, p_session_hash text, p_seconds integer
) RETURNS text LANGUAGE plpgsql AS E'
DECLARE v_limit integer\073 v_count integer\073
BEGIN
  SELECT device_limit INTO v_limit FROM sc_members
  WHERE username=p_username AND password_hash=p_password_hash AND slot IS NOT NULL FOR UPDATE\073
  IF NOT FOUND THEN RETURN ''invalid''\073 END IF\073
  DELETE FROM sc_member_sessions WHERE username=p_username AND ((revoked_reason IS NULL AND expires_at<=now()) OR (revoked_reason IS NOT NULL AND expires_at<now()-interval ''7 days'') OR device_hash IS NULL)\073
  INSERT INTO sc_member_devices(username,device_hash,device_label,location_label)
    VALUES(p_username,p_device_hash,p_device_label,p_location_label)
    ON CONFLICT(username,device_hash) DO UPDATE SET device_label=excluded.device_label,
      location_label=excluded.location_label,last_seen_at=now()\073
  SELECT count(DISTINCT device_hash) INTO v_count FROM sc_member_sessions
    WHERE username=p_username AND expires_at>now() AND revoked_reason IS NULL AND device_hash<>p_device_hash\073
  IF v_count>=v_limit THEN
    UPDATE sc_member_sessions SET revoked_reason=''device_limit'',expires_at=LEAST(expires_at,now()) WHERE username=p_username AND revoked_reason IS NULL\073
    RETURN ''limit''\073
  END IF\073

  UPDATE sc_member_sessions SET revoked_reason=''replaced'',expires_at=LEAST(expires_at,now()) WHERE username=p_username AND device_hash=p_device_hash AND revoked_reason IS NULL\073
  INSERT INTO sc_member_sessions(id_hash,username,device_hash,expires_at)
    VALUES(p_session_hash,p_username,p_device_hash,now()+make_interval(secs=>p_seconds))\073
  UPDATE sc_member_devices SET last_login_at=now(),last_seen_at=now()
    WHERE username=p_username AND device_hash=p_device_hash\073
  RETURN ''ok''\073
END\073 ';

CREATE OR REPLACE FUNCTION sc_set_device_limit(p_username text,p_limit integer)
RETURNS boolean LANGUAGE plpgsql AS E'
DECLARE v_count integer\073
BEGIN
  IF p_limit<1 OR p_limit>20 THEN RETURN false\073 END IF\073
  PERFORM 1 FROM sc_members WHERE username=p_username FOR UPDATE\073
  IF NOT FOUND THEN RETURN false\073 END IF\073
  UPDATE sc_members SET device_limit=p_limit WHERE username=p_username\073
  SELECT count(DISTINCT device_hash) INTO v_count FROM sc_member_sessions
    WHERE username=p_username AND expires_at>now() AND revoked_reason IS NULL\073
  IF v_count>p_limit THEN UPDATE sc_member_sessions SET revoked_reason=''device_limit'',expires_at=LEAST(expires_at,now()) WHERE username=p_username AND revoked_reason IS NULL\073 END IF\073
  RETURN true\073
END\073 ';

CREATE OR REPLACE FUNCTION sc_revoke_member_devices(p_username text)
RETURNS boolean LANGUAGE plpgsql AS E'
BEGIN
  PERFORM 1 FROM sc_members WHERE username=p_username FOR UPDATE\073
  IF NOT FOUND THEN RETURN false\073 END IF\073
  UPDATE sc_member_sessions SET revoked_reason=''admin_logout'',expires_at=LEAST(expires_at,now()) WHERE username=p_username AND revoked_reason IS NULL\073
  RETURN true\073
END\073 ';

-- Atomic, idempotent fulfilment. Only called by trusted server after verification.
CREATE OR REPLACE FUNCTION sc_apply_renewal(p_order text,p_provider text)
RETURNS text LANGUAGE plpgsql AS E'
DECLARE o sc_renewal_orders%ROWTYPE\073 v_plan text\073 v_expiry timestamptz\073 v_slot smallint\073
BEGIN
 SELECT * INTO o FROM sc_renewal_orders WHERE id=p_order AND provider=p_provider FOR UPDATE\073
 IF NOT FOUND THEN RETURN ''invalid''\073 END IF\073
 IF o.paid_at IS NOT NULL THEN RETURN o.status\073 END IF\073
 IF o.status NOT IN (''pending'',''review'') AND NOT (o.status=''cancelled'' AND o.provider<>''manual'') THEN RETURN ''invalid''\073 END IF\073
 SELECT membership_plan,membership_expires_at,slot INTO v_plan,v_expiry,v_slot FROM sc_members WHERE username=o.username FOR UPDATE\073
 IF NOT FOUND OR v_slot IS NULL THEN UPDATE sc_renewal_orders SET status=''review'' WHERE id=p_order\073 RETURN ''review''\073 END IF\073
 -- Do not shorten lifetime access. Existing no-expiry accounts are not billed by default.
 IF v_expiry IS NULL AND v_plan IN (''lifetime'',''legacy'') THEN UPDATE sc_renewal_orders SET status=''review'' WHERE id=p_order\073 RETURN ''review''\073 END IF\073
 UPDATE sc_members SET membership_plan=o.plan,membership_expires_at=CASE WHEN o.plan=''lifetime'' THEN NULL ELSE greatest(now(),coalesce(v_expiry,now()))+make_interval(months=>CASE WHEN o.plan=''quarter'' THEN 3 ELSE 12 END) END WHERE username=o.username\073
 UPDATE sc_renewal_orders SET status=''paid'',paid_at=now() WHERE id=p_order\073
 RETURN ''paid''\073
END\073 ';
COMMIT;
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
-- Apply after membership.sql. Does not remove existing accounts or renewal orders.
BEGIN;
ALTER TABLE sc_members ADD COLUMN IF NOT EXISTS customer_name text;
ALTER TABLE sc_members ADD COLUMN IF NOT EXISTS customer_email text;
ALTER TABLE sc_members ADD COLUMN IF NOT EXISTS customer_phone text;
CREATE TABLE IF NOT EXISTS sc_doku_orders (
 id text PRIMARY KEY CHECK(id ~ '^SC[a-f0-9]{26}$'),
 token_hash text NOT NULL,
 plan text NOT NULL,
 amount integer NOT NULL CHECK ((plan='quarter' AND amount=100000) OR (plan='year' AND amount=250000) OR (plan='lifetime' AND amount=1000000)),
 mode text NOT NULL CHECK(mode IN ('sandbox','production')),
 kind text NOT NULL CHECK(kind IN ('signup','renewal')),
 owner_username text,
 customer_name text NOT NULL, customer_email text NOT NULL, customer_phone text NOT NULL,
 status text NOT NULL DEFAULT 'reserved' CHECK(status IN ('reserved','pending','paid','completed','expired','review','refunded')),
 reserved_slot smallint CHECK(reserved_slot BETWEEN 1 AND 10),
 request_id text NOT NULL UNIQUE,
 checkout_url text,
 created_at timestamptz NOT NULL DEFAULT now(),
 initiated_at timestamptz,
 next_check_at timestamptz NOT NULL DEFAULT now(),
 paid_at timestamptz,
 completed_at timestamptz,
 CHECK(kind<>'renewal' OR (owner_username IS NOT NULL AND reserved_slot IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS sc_doku_slot_reserved ON sc_doku_orders(reserved_slot) WHERE reserved_slot IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS sc_doku_active_renewal ON sc_doku_orders(owner_username) WHERE kind='renewal' AND status IN ('reserved','pending','paid');
CREATE INDEX IF NOT EXISTS sc_doku_orders_created ON sc_doku_orders(created_at DESC);
CREATE TABLE IF NOT EXISTS sc_doku_rate (rate_key text NOT NULL, hour_bucket timestamptz NOT NULL, used integer NOT NULL, PRIMARY KEY(rate_key,hour_bucket));
-- Shared lock with admin account creation. Only unpaid, never initiated holds expire locally.
CREATE OR REPLACE FUNCTION sc_doku_reserve(p_id text,p_token text,p_plan text,p_amount integer,p_mode text,p_owner text,p_name text,p_email text,p_phone text,p_request text)
RETURNS text LANGUAGE plpgsql AS E'
DECLARE v_slot smallint\073
BEGIN
 LOCK TABLE sc_members IN SHARE ROW EXCLUSIVE MODE\073
 UPDATE sc_doku_orders SET status=''expired'',reserved_slot=NULL WHERE status=''reserved'' AND initiated_at IS NULL AND created_at<now()-interval ''10 minutes''\073
 IF p_owner IS NULL THEN
 SELECT candidate INTO v_slot FROM generate_series(1,10) AS free(candidate) WHERE NOT EXISTS(SELECT 1 FROM sc_members WHERE slot=candidate) AND NOT EXISTS(SELECT 1 FROM sc_doku_orders WHERE reserved_slot=candidate) ORDER BY candidate LIMIT 1\073
 IF v_slot IS NULL THEN RETURN ''full''\073 END IF\073
 ELSE
 IF NOT EXISTS(SELECT 1 FROM sc_members WHERE username=p_owner AND slot IS NOT NULL AND membership_expires_at IS NOT NULL) THEN RETURN ''invalid''\073 END IF\073
 IF EXISTS(SELECT 1 FROM sc_doku_orders WHERE owner_username=p_owner AND kind=''renewal'' AND status=''review'') THEN RETURN ''duplicate''\073 END IF\073
 IF EXISTS(SELECT 1 FROM sc_renewal_orders WHERE username=p_owner AND status IN (''pending'',''review'') AND paid_at IS NULL) THEN RETURN ''old_order''\073 END IF\073
 END IF\073
 INSERT INTO sc_doku_orders(id,token_hash,plan,amount,mode,kind,owner_username,customer_name,customer_email,customer_phone,reserved_slot,request_id)
 VALUES(p_id,p_token,p_plan,p_amount,p_mode,CASE WHEN p_owner IS NULL THEN ''signup'' ELSE ''renewal'' END,p_owner,p_name,p_email,p_phone,v_slot,p_request) ON CONFLICT DO NOTHING\073
 IF NOT FOUND THEN RETURN ''duplicate''\073 END IF\073 RETURN ''ok''\073
END\073 ';
-- Only the trusted payment server calls this after checking the DOKU response/signature.
CREATE OR REPLACE FUNCTION sc_doku_paid(p_id text,p_mode text,p_amount integer)
RETURNS text LANGUAGE plpgsql AS E'
DECLARE o sc_doku_orders%ROWTYPE\073 v_expiry timestamptz\073 v_slot smallint\073
BEGIN
 LOCK TABLE sc_members IN SHARE ROW EXCLUSIVE MODE\073
 SELECT * INTO o FROM sc_doku_orders WHERE id=p_id AND mode=p_mode AND amount=p_amount FOR UPDATE\073
 IF NOT FOUND THEN RETURN ''invalid''\073 END IF\073
 IF o.paid_at IS NOT NULL THEN RETURN o.status\073 END IF\073
 IF o.status NOT IN (''pending'',''expired'') OR o.initiated_at IS NULL THEN RETURN ''invalid''\073 END IF\073
 IF o.kind=''signup'' THEN
 IF o.reserved_slot IS NULL OR EXISTS(SELECT 1 FROM sc_members WHERE slot=o.reserved_slot) THEN UPDATE sc_doku_orders SET status=''review'',paid_at=now() WHERE id=p_id\073 RETURN ''review''\073 END IF\073
 UPDATE sc_doku_orders SET status=''paid'',paid_at=now() WHERE id=p_id\073 RETURN ''paid''\073
 END IF\073
 SELECT membership_expires_at,slot INTO v_expiry,v_slot FROM sc_members WHERE username=o.owner_username FOR UPDATE\073
 IF NOT FOUND OR v_slot IS NULL OR v_expiry IS NULL THEN UPDATE sc_doku_orders SET status=''review'',paid_at=now() WHERE id=p_id\073 RETURN ''review''\073 END IF\073
 UPDATE sc_members SET membership_plan=o.plan,membership_expires_at=CASE WHEN o.plan=''lifetime'' THEN NULL ELSE greatest(now(),v_expiry)+make_interval(months=>CASE WHEN o.plan=''quarter'' THEN 3 ELSE 12 END) END WHERE username=o.owner_username\073
 UPDATE sc_doku_orders SET status=''completed'',paid_at=now(),completed_at=now() WHERE id=p_id\073 RETURN ''completed''\073
END\073 ';
-- One verified payment = one account. Order and account update are atomic.
CREATE OR REPLACE FUNCTION sc_doku_claim(p_id text,p_token text,p_mode text,p_username text,p_hash text)
RETURNS text LANGUAGE plpgsql AS E'
DECLARE o sc_doku_orders%ROWTYPE\073
BEGIN
 LOCK TABLE sc_members IN SHARE ROW EXCLUSIVE MODE\073
 SELECT * INTO o FROM sc_doku_orders WHERE id=p_id AND token_hash=p_token AND mode=p_mode FOR UPDATE\073
 IF NOT FOUND OR o.kind<>''signup'' OR o.status<>''paid'' OR o.paid_at IS NULL OR o.reserved_slot IS NULL THEN RETURN ''invalid''\073 END IF\073
 IF p_username !~ ''^[a-z0-9_.-]{3,32}$'' OR p_username=''admin'' THEN RETURN ''invalid''\073 END IF\073
 INSERT INTO sc_members(username,password_hash,slot,membership_plan,membership_expires_at,customer_name,customer_email,customer_phone)
 VALUES(p_username,p_hash,o.reserved_slot,o.plan,CASE WHEN o.plan=''lifetime'' THEN NULL ELSE now()+make_interval(months=>CASE WHEN o.plan=''quarter'' THEN 3 ELSE 12 END) END,o.customer_name,o.customer_email,o.customer_phone) ON CONFLICT DO NOTHING\073
 IF NOT FOUND THEN RETURN ''unavailable''\073 END IF\073
 UPDATE sc_doku_orders SET status=''completed'',owner_username=p_username,completed_at=now(),reserved_slot=NULL WHERE id=p_id\073 RETURN ''ok''\073
END\073 ';
COMMIT;
