-- Sprint 5: media library. Uploads keep their original file name (search)
-- and the reason when processing fails. Additive only.
ALTER TABLE "media_assets" ADD COLUMN "original_name" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "failure_reason" text;--> statement-breakpoint
CREATE INDEX "media_assets_created_idx" ON "media_assets" USING btree ("created_at");--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_original_name_len" CHECK ("media_assets"."original_name" is null or char_length("media_assets"."original_name") <= 200);