CREATE TABLE private.translation_cache (
  user_id text NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  fingerprint text NOT NULL,
  translation text NOT NULL,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (user_id, fingerprint)
);
CREATE INDEX translation_expiry ON private.translation_cache(expires_at);
ALTER TABLE private.translation_cache ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.translation_cache FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON private.translation_cache TO amatak_runtime;
CREATE POLICY translation_backend ON private.translation_cache TO amatak_runtime USING (true) WITH CHECK (true);
