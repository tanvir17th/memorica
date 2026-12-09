/**
 * Idempotent seed: fills gaps, never overwrites. Safe to run against a live
 * database after admins have edited content.
 *
 * Requires media_assets rows for every legacy image (`npm run assets:upload`).
 */
import { and, count, eq, inArray } from "drizzle-orm";
import { legacyPublicId, type LegacyAsset } from "@/lib/legacy-assets";
import type { Database } from "./index";
import {
  eventCards,
  eventCategories,
  eventMedia,
  galleryItems,
  mediaAssets,
  pageSeo,
  STATIC_PAGE_KEYS,
} from "./schema";
import { categorySeeds, gallerySeeds, pageSeoSeeds, spotlightEventSeed } from "./seed-data";

export interface SeedReport {
  categoriesInserted: number;
  spotlightEventCreated: boolean;
  galleryItemsInserted: number;
  pageSeoInserted: number;
}

export async function seedDatabase(db: Database, log: (msg: string) => void = console.log): Promise<SeedReport> {
  // ── Resolve every legacy image the seed needs to a media_assets.id ──────
  const needed = new Set<LegacyAsset>([
    ...categorySeeds.map((c) => c.cover),
    spotlightEventSeed.cover,
    ...spotlightEventSeed.media.map((m) => m.src),
    ...gallerySeeds.map((g) => g.src),
  ]);
  const publicIds = [...needed].map(legacyPublicId);
  const rows = await db
    .select({ id: mediaAssets.id, publicId: mediaAssets.cloudinaryPublicId })
    .from(mediaAssets)
    .where(inArray(mediaAssets.cloudinaryPublicId, publicIds));
  const assetIdByPublicId = new Map(rows.map((r) => [r.publicId, r.id]));
  const missing = publicIds.filter((p) => !assetIdByPublicId.has(p));
  if (missing.length > 0) {
    throw new Error(
      `${missing.length} legacy asset(s) are not in media_assets — run \`npm run assets:upload\` first.\n` +
        missing.map((m) => `  - ${m}`).join("\n"),
    );
  }
  const asset = (src: LegacyAsset) => assetIdByPublicId.get(legacyPublicId(src))!;

  return db.transaction(async (tx) => {
    // ── Categories ────────────────────────────────────────────────────────
    const insertedCategories = await tx
      .insert(eventCategories)
      .values(
        categorySeeds.map((c, i) => ({
          slug: c.slug,
          name: c.name,
          heading: c.heading,
          description: c.description,
          coveredItems: c.coveredItems,
          cardTags: c.cardTags,
          coverAssetId: asset(c.cover),
          displayOrder: i,
        })),
      )
      .onConflictDoNothing({ target: eventCategories.slug })
      .returning({ id: eventCategories.id });
    log(`categories: ${insertedCategories.length} inserted, ${categorySeeds.length - insertedCategories.length} already present`);

    const categories = await tx.select({ id: eventCategories.id, slug: eventCategories.slug }).from(eventCategories);
    const categoryId = new Map(categories.map((c) => [c.slug, c.id]));
    const requireCategory = (slug: string) => {
      const found = categoryId.get(slug);
      if (!found) throw new Error(`Category "${slug}" missing`);
      return found;
    };

    // ── Wedding spotlight event ───────────────────────────────────────────
    const spotlightCategoryId = requireCategory(spotlightEventSeed.categorySlug);
    const [existingSpotlight] = await tx
      .select({ id: eventCards.id })
      .from(eventCards)
      .where(and(eq(eventCards.categoryId, spotlightCategoryId), eq(eventCards.slug, spotlightEventSeed.slug)));
    let spotlightEventCreated = false;
    if (!existingSpotlight) {
      const [event] = await tx
        .insert(eventCards)
        .values({
          categoryId: spotlightCategoryId,
          slug: spotlightEventSeed.slug,
          title: spotlightEventSeed.title,
          summary: spotlightEventSeed.summary,
          coverAssetId: asset(spotlightEventSeed.cover),
          isFeatured: true,
          isWeddingSpotlight: true,
          status: "published",
          publishedAt: new Date(),
        })
        .returning({ id: eventCards.id });
      await tx.insert(eventMedia).values(
        spotlightEventSeed.media.map((m, i) => ({
          eventCardId: event!.id,
          assetId: asset(m.src),
          caption: m.caption,
          displayOrder: i,
        })),
      );
      spotlightEventCreated = true;
    }
    log(`spotlight event: ${spotlightEventCreated ? "created" : "already present"}`);

    // ── Gallery (only when empty — items have no natural key) ─────────────
    const [{ value: galleryCount } = { value: 0 }] = await tx.select({ value: count() }).from(galleryItems);
    let galleryItemsInserted = 0;
    if (galleryCount === 0) {
      const inserted = await tx
        .insert(galleryItems)
        .values(
          gallerySeeds.map((g, i) => ({
            assetId: asset(g.src),
            categoryId: g.category ? requireCategory(g.category) : null,
            title: g.title,
            layout: g.layout ?? "standard",
            status: "published" as const,
            displayOrder: i,
          })),
        )
        .returning({ id: galleryItems.id });
      galleryItemsInserted = inserted.length;
    }
    log(`gallery: ${galleryItemsInserted} inserted${galleryItemsInserted === 0 ? " (table not empty, skipped)" : ""}`);

    // ── Static page SEO ───────────────────────────────────────────────────
    const insertedSeo = await tx
      .insert(pageSeo)
      .values(STATIC_PAGE_KEYS.map((key) => ({ pageKey: key, ...pageSeoSeeds[key] })))
      .onConflictDoNothing({ target: pageSeo.pageKey })
      .returning({ id: pageSeo.id });
    log(`page_seo: ${insertedSeo.length} inserted`);

    return {
      categoriesInserted: insertedCategories.length,
      spotlightEventCreated,
      galleryItemsInserted,
      pageSeoInserted: insertedSeo.length,
    };
  });
}
