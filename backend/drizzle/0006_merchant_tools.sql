ALTER TABLE public.categories ADD COLUMN position integer NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE private.stock_changes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  store_id text NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  product_id text NOT NULL,
  title text NOT NULL,
  old_stock integer NOT NULL,
  new_stock integer NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX stock_changes_store ON private.stock_changes(store_id, id DESC);
ALTER TABLE private.stock_changes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.stock_changes FROM PUBLIC;
GRANT SELECT ON private.stock_changes TO amatak_runtime;
CREATE POLICY read_changes ON private.stock_changes FOR SELECT TO amatak_runtime USING (true);
--> statement-breakpoint
CREATE FUNCTION private.record_stock_change() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  INSERT INTO private.stock_changes(store_id,product_id,title,old_stock,new_stock)
  VALUES (NEW.store_id, NEW.id, NEW.title, OLD.stock, NEW.stock);
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.record_stock_change() FROM PUBLIC;
CREATE TRIGGER product_stock_change AFTER UPDATE OF stock ON public.products
FOR EACH ROW WHEN (OLD.stock IS DISTINCT FROM NEW.stock)
EXECUTE FUNCTION private.record_stock_change();
