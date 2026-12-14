-- Run once after db/doku-checkout.sql, before deploying 4.6.8.
BEGIN;
ALTER TABLE sc_doku_orders DROP CONSTRAINT IF EXISTS sc_doku_orders_mode_check;
ALTER TABLE sc_doku_orders ADD CONSTRAINT sc_doku_orders_mode_check CHECK (mode IN ('sandbox','production','manual'));
CREATE OR REPLACE FUNCTION sc_doku_claim(p_id text,p_token text,p_mode text,p_username text,p_hash text)
RETURNS text LANGUAGE plpgsql AS E'
DECLARE o sc_doku_orders%ROWTYPE\073
BEGIN
 LOCK TABLE sc_members IN SHARE ROW EXCLUSIVE MODE\073
 SELECT * INTO o FROM sc_doku_orders WHERE id=p_id AND token_hash=p_token AND mode=p_mode FOR UPDATE\073
 IF NOT FOUND OR o.kind<>''signup'' OR o.status<>''paid'' OR o.paid_at IS NULL OR o.reserved_slot IS NULL THEN RETURN ''invalid''\073 END IF\073
 IF p_username !~ ''^[a-z0-9_.-]{3,32}$'' OR p_username=''admin'' THEN RETURN ''invalid''\073 END IF\073
 INSERT INTO sc_members(username,password_hash,slot,membership_plan,membership_expires_at,customer_name,customer_email,customer_phone)
 VALUES(p_username,p_hash,o.reserved_slot,o.plan,CASE WHEN o.plan=''lifetime'' THEN NULL ELSE o.paid_at+make_interval(months=>CASE WHEN o.plan=''quarter'' THEN 3 ELSE 12 END) END,o.customer_name,o.customer_email,o.customer_phone) ON CONFLICT DO NOTHING\073
 IF NOT FOUND THEN RETURN ''unavailable''\073 END IF\073
 UPDATE sc_doku_orders SET status=''completed'',owner_username=p_username,completed_at=now(),reserved_slot=NULL WHERE id=p_id\073 RETURN ''ok''\073
END\073 ';
COMMIT;
