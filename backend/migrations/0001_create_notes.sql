CREATE TABLE IF NOT EXISTS notes (
  id uuid PRIMARY KEY,
  text varchar(500) NOT NULL CHECK (length(btrim(text)) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
