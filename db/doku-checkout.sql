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
