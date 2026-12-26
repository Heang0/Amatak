ALTER TABLE "orders" ADD COLUMN "inventory_state" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "inventory_deductions" jsonb;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "reservation_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "inventory_reserved_at" timestamp with time zone;
