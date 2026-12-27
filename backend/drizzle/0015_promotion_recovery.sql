ALTER TABLE "orders" ADD COLUMN "promo_claim_id" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "payment_check_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "orders_payment_check_idx" ON "orders" USING btree ("payment_status","payment_check_at");