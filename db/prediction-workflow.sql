BEGIN;

ALTER TABLE sc_predictions
  ADD COLUMN IF NOT EXISTS reveal_at timestamptz,
  ADD COLUMN IF NOT EXISTS bias text CHECK (bias IN ('usd_up','usd_down','mixed')),
  ADD COLUMN IF NOT EXISTS verdict text CHECK (verdict IN ('valid','failed')),
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

UPDATE sc_predictions SET reveal_at=release_at WHERE reveal_at IS NULL AND bias IS NOT NULL;
CREATE INDEX IF NOT EXISTS sc_predictions_public_latest ON sc_predictions(id DESC) WHERE audience='public';

COMMIT;
