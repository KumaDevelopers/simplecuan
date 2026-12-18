-- Run once in the same Neon database as db/schema.sql. Safe to rerun.
BEGIN;
CREATE TABLE IF NOT EXISTS sc_bot_config(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false,
 welcome_on boolean NOT NULL DEFAULT true,
 referrals boolean NOT NULL DEFAULT true,
 moderation boolean NOT NULL DEFAULT true,
 target integer NOT NULL DEFAULT 5 CHECK(target BETWEEN 1 AND 100),
 welcome text NOT NULL DEFAULT 'Selamat datang, {nama}! 👋
Ajak {target} teman bergabung ke SimpleCuan Chat dan dapatkan akses penuh selama 7 hari.',
 intro text NOT NULL DEFAULT 'Halo {nama}, saya OrlenaBot dari SimpleCuan! Ketik /invite untuk mendapatkan tautan pribadi. Ajak {target} teman, lalu ketik /redeem.',
 reward text NOT NULL DEFAULT 'Selamat, {nama}! Kode akses 7 hari Anda sudah siap. Gunakan sekali saja dan jangan bagikan kepada orang lain.',
 button text NOT NULL DEFAULT 'Buka SimpleCuan',
 url text NOT NULL DEFAULT 'https://simplecuanid.com/paket#kode-unik',
 rules text NOT NULL DEFAULT 'Hormati anggota lain. Hindari spam, promosi tanpa izin, dan permintaan data pribadi.'
);
ALTER TABLE sc_bot_config ADD COLUMN IF NOT EXISTS group_url text NOT NULL DEFAULT '';
INSERT INTO sc_bot_config DEFAULT VALUES ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS sc_bot_links(
 room bigint NOT NULL, owner_id bigint NOT NULL, link text UNIQUE NOT NULL,
 PRIMARY KEY(room,owner_id)
);
CREATE TABLE IF NOT EXISTS sc_bot_rewards(
 id uuid PRIMARY KEY, room bigint NOT NULL, owner_id bigint NOT NULL, request_id bigint NOT NULL,
 digest text UNIQUE NOT NULL, cost int NOT NULL CHECK(cost>0), issued_at timestamptz NOT NULL DEFAULT now(),
 claimed_at timestamptz, claimed_by text, UNIQUE(room,request_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS sc_bot_pending ON sc_bot_rewards(room,owner_id) WHERE claimed_at IS NULL;
CREATE TABLE IF NOT EXISTS sc_bot_joins(
 room bigint NOT NULL, person bigint NOT NULL, owner_id bigint, present boolean NOT NULL,
 event_at bigint NOT NULL, event_id bigint NOT NULL, reward uuid REFERENCES sc_bot_rewards(id),
 PRIMARY KEY(room,person), CHECK(person<>owner_id)
);
CREATE INDEX IF NOT EXISTS sc_bot_progress ON sc_bot_joins(room,owner_id) WHERE present AND reward IS NULL;
CREATE TABLE IF NOT EXISTS sc_bot_updates(
 id bigint PRIMARY KEY, received_at timestamptz DEFAULT now()
);
-- Only the first membership event can assign an inviter. Later events never move credit.
CREATE OR REPLACE FUNCTION sc_bot_join(g bigint,u bigint,link_used text,joined boolean,ts bigint,ev bigint)
RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE inviter bigint;
BEGIN
 IF joined THEN
  SELECT owner_id INTO inviter FROM sc_bot_links WHERE room=g AND link=link_used AND owner_id<>u;
 END IF;
 INSERT INTO sc_bot_joins(room,person,owner_id,present,event_at,event_id)
 VALUES(g,u,inviter,joined,ts,ev)
 ON CONFLICT(room,person) DO UPDATE SET present=excluded.present,event_at=ts,event_id=ev
 WHERE (sc_bot_joins.event_at,sc_bot_joins.event_id)<(ts,ev);
 RETURN FOUND;
END $$;
-- A retry after an interrupted DM returns the same unclaimed code.
CREATE OR REPLACE FUNCTION sc_bot_issue(g bigint,u bigint,ev bigint,seed uuid,h text)
RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE n int; pending uuid; people bigint[];
BEGIN
 PERFORM 1 FROM sc_bot_links WHERE room=g AND owner_id=u FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT id INTO pending FROM sc_bot_rewards WHERE room=g AND owner_id=u AND claimed_at IS NULL FOR UPDATE;
 IF FOUND THEN RETURN pending; END IF;
 IF EXISTS(SELECT 1 FROM sc_bot_rewards WHERE room=g AND request_id=ev) THEN RETURN NULL; END IF;
 SELECT target INTO n FROM sc_bot_config WHERE enabled AND referrals FOR SHARE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT array_agg(person) INTO people FROM
 (SELECT person FROM sc_bot_joins WHERE room=g AND owner_id=u AND present AND reward IS NULL
 ORDER BY event_at,person LIMIT n FOR UPDATE) eligible;
 IF coalesce(cardinality(people),0)<n THEN RETURN NULL; END IF;
 INSERT INTO sc_bot_rewards(id,room,owner_id,request_id,digest,cost) VALUES(seed,g,u,ev,h,n);
 UPDATE sc_bot_joins SET reward=seed WHERE room=g AND person=ANY(people);
 RETURN seed;
END $$;
-- Null password means authenticated renewal only. Never modify an existing password.
CREATE OR REPLACE FUNCTION sc_bot_claim(h text,account text,new_hash text)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE rid uuid; until_at timestamptz; free_slot int;
BEGIN
 SELECT id INTO rid FROM sc_bot_rewards WHERE digest=h AND claimed_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RETURN 'invalid'; END IF;
 IF new_hash IS NULL THEN
  SELECT membership_expires_at INTO until_at FROM sc_members WHERE username=account AND slot IS NOT NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN 'login'; END IF;
  IF until_at IS NULL THEN RETURN 'permanent'; END IF;
  until_at:=greatest(now(),until_at)+interval '168 hours';
  UPDATE sc_members SET membership_expires_at=until_at WHERE username=account;
 ELSE
  LOCK TABLE sc_members IN SHARE ROW EXCLUSIVE MODE;
  IF EXISTS(SELECT 1 FROM sc_members WHERE username=account) THEN RETURN 'exists'; END IF;
  SELECT i INTO free_slot FROM generate_series(1,10) i
   WHERE NOT EXISTS(SELECT 1 FROM sc_members WHERE slot=i)
   AND NOT EXISTS(SELECT 1 FROM sc_doku_orders WHERE reserved_slot=i) ORDER BY i LIMIT 1;
  IF free_slot IS NULL THEN RETURN 'full'; END IF;
  until_at:=now()+interval '168 hours';
  INSERT INTO sc_members(username,password_hash,slot,membership_plan,membership_expires_at)
   VALUES(account,new_hash,free_slot,'referral',until_at);
 END IF;
 UPDATE sc_bot_rewards SET claimed_at=now(),claimed_by=account WHERE id=rid;
 RETURN until_at::text;
END $$;
COMMIT;
