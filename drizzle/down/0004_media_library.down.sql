-- Reverts 0004_media_library.
ALTER TABLE "media_assets" DROP CONSTRAINT IF EXISTS "media_assets_original_name_len";
DROP INDEX IF EXISTS "media_assets_created_idx";
ALTER TABLE "media_assets" DROP COLUMN IF EXISTS "failure_reason";
ALTER TABLE "media_assets" DROP COLUMN IF EXISTS "original_name";
