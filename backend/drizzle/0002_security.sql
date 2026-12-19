CREATE SCHEMA IF NOT EXISTS private;
--> statement-breakpoint
CREATE TABLE private.amatak_sessions (
  sid uuid PRIMARY KEY,
  user_id text NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  refresh_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  expires_at timestamptz NOT NULL,
  otp_step bigint,
  UNIQUE(user_id, otp_step)
);
--> statement-breakpoint
CREATE INDEX amatak_sessions_expiry ON private.amatak_sessions(expires_at);
--> statement-breakpoint
CREATE TABLE private.payment_events (
  event_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL,
  reference_id text NOT NULL,
  store_id text NOT NULL,
  previous_status text,
  current_status text NOT NULL
);
--> statement-breakpoint
REVOKE ALL ON private.amatak_sessions, private.payment_events FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION private.record_payment_event() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  field text := TG_ARGV[0];
  prior text := to_jsonb(OLD)->>field;
  current_value text := to_jsonb(NEW)->>field;
BEGIN
  IF current_value IS DISTINCT FROM prior THEN
    INSERT INTO private.payment_events(source,reference_id,store_id,previous_status,current_status)
    VALUES(TG_TABLE_NAME, NEW.id, NEW.store_id, prior, current_value);
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER record_order_payment AFTER INSERT OR UPDATE OF payment_status ON public.orders
FOR EACH ROW EXECUTE FUNCTION private.record_payment_event('payment_status');
--> statement-breakpoint
CREATE TRIGGER record_subscription_payment AFTER INSERT OR UPDATE OF status ON public.subscription_payments
FOR EACH ROW EXECUTE FUNCTION private.record_payment_event('status');
