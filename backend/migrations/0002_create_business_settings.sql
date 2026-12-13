CREATE TABLE IF NOT EXISTS business_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  profile jsonb NOT NULL CHECK (jsonb_typeof(profile) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
