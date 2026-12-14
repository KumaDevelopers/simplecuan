-- Optional integration test: run in a Neon TEST branch after schema.sql.
-- Rolls back all changes; requires an unused member slot.
BEGIN;
DO $$
DECLARE u text := 'sc_device_test_' || substr(md5(random()::text),1,10); free_slot integer; n integer; status text;
BEGIN
 SELECT candidate INTO free_slot FROM generate_series(1,10) AS slots(candidate) WHERE NOT EXISTS (SELECT 1 FROM sc_members WHERE slot=candidate) LIMIT 1;
 IF free_slot IS NULL THEN RAISE EXCEPTION 'Test requires one free member slot'; END IF;
 INSERT INTO sc_members(username,password_hash,slot) VALUES(u,'test-hash',free_slot);
 IF sc_open_member_device(u,'bad','d1','test','test','bad-session',600)<>'invalid' THEN RAISE EXCEPTION 'Invalid credential accepted'; END IF;
 IF sc_open_member_device(u,'test-hash','d1','test','test','s1',600)<>'ok' THEN RAISE EXCEPTION 'Device 1 failed'; END IF;
 IF sc_open_member_device(u,'test-hash','d1','test','test','s1b',600)<>'ok' THEN RAISE EXCEPTION 'Same device failed'; END IF;
 SELECT count(*) INTO n FROM sc_member_sessions WHERE username=u AND revoked_reason IS NULL;
 IF n<>1 THEN RAISE EXCEPTION 'Same device duplicated sessions'; END IF;
 IF sc_open_member_device(u,'test-hash','d2','test','test','s2',600)<>'ok' OR sc_open_member_device(u,'test-hash','d3','test','test','s3',600)<>'ok' THEN RAISE EXCEPTION 'Device 2 or 3 failed'; END IF;
 IF sc_open_member_device(u,'test-hash','d4','test','test','s4',600)<>'limit' THEN RAISE EXCEPTION 'Fourth device not blocked'; END IF;
 IF EXISTS(SELECT 1 FROM sc_member_sessions WHERE username=u AND revoked_reason IS NULL) THEN RAISE EXCEPTION 'Sessions not all revoked'; END IF;
 SELECT count(*) INTO n FROM sc_member_devices WHERE username=u;
 IF n<>4 THEN RAISE EXCEPTION 'Device history missing'; END IF;
 IF sc_open_member_device(u,'test-hash','d1','test','test','s1c',600)<>'ok' OR sc_open_member_device(u,'test-hash','d2','test','test','s2c',600)<>'ok' THEN RAISE EXCEPTION 'Relogin failed'; END IF;
 IF NOT sc_set_device_limit(u,1) THEN RAISE EXCEPTION 'Set limit failed'; END IF;
 IF EXISTS(SELECT 1 FROM sc_member_sessions WHERE username=u AND revoked_reason IS NULL) THEN RAISE EXCEPTION 'Lower limit not enforced'; END IF;
 IF sc_open_member_device(u,'test-hash','d1','test','test','s1d',600)<>'ok' THEN RAISE EXCEPTION 'Relogin after lower limit failed'; END IF;
 IF NOT sc_revoke_member_devices(u) OR EXISTS(SELECT 1 FROM sc_member_sessions WHERE username=u AND revoked_reason IS NULL) THEN RAISE EXCEPTION 'Manual logout all failed'; END IF;
 RAISE NOTICE 'PASS: device session integration checks';
END $$;
ROLLBACK;
