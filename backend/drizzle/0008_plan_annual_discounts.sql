ALTER TABLE public.subscription_plans
ADD COLUMN annual_discount_percentage double precision NOT NULL DEFAULT 0;

UPDATE public.subscription_plans
SET annual_discount_percentage = CASE
  WHEN name = 'Premium' THEN 30
  WHEN name = 'Pro' THEN 20
  ELSE 0
END;
