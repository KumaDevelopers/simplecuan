-- Use only on a test branch with at least one unused slot.
-- All test data is rolled back. Requires auto-activation.sql.
BEGIN;
DO $$
DECLARE
 slot_id integer;
 invoice text := 'SC'||substr(md5(random()::text),1,26);
 user_id text := 'sc_auto_'||substr(md5(random()::text),1,10);
 token_value text := 'test-token';
 hash_value text := 'scrypt:'||repeat('a',32)||':'||repeat('b',64);
BEGIN
 SELECT candidate INTO slot_id FROM generate_series(1,10) AS free(candidate)
 WHERE NOT EXISTS(SELECT 1 FROM sc_members WHERE slot=candidate)
 AND NOT EXISTS(SELECT 1 FROM sc_doku_orders WHERE reserved_slot=candidate) LIMIT 1;
 IF slot_id IS NULL THEN RAISE EXCEPTION 'Requires one free slot in test branch'; END IF;
 INSERT INTO sc_doku_orders(id,token_hash,plan,amount,mode,kind,customer_name,customer_email,customer_phone,status,reserved_slot,request_id,initiated_at)
 VALUES(invoice,token_value,'quarter',100000,'manual','signup','Auto Test','test@example.com','628111111111','pending',slot_id,invoice,now());
 IF sc_manual_approve_auto(invoice)<>'missing_credentials' THEN RAISE EXCEPTION 'Missing credentials accepted'; END IF;
 IF sc_manual_prepare_signup(invoice,'wrong',user_id,hash_value,'test-cipher')<>'invalid' THEN RAISE EXCEPTION 'Wrong token accepted'; END IF;
 IF sc_manual_prepare_signup(invoice,token_value,user_id,hash_value,'test-cipher')<>'ok' THEN RAISE EXCEPTION 'Prepare failed'; END IF;
 IF EXISTS(SELECT 1 FROM sc_members WHERE username=user_id) THEN RAISE EXCEPTION 'Premature activation'; END IF;
 IF sc_manual_approve_auto(invoice)<>'completed' THEN RAISE EXCEPTION 'Approval failed'; END IF;
 IF sc_manual_approve_auto(invoice)<>'completed' THEN RAISE EXCEPTION 'Retry failed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM sc_members WHERE username=user_id AND password_hash=hash_value AND password_vault='test-cipher' AND slot=slot_id AND membership_expires_at>now()) THEN RAISE EXCEPTION 'Account missing'; END IF;
 IF NOT EXISTS(SELECT 1 FROM sc_doku_orders WHERE id=invoice AND status='completed' AND owner_username=user_id AND reserved_slot IS NULL AND requested_hash IS NULL AND requested_vault IS NULL) THEN RAISE EXCEPTION 'Order not completed'; END IF;
END $$;
ROLLBACK;
