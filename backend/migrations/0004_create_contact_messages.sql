CREATE TABLE IF NOT EXISTS contact_messages (
  id uuid PRIMARY KEY,
  name varchar(120) NOT NULL CHECK (length(btrim(name)) > 0),
  email varchar(254) NOT NULL DEFAULT '',
  phone varchar(40) NOT NULL DEFAULT '',
  message varchar(2000) NOT NULL CHECK (length(btrim(message)) > 0),
  status varchar(20) NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS contact_messages_created_at_idx ON contact_messages (created_at DESC, id DESC);
