CREATE TABLE IF NOT EXISTS private.purchase_chats (
  admin_id text PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  chat_id text CHECK (chat_id ~ '^[1-9][0-9]{0,18}$'),
  connected_at timestamptz,
  challenge text UNIQUE,
  valid_until timestamptz,
  pending_chat text,
  confirmation text,
  attempts integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS private.purchase_alerts (
  admin_id text REFERENCES private.purchase_chats(admin_id) ON DELETE CASCADE,
  payment_id text REFERENCES public.subscription_payments(id) ON DELETE CASCADE,
  retry_at timestamptz NOT NULL,
  sent_at timestamptz,
  PRIMARY KEY(admin_id, payment_id)
);
--> statement-breakpoint
REVOKE ALL ON private.purchase_chats, private.purchase_alerts FROM PUBLIC;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='amatak_runtime') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON private.purchase_chats, private.purchase_alerts TO amatak_runtime;
  END IF;
END $$;
