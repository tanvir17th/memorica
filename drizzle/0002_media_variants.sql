-- Sprint 4: Cloudinary IDs of the larger legacy copies (xl/), which are uploaded as their own files.
ALTER TABLE "media_assets" ADD COLUMN "variants" jsonb;--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_variants_cloudinary" CHECK ("media_assets"."variants" is null or "media_assets"."provider" = 'cloudinary');