-- Reverts 0003_admin_panel. Invited admins (no password yet) are removed first, because
-- the old status check only allows active/disabled.
DELETE FROM "admin_users" WHERE "status" = 'invited';
--> statement-breakpoint
ALTER TABLE "admin_users" DROP CONSTRAINT IF EXISTS "admin_users_status_check";
--> statement-breakpoint
ALTER TABLE "admin_users" ADD CONSTRAINT "admin_users_status_check" CHECK ("admin_users"."status" in ('active', 'disabled'));
--> statement-breakpoint
ALTER TABLE "admin_users" DROP COLUMN IF EXISTS "last_login_at";
--> statement-breakpoint
ALTER TABLE "admin_two_factors" DROP COLUMN IF EXISTS "last_used_step";
--> statement-breakpoint
ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "version";
--> statement-breakpoint
ALTER TABLE "media_assets" DROP COLUMN IF EXISTS "previous_files";
--> statement-breakpoint
DROP TABLE IF EXISTS "preview_tokens";
--> statement-breakpoint
DROP TABLE IF EXISTS "email_outbox";
