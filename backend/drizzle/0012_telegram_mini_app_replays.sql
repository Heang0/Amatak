CREATE SCHEMA IF NOT EXISTS private;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS private.telegram_mini_app_replays (
    signature_hash text PRIMARY KEY,
    expires_at timestamptz NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS telegram_mini_app_replays_expiry_idx
ON private.telegram_mini_app_replays (expires_at);
--> statement-breakpoint
ALTER TABLE private.telegram_mini_app_replays ENABLE ROW LEVEL SECURITY;


--> statement-breakpoint
REVOKE ALL ON TABLE private.telegram_mini_app_replays FROM PUBLIC;
--> statement-breakpoint
DO $$
DECLARE
    principal text;
BEGIN
    FOREACH principal IN ARRAY ARRAY['anon','authenticated'] LOOP
        IF EXISTS (SELECT FROM pg_roles WHERE rolname=principal) THEN
            EXECUTE format(
                'REVOKE ALL ON TABLE private.telegram_mini_app_replays FROM %I',
                principal
            );
        END IF;
    END LOOP;
END $$;
--> statement-breakpoint
REVOKE ALL ON TABLE private.telegram_mini_app_replays FROM amatak_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE private.telegram_mini_app_replays TO amatak_runtime;
--> statement-breakpoint
CREATE POLICY backend_access ON private.telegram_mini_app_replays
TO amatak_runtime
USING (true)
WITH CHECK (true);
