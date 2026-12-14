-- TEST branch only. Requires an unused slot. All changes rolled back.
BEGIN;
DO E'DECLARE u text := ''sc_test_'' || substr(md5(random()::text),1,10)\073 free_slot integer\073 n integer\073 old_expiry timestamptz\073 new_expiry timestamptz\073 oid text := ''sc-test-''||md5(random()::text)\073
BEGIN
 SELECT candidate INTO free_slot FROM generate_series(1,10) AS s(candidate) WHERE NOT EXISTS(SELECT 1 FROM sc_members WHERE slot=candidate) LIMIT 1\073
 IF free_slot IS NULL THEN RAISE EXCEPTION ''Test needs one free slot in a TEST branch''\073 END IF\073
 INSERT INTO sc_members(username,password_hash,slot,device_limit,membership_plan,membership_expires_at) VALUES(u,''test-hash'',free_slot,3,''quarter'',now()-interval ''1 day'')\073
 FOR n IN 1..3 LOOP
  IF sc_open_member_device(u,''test-hash'',''d''||n,''test'',''test'',oid||n,600)<>''ok'' THEN RAISE EXCEPTION ''Login failed''\073 END IF\073
 END LOOP\073
 IF sc_open_member_device(u,''test-hash'',''d4'',''test'',''test'',oid||''4'',600)<>''limit'' THEN RAISE EXCEPTION ''Fourth device accepted''\073 END IF\073
 IF (SELECT count(*) FROM sc_member_sessions WHERE username=u AND revoked_reason=''device_limit'' AND expires_at<=now())<>3 THEN RAISE EXCEPTION ''Revocation reasons missing''\073 END IF\073
 IF EXISTS(SELECT 1 FROM sc_member_sessions WHERE username=u AND expires_at>now() AND revoked_reason IS NULL) THEN RAISE EXCEPTION ''Active session remains''\073 END IF\073
 INSERT INTO sc_renewal_orders(id,username,plan,amount,provider) VALUES(oid,u,''quarter'',100000,''manual'')\073
 IF sc_apply_renewal(oid,''manual'')<>''paid'' THEN RAISE EXCEPTION ''Renewal failed''\073 END IF\073
 SELECT membership_expires_at INTO old_expiry FROM sc_members WHERE username=u\073
 IF old_expiry<now()+interval ''89 days'' THEN RAISE EXCEPTION ''Duration not extended''\073 END IF\073
 IF sc_apply_renewal(oid,''manual'')<>''paid'' THEN RAISE EXCEPTION ''Duplicate status wrong''\073 END IF\073
 SELECT membership_expires_at INTO new_expiry FROM sc_members WHERE username=u\073
 IF old_expiry<>new_expiry THEN RAISE EXCEPTION ''Double extension''\073 END IF\073
 INSERT INTO sc_renewal_orders(id,username,plan,amount,provider) VALUES(oid||''l'',u,''lifetime'',1000000,''manual'')\073
 IF sc_apply_renewal(oid||''l'',''manual'')<>''paid'' THEN RAISE EXCEPTION ''Lifetime failed''\073 END IF\073
 IF EXISTS(SELECT 1 FROM sc_members WHERE username=u AND membership_expires_at IS NOT NULL) THEN RAISE EXCEPTION ''Lifetime still expires''\073 END IF\073
 RAISE NOTICE ''PASS: device revocation and renewal idempotency''\073
END\073';
ROLLBACK;
