DO $$
DECLARE
  target text;
  principal text;
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='amatak_runtime') THEN
    CREATE ROLE amatak_runtime NOLOGIN NOINHERIT NOBYPASSRLS;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='amatak_runtime' AND (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb)) THEN
    RAISE EXCEPTION 'Unexpected runtime privileges';
  END IF;
  GRANT USAGE ON SCHEMA public,private TO amatak_runtime;
  FOREACH target IN ARRAY ARRAY[
    'public.users','public.user_addresses','public.user_favorites','public.stores','public.categories',
    'public.products','public.promo_codes','public.orders','public.order_items','public.subscription_plans',
    'public.subscription_payments','public.telegram_sessions','private.amatak_sessions','private.payment_events'
  ] LOOP
    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY',target);
    EXECUTE format('REVOKE ALL ON TABLE %s FROM PUBLIC',target);
    FOREACH principal IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF EXISTS(SELECT FROM pg_roles WHERE rolname=principal) THEN
        EXECUTE format('REVOKE ALL ON TABLE %s FROM %I',target,principal);
      END IF;
    END LOOP;
    IF target <> 'private.payment_events' THEN
      EXECUTE format('GRANT SELECT,INSERT,UPDATE ON TABLE %s TO amatak_runtime',target);
      IF target IN ('public.categories','public.products','public.promo_codes','public.subscription_plans','public.telegram_sessions','public.user_addresses','public.user_favorites') THEN
        EXECUTE format('GRANT DELETE ON TABLE %s TO amatak_runtime',target);
      END IF;
      EXECUTE format('CREATE POLICY backend_access ON %s TO amatak_runtime USING (true) WITH CHECK (true)',target);
    END IF;
  END LOOP;
  REVOKE ALL ON FUNCTION private.record_payment_event() FROM PUBLIC;
END $$;
