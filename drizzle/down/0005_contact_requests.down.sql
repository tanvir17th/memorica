-- Reverts 0005_contact_requests. Contact emails are removed first, because the old kind
-- check only allows the admin's own emails.
DELETE FROM "email_outbox" WHERE "kind" in ('contact_notification', 'contact_confirmation');
--> statement-breakpoint
ALTER TABLE "email_outbox" DROP CONSTRAINT IF EXISTS "email_outbox_kind_check";
--> statement-breakpoint
ALTER TABLE "email_outbox" ADD CONSTRAINT "email_outbox_kind_check" CHECK ("email_outbox"."kind" in ('password_reset', 'invite', 'security_alert'));
--> statement-breakpoint
DROP INDEX IF EXISTS "email_outbox_submission_idx";
--> statement-breakpoint
DROP INDEX IF EXISTS "email_outbox_pending_idx";
--> statement-breakpoint
DROP INDEX IF EXISTS "contact_submissions_email_idx";
--> statement-breakpoint
DROP INDEX IF EXISTS "contact_submissions_ip_idx";
--> statement-breakpoint
ALTER TABLE "email_outbox" DROP CONSTRAINT IF EXISTS "email_outbox_submission_id_contact_submissions_id_fk";
--> statement-breakpoint
ALTER TABLE "email_outbox" DROP COLUMN IF EXISTS "provider_id";
--> statement-breakpoint
ALTER TABLE "email_outbox" DROP COLUMN IF EXISTS "last_attempt_at";
--> statement-breakpoint
ALTER TABLE "email_outbox" DROP COLUMN IF EXISTS "next_attempt_at";
--> statement-breakpoint
ALTER TABLE "email_outbox" DROP COLUMN IF EXISTS "attempts";
--> statement-breakpoint
ALTER TABLE "email_outbox" DROP COLUMN IF EXISTS "submission_id";
--> statement-breakpoint
ALTER TABLE "email_outbox" DROP COLUMN IF EXISTS "reply_to";
