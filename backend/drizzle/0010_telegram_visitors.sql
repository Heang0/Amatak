CREATE TABLE private.store_telegram_visitors (
    id text PRIMARY KEY,
    store_id text NOT NULL
        REFERENCES public.stores(id) ON DELETE CASCADE,
    telegram_id text NOT NULL,
    first_name text NOT NULL DEFAULT '',
    last_name text NOT NULL DEFAULT '',
    username text,
    first_source text NOT NULL
        CHECK (first_source IN ('bot_start', 'mini_app')),
    first_seen_at timestamptz NOT NULL DEFAULT now(),
    last_seen_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT store_telegram_visitors_unique
        UNIQUE (store_id, telegram_id)
);
--> statement-breakpoint

CREATE INDEX store_telegram_visitors_seen_idx
ON private.store_telegram_visitors
(store_id, last_seen_at DESC);
--> statement-breakpoint

ALTER TABLE private.store_telegram_visitors
ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

REVOKE ALL ON private.store_telegram_visitors
FROM PUBLIC, anon, authenticated;
--> statement-breakpoint

GRANT SELECT, INSERT, UPDATE, DELETE
ON private.store_telegram_visitors
TO amatak_runtime;
--> statement-breakpoint

CREATE POLICY backend_access
ON private.store_telegram_visitors
TO amatak_runtime
USING (true)
WITH CHECK (true);
