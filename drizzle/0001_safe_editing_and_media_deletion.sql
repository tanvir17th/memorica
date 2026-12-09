CREATE TYPE "public"."revision_reason" AS ENUM('publish', 'publish_changes', 'restore');--> statement-breakpoint
CREATE TABLE "event_drafts" (
	"event_card_id" uuid PRIMARY KEY NOT NULL,
	"snapshot" jsonb NOT NULL,
	"restored_from" uuid,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_card_id" uuid NOT NULL,
	"snapshot" jsonb NOT NULL,
	"reason" "revision_reason" NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_slug_redirects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category_slug" varchar(100) NOT NULL,
	"slug" varchar(255) NOT NULL,
	"event_card_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media_deletion_failures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cloudinary_public_id" varchar(255) NOT NULL,
	"media_type" "media_type" NOT NULL,
	"error" text,
	"attempts" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "media_deletion_failures_cloudinary_public_id_unique" UNIQUE("cloudinary_public_id")
);
--> statement-breakpoint
ALTER TABLE "event_cards" DROP CONSTRAINT "event_cards_cover_asset_id_media_assets_id_fk";
--> statement-breakpoint
ALTER TABLE "event_categories" DROP CONSTRAINT "event_categories_cover_asset_id_media_assets_id_fk";
--> statement-breakpoint
ALTER TABLE "page_seo" DROP CONSTRAINT "page_seo_og_image_asset_id_media_assets_id_fk";
--> statement-breakpoint
ALTER TABLE "event_drafts" ADD CONSTRAINT "event_drafts_event_card_id_event_cards_id_fk" FOREIGN KEY ("event_card_id") REFERENCES "public"."event_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_drafts" ADD CONSTRAINT "event_drafts_updated_by_admins_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_revisions" ADD CONSTRAINT "event_revisions_event_card_id_event_cards_id_fk" FOREIGN KEY ("event_card_id") REFERENCES "public"."event_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_revisions" ADD CONSTRAINT "event_revisions_created_by_admins_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_slug_redirects" ADD CONSTRAINT "event_slug_redirects_event_card_id_event_cards_id_fk" FOREIGN KEY ("event_card_id") REFERENCES "public"."event_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_revisions_event_time_idx" ON "event_revisions" USING btree ("event_card_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "event_slug_redirects_path_uq" ON "event_slug_redirects" USING btree ("category_slug","slug");--> statement-breakpoint
ALTER TABLE "event_cards" ADD CONSTRAINT "event_cards_cover_asset_id_media_assets_id_fk" FOREIGN KEY ("cover_asset_id") REFERENCES "public"."media_assets"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_categories" ADD CONSTRAINT "event_categories_cover_asset_id_media_assets_id_fk" FOREIGN KEY ("cover_asset_id") REFERENCES "public"."media_assets"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_seo" ADD CONSTRAINT "page_seo_og_image_asset_id_media_assets_id_fk" FOREIGN KEY ("og_image_asset_id") REFERENCES "public"."media_assets"("id") ON DELETE restrict ON UPDATE no action;