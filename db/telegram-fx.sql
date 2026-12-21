-- Jalankan di Neon production setelah orlena.sql. Aman dijalankan ulang.
BEGIN;
CREATE TABLE IF NOT EXISTS sc_telegram_delivery (
  destination bigint NOT NULL,
  delivery_key text NOT NULL,
  state text NOT NULL DEFAULT 'sending' CHECK(state IN ('sending','sent','rejected','unknown')),
  attempts integer NOT NULL DEFAULT 1,
  touched_at timestamptz NOT NULL DEFAULT now(),
  message_id bigint,
  PRIMARY KEY(destination,delivery_key)
);
COMMIT;
