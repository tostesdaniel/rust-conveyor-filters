ALTER TABLE "paynow_customers" RENAME COLUMN "clerk_user_id" TO "user_id";--> statement-breakpoint
ALTER TABLE "subscriptions" RENAME COLUMN "clerk_user_id" TO "user_id";--> statement-breakpoint
ALTER INDEX "subscriptions_clerk_user_idx" RENAME TO "subscriptions_user_idx";
