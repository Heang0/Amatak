ALTER TABLE private.purchase_chats ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE private.purchase_alerts ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DO $$
DECLARE
  principal text;
BEGIN
  FOREACH principal IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = principal) THEN
      EXECUTE format('REVOKE ALL ON private.purchase_chats, private.purchase_alerts FROM %I', principal);
    END IF;
  END LOOP;
END $$;
--> statement-breakpoint
CREATE POLICY backend_access ON private.purchase_chats
  TO amatak_runtime USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY backend_access ON private.purchase_alerts
  TO amatak_runtime USING (true) WITH CHECK (true);
