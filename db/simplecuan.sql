
CREATE TABLE IF NOT EXISTS sc_predictions (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 title text NOT NULL, analysis text NOT NULL, release_at timestamptz NOT NULL
);
