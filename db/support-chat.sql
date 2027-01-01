-- Run in Neon before deploying the support update. Safe to run again.
BEGIN;
ALTER TABLE sc_predictions ALTER COLUMN audience SET DEFAULT 'member';
CREATE TABLE IF NOT EXISTS sc_support_messages (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 username text NOT NULL REFERENCES sc_members(username) ON DELETE CASCADE,
 sender text NOT NULL CHECK (sender IN ('admin','member')),
 body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 3000),
 image bytea CHECK (octet_length(image) BETWEEN 4 AND 2097152),
 created_at timestamptz NOT NULL DEFAULT now(),
 read_at timestamptz,
 CHECK (char_length(trim(body)) > 0 OR image IS NOT NULL)
);
ALTER TABLE sc_support_messages DROP CONSTRAINT IF EXISTS sc_support_messages_image_check,
 ADD CONSTRAINT sc_support_messages_image_check CHECK (octet_length(image) BETWEEN 4 AND 2097152);
CREATE INDEX IF NOT EXISTS sc_support_thread ON sc_support_messages(username,id DESC);
CREATE INDEX IF NOT EXISTS sc_support_unread ON sc_support_messages(username,sender,id) WHERE read_at IS NULL;
CREATE INDEX IF NOT EXISTS sc_support_recent ON sc_support_messages(username,sender,created_at DESC);
COMMIT;
