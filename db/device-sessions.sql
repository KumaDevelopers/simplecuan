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
