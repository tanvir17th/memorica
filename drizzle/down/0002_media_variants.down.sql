-- Reverts 0002_media_variants.
ALTER TABLE "media_assets" DROP CONSTRAINT IF EXISTS "media_assets_variants_cloudinary";
--> statement-breakpoint
ALTER TABLE "media_assets" DROP COLUMN IF EXISTS "variants";
