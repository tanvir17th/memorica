import "server-only";

import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import {
  eventCards,
  eventCategories,
  eventMedia,
  galleryItems,
  mediaAssets,
  pageSeo,
  type StaticPageKey,
} from "@/db/schema";

/**
 * Read model for the public site. Every function is cached with "use cache"
 * and tagged; CMS mutations (Phase 4) call revalidateTag on the same tags:
 *
 *   categories  — any category edit
 *   events      — any event create/update/publish/delete
 *   gallery     — any gallery change
 *   seo         — any page_seo change
 *
 * Results are plain serialisable objects (dates as ISO strings).
 */
export const TAGS = { categories: "categories", events: "events", gallery: "gallery", seo: "seo" } as const;

// ─── DTOs ────────────────────────────────────────────────────────────────────

export interface Media {
  type: "image" | "video";
  publicId: string;
  width: number | null;
  height: number | null;
  alt: string;
}

export interface Category {
  slug: string;
  name: string;
  heading: string;
  description: string | null;
  coveredItems: string[];
  cardTags: string[];
  cover: Media | null;
}

export interface EventSummary {
  slug: string;
  categorySlug: string;
  categoryName: string;
  title: string;
  summary: string | null;
  eventDate: string | null;
  location: string | null;
  cover: Media | null;
}

export interface EventDetail extends EventSummary {
  content: string | null;
  publishedAt: string | null;
  updatedAt: string;
  media: (Media & { caption: string | null })[];
}

export interface GalleryEntry {
  id: string;
  title: string;
  caption: string | null;
  layout: "standard" | "wide" | "large";
  /** Filter key: category slug, or "behind-the-scenes". */
  filter: string;
  filterLabel: string;
  eventHref: string | null;
  media: Media;
}

export interface Seo {
  metaTitle: string | null;
  metaDescription: string | null;
}

export const BEHIND_THE_SCENES = { slug: "behind-the-scenes", label: "Behind the Scenes" } as const;

// ─── Helpers ─────────────────────────────────────────────────────────────────

type AssetRow = typeof mediaAssets.$inferSelect;

function toMedia(asset: AssetRow | null | undefined, fallbackAlt: string, altOverride?: string | null): Media | null {
  if (!asset) return null;
  return {
    type: asset.mediaType,
    publicId: asset.cloudinaryPublicId,
    width: asset.width,
    height: asset.height,
    alt: altOverride || asset.altText || fallbackAlt,
  };
}

const published = eq(eventCards.status, "published");

// ─── Categories ──────────────────────────────────────────────────────────────

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.categories);

  const rows = await db.query.eventCategories.findMany({
    orderBy: [asc(eventCategories.displayOrder), asc(eventCategories.name)],
    with: { cover: true },
  });
  return rows.map((c) => ({
    slug: c.slug,
    name: c.name,
    heading: c.heading,
    description: c.description,
    coveredItems: c.coveredItems,
    cardTags: c.cardTags,
    cover: toMedia(c.cover, `${c.heading} by Memorica`),
  }));
}

export async function getCategory(slug: string): Promise<Category | null> {
  return (await getCategories()).find((c) => c.slug === slug) ?? null;
}

// ─── Events ──────────────────────────────────────────────────────────────────

const summaryColumns = {
  slug: eventCards.slug,
  title: eventCards.title,
  summary: eventCards.summary,
  eventDate: eventCards.eventDate,
  location: eventCards.location,
  categorySlug: eventCategories.slug,
  categoryName: eventCategories.heading,
  cover: mediaAssets,
};

type SummaryRow = {
  slug: string;
  title: string;
  summary: string | null;
  eventDate: string | null;
  location: string | null;
  categorySlug: string;
  categoryName: string;
  cover: AssetRow | null;
};

const toSummary = (r: SummaryRow): EventSummary => ({
  slug: r.slug,
  title: r.title,
  summary: r.summary,
  eventDate: r.eventDate,
  location: r.location,
  categorySlug: r.categorySlug,
  categoryName: r.categoryName,
  cover: toMedia(r.cover, r.title),
});

/** Published events, newest event date first; optionally for one category. */
export async function getPublishedEvents(categorySlug?: string): Promise<EventSummary[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.events, TAGS.categories);

  const rows = await db
    .select(summaryColumns)
    .from(eventCards)
    .innerJoin(eventCategories, eq(eventCards.categoryId, eventCategories.id))
    .leftJoin(mediaAssets, eq(eventCards.coverAssetId, mediaAssets.id))
    .where(categorySlug ? and(published, eq(eventCategories.slug, categorySlug)) : published)
    .orderBy(asc(eventCards.displayOrder), sql`${eventCards.eventDate} DESC NULLS LAST`, desc(eventCards.publishedAt));
  return rows.map(toSummary);
}

/** Every published (category, slug) pair, for generateStaticParams and the sitemap. */
export async function getPublishedEventParams(): Promise<{ category: string; slug: string }[]> {
  return (await getPublishedEvents()).map((e) => ({ category: e.categorySlug, slug: e.slug }));
}

export async function getEvent(categorySlug: string, slug: string): Promise<EventDetail | null> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.events, TAGS.categories);

  const [row] = await db
    .select({
      ...summaryColumns,
      id: eventCards.id,
      content: eventCards.content,
      publishedAt: eventCards.publishedAt,
      updatedAt: eventCards.updatedAt,
    })
    .from(eventCards)
    .innerJoin(eventCategories, eq(eventCards.categoryId, eventCategories.id))
    .leftJoin(mediaAssets, eq(eventCards.coverAssetId, mediaAssets.id))
    .where(and(published, eq(eventCategories.slug, categorySlug), eq(eventCards.slug, slug)));
  if (!row) return null;

  const media = await db
    .select({ caption: eventMedia.caption, altText: eventMedia.altText, asset: mediaAssets })
    .from(eventMedia)
    .innerJoin(mediaAssets, eq(eventMedia.assetId, mediaAssets.id))
    .where(eq(eventMedia.eventCardId, row.id))
    .orderBy(asc(eventMedia.displayOrder));

  return {
    ...toSummary(row),
    content: row.content,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
    media: media.map((m) => ({
      ...toMedia(m.asset, m.caption ?? row.title, m.altText)!,
      caption: m.caption,
    })),
  };
}

/** The published event flagged as the Wedding Spotlight (D-08), newest first. */
export async function getWeddingSpotlight(): Promise<EventDetail | null> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.events, TAGS.categories);

  const [row] = await db
    .select({ slug: eventCards.slug, category: eventCategories.slug })
    .from(eventCards)
    .innerJoin(eventCategories, eq(eventCards.categoryId, eventCategories.id))
    .where(and(published, eq(eventCards.isWeddingSpotlight, true)))
    .orderBy(desc(eventCards.publishedAt))
    .limit(1);
  return row ? getEvent(row.category, row.slug) : null;
}

// ─── Gallery ─────────────────────────────────────────────────────────────────

export async function getGallery(): Promise<GalleryEntry[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.gallery, TAGS.events, TAGS.categories);

  const rows = await db
    .select({
      id: galleryItems.id,
      title: galleryItems.title,
      caption: galleryItems.caption,
      altText: galleryItems.altText,
      layout: galleryItems.layout,
      asset: mediaAssets,
      categorySlug: eventCategories.slug,
      categoryName: eventCategories.name,
      eventSlug: eventCards.slug,
      eventStatus: eventCards.status,
    })
    .from(galleryItems)
    .innerJoin(mediaAssets, eq(galleryItems.assetId, mediaAssets.id))
    .leftJoin(eventCategories, eq(galleryItems.categoryId, eventCategories.id))
    .leftJoin(eventCards, eq(galleryItems.eventCardId, eventCards.id))
    .where(eq(galleryItems.status, "published"))
    .orderBy(asc(galleryItems.displayOrder));

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    caption: r.caption,
    layout: r.layout,
    filter: r.categorySlug ?? BEHIND_THE_SCENES.slug,
    filterLabel: r.categoryName ?? BEHIND_THE_SCENES.label,
    eventHref:
      r.eventSlug && r.eventStatus === "published" && r.categorySlug ? `/events/${r.categorySlug}/${r.eventSlug}` : null,
    media: toMedia(r.asset, r.title, r.altText)!,
  }));
}

// ─── SEO (basic title/description; full OG + JSON-LD in Phase 6) ─────────────

export async function getPageSeo(key: StaticPageKey): Promise<Seo | null> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.seo);

  const [row] = await db
    .select({ metaTitle: pageSeo.metaTitle, metaDescription: pageSeo.metaDescription })
    .from(pageSeo)
    .where(and(eq(pageSeo.pageKey, key), isNull(pageSeo.eventCardId)));
  return row ?? null;
}
