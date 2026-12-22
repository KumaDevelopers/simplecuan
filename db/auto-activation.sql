-- Apply once after manual-468.sql. Idempotent, retains existing accounts.
BEGIN;
ALTER TABLE sc_members ADD COLUMN IF NOT EXISTS password_vault text;
ALTER TABLE sc_doku_orders ADD COLUMN IF NOT EXISTS requested_username text;
ALTER TABLE sc_doku_orders ADD COLUMN IF NOT EXISTS requested_hash text;
ALTER TABLE sc_doku_orders ADD COLUMN IF NOT EXISTS requested_vault text;
CREATE UNIQUE INDEX IF NOT EXISTS sc_doku_pending_username
  ON sc_doku_orders(requested_username)
  WHERE requested_username IS NOT NULL AND status IN ('pending','paid');
CREATE TABLE IF NOT EXISTS sc_member_admin_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username text NOT NULL,
  action text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION sc_manual_prepare_signup(p_id text,p_token text,p_username text,p_hash text,p_vault text)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE o sc_doku_orders%ROWTYPE;
BEGIN
 LOCK TABLE sc_members IN SHARE ROW EXCLUSIVE MODE;
 SELECT * INTO o FROM sc_doku_orders WHERE id=p_id AND token_hash=p_token AND mode='manual' FOR UPDATE;
 IF NOT FOUND OR o.kind<>'signup' OR o.status<>'pending' OR o.paid_at IS NOT NULL OR o.reserved_slot IS NULL OR o.initiated_at IS NULL THEN RETURN 'invalid'; END IF;
 IF p_username !~ '^[a-z0-9_.-]{3,32}$' OR p_username='admin' OR p_hash !~ '^scrypt:[a-f0-9]{32}:[a-f0-9]{64}$' THEN RETURN 'invalid'; END IF;
 IF EXISTS(SELECT 1 FROM sc_members WHERE username=p_username) OR EXISTS(SELECT 1 FROM sc_doku_orders WHERE id<>p_id AND requested_username=p_username AND status IN ('pending','paid')) THEN RETURN 'unavailable'; END IF;
 UPDATE sc_doku_orders SET requested_username=p_username,requested_hash=p_hash,requested_vault=p_vault WHERE id=p_id;
 RETURN 'ok';
END $$;

CREATE OR REPLACE FUNCTION sc_manual_approve_auto(p_id text)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE o sc_doku_orders%ROWTYPE; v_paid timestamptz;
BEGIN
 LOCK TABLE sc_members IN SHARE ROW EXCLUSIVE MODE;
 SELECT * INTO o FROM sc_doku_orders WHERE id=p_id AND mode='manual' FOR UPDATE;
 IF NOT FOUND THEN RETURN 'invalid'; END IF;
 IF o.status='completed' AND o.paid_at IS NOT NULL THEN RETURN 'completed'; END IF;
 IF o.status<>'pending' OR o.paid_at IS NOT NULL OR o.initiated_at IS NULL THEN RETURN 'invalid'; END IF;
 IF o.kind='renewal' THEN RETURN sc_doku_paid(o.id,'manual',o.amount); END IF;
 IF o.requested_username IS NULL OR o.requested_hash IS NULL THEN RETURN 'missing_credentials'; END IF;
 IF o.reserved_slot IS NULL THEN RETURN 'unavailable'; END IF;
 v_paid:=now();
 INSERT INTO sc_members(username,password_hash,password_vault,slot,membership_plan,membership_expires_at,customer_name,customer_email,customer_phone)
 VALUES(o.requested_username,o.requested_hash,o.requested_vault,o.reserved_slot,o.plan,
  CASE WHEN o.plan='lifetime' THEN NULL ELSE v_paid+make_interval(months=>CASE WHEN o.plan='quarter' THEN 3 ELSE 12 END) END,
  o.customer_name,o.customer_email,o.customer_phone)
 ON CONFLICT DO NOTHING;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 UPDATE sc_doku_orders SET owner_username=o.requested_username,status='completed',paid_at=v_paid,completed_at=v_paid,reserved_slot=NULL,
  requested_username=NULL,requested_hash=NULL,requested_vault=NULL WHERE id=p_id;
 INSERT INTO sc_member_admin_audit(username,action) VALUES(o.requested_username,'activate_qris');
 RETURN 'completed';
END $$;
-- Preserve the existing claim flow for DOKU and older paid orders.
CREATE OR REPLACE FUNCTION sc_claim_with_vault(p_id text,p_token text,p_mode text,p_username text,p_hash text,p_vault text)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE result text;
BEGIN
 LOCK TABLE sc_members IN SHARE ROW EXCLUSIVE MODE;
 IF EXISTS(SELECT 1 FROM sc_doku_orders WHERE id<>p_id AND requested_username=p_username AND status IN ('pending','paid')) THEN RETURN 'unavailable'; END IF;
 result:=sc_doku_claim(p_id,p_token,p_mode,p_username,p_hash);
 IF result='ok' THEN
  UPDATE sc_members SET password_vault=p_vault WHERE username=p_username AND password_hash=p_hash;
 END IF;
 RETURN result;
END $$;
COMMIT;
