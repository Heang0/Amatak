CREATE TABLE IF NOT EXISTS private.store_telegram_identities (
    store_id text NOT NULL REFERENCES public.stores(id) ON DELETE RESTRICT,
    telegram_id text NOT NULL,
    bot_id text NOT NULL,
    user_id text NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (store_id, telegram_id)
);
--> statement-breakpoint
ALTER TABLE private.store_telegram_identities ENABLE ROW LEVEL SECURITY;


--> statement-breakpoint
REVOKE ALL ON TABLE private.store_telegram_identities FROM PUBLIC;
--> statement-breakpoint
DO $$
DECLARE
    principal text;
BEGIN
    FOREACH principal IN ARRAY ARRAY['anon','authenticated'] LOOP
        IF EXISTS (SELECT FROM pg_roles WHERE rolname=principal) THEN
            EXECUTE format(
                'REVOKE ALL ON TABLE private.store_telegram_identities FROM %I',
                principal
            );
        END IF;
    END LOOP;
END $$;
--> statement-breakpoint
REVOKE ALL ON TABLE private.store_telegram_identities FROM amatak_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE private.store_telegram_identities TO amatak_runtime;
--> statement-breakpoint
CREATE POLICY backend_access ON private.store_telegram_identities
TO amatak_runtime
USING (true)
WITH CHECK (true);
