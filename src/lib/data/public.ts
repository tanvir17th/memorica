import "server-only";

import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { draftMode } from "next/headers";
import { db } from "@/db";
import type { EventSnapshot } from "@/db/event-snapshot";
import {
  eventCards,
  eventCategories,
  eventDrafts,
  eventMedia,
  eventSlugRedirects,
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
 *
 * Preview (FR-11): while Draft Mode is on (enabled only by a signed-in admin), every
 * "use cache" function re-runs per request and drafts are included. Other visitors
 * only ever get published content from the cache.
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
  id: string;
  status: "draft" | "published";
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
  focusKeywords: string | null;
  canonicalUrl: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: Media | null;
  noIndex: boolean;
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

/** Draft Mode is readable inside "use cache"; when on, drafts are shown (preview). */
const previewing = async () => (await draftMode()).isEnabled;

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
    .where(and((await previewing()) ? undefined : published, categorySlug ? eq(eventCategories.slug, categorySlug) : undefined))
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

  if (await previewing()) {
    const pending = await getPendingEvent(categorySlug, slug);
    if (pending) return pending;
  }

  const [row] = await db
    .select({
      ...summaryColumns,
      id: eventCards.id,
      status: eventCards.status,
      content: eventCards.content,
      publishedAt: eventCards.publishedAt,
      updatedAt: eventCards.updatedAt,
    })
    .from(eventCards)
    .innerJoin(eventCategories, eq(eventCards.categoryId, eventCategories.id))
    .leftJoin(mediaAssets, eq(eventCards.coverAssetId, mediaAssets.id))
    .where(and((await previewing()) ? undefined : published, eq(eventCategories.slug, categorySlug), eq(eventCards.slug, slug)));
  if (!row) return null;

  const media = await db
    .select({ caption: eventMedia.caption, altText: eventMedia.altText, asset: mediaAssets })
    .from(eventMedia)
    .innerJoin(mediaAssets, eq(eventMedia.assetId, mediaAssets.id))
    .where(eq(eventMedia.eventCardId, row.id))
    .orderBy(asc(eventMedia.displayOrder));

  return {
    ...toSummary(row),
    id: row.id,
    status: row.status,
    content: row.content,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
    media: media.map((m) => ({
      ...toMedia(m.asset, m.caption ?? row.title, m.altText)!,
      caption: m.caption,
    })),
  };
}

/**
 * Preview only (F-2): a live event with pending changes renders those changes, found by
 * the draft's address or by the live one.
 */
async function getPendingEvent(categorySlug: string, slug: string): Promise<EventDetail | null> {
  const byDraftPath = await db
    .select({ eventId: eventDrafts.eventCardId })
    .from(eventDrafts)
    .innerJoin(eventCategories, sql`${eventCategories.id} = (${eventDrafts.snapshot} -> 'event' ->> 'categoryId')::uuid`)
    .where(and(eq(eventCategories.slug, categorySlug), sql`${eventDrafts.snapshot} -> 'event' ->> 'slug' = ${slug}`))
    .limit(1);
  const byLivePath = byDraftPath.length
    ? byDraftPath
    : await db
        .select({ eventId: eventDrafts.eventCardId })
        .from(eventDrafts)
        .innerJoin(eventCards, eq(eventDrafts.eventCardId, eventCards.id))
        .innerJoin(eventCategories, eq(eventCards.categoryId, eventCategories.id))
        .where(and(eq(eventCategories.slug, categorySlug), eq(eventCards.slug, slug)));
  const eventId = byLivePath[0]?.eventId;
  if (!eventId) return null;

  const [row] = await db
    .select({ draft: eventDrafts, status: eventCards.status, publishedAt: eventCards.publishedAt })
    .from(eventDrafts)
    .innerJoin(eventCards, eq(eventDrafts.eventCardId, eventCards.id))
    .where(eq(eventDrafts.eventCardId, eventId));
  if (!row) return null;
  const s = row.draft.snapshot as EventSnapshot;
  const [category] = await db.select().from(eventCategories).where(eq(eventCategories.id, s.event.categoryId));
  if (!category) return null;
  const ids = [s.event.coverAssetId, ...s.media.map((m) => m.assetId)].filter((x): x is string => !!x);
  const assets = new Map((ids.length ? await db.select().from(mediaAssets).where(inArray(mediaAssets.id, ids)) : []).map((a) => [a.id, a]));
  const e = s.event;

  return {
    id: eventId,
    status: row.status,
    slug: e.slug,
    title: e.title,
    summary: e.summary,
    eventDate: e.eventDate,
    location: e.location,
    categorySlug: category.slug,
    categoryName: category.heading,
    cover: toMedia(e.coverAssetId ? assets.get(e.coverAssetId) : null, e.title),
    content: e.content,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    updatedAt: row.draft.updatedAt.toISOString(),
    media: s.media.flatMap((m) => {
      const media = toMedia(assets.get(m.assetId), m.caption ?? e.title, m.altText);
      return media ? [{ ...media, caption: m.caption }] : [];
    }),
  };
}

/**
 * Where an old address of an event lives now (F-2): its current path if the event is
 * published, else null. Old addresses are recorded when a published event's slug or
 * category changes.
 */
export async function getEventRedirect(categorySlug: string, slug: string): Promise<string | null> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.events, TAGS.categories);

  const [row] = await db
    .select({ slug: eventCards.slug, category: eventCategories.slug })
    .from(eventSlugRedirects)
    .innerJoin(eventCards, eq(eventSlugRedirects.eventCardId, eventCards.id))
    .innerJoin(eventCategories, eq(eventCards.categoryId, eventCategories.id))
    .where(and(eq(eventSlugRedirects.categorySlug, categorySlug), eq(eventSlugRedirects.slug, slug), published));
  return row && (row.category !== categorySlug || row.slug !== slug) ? `/events/${row.category}/${row.slug}` : null;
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
    .where(and((await previewing()) ? undefined : published, eq(eventCards.isWeddingSpotlight, true)))
    .orderBy(desc(eventCards.publishedAt))
    .limit(1);
  return row ? getEvent(row.category, row.slug) : null;
}

// ─── Gallery ─────────────────────────────────────────────────────────────────

export async function getGallery(): Promise<GalleryEntry[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.gallery, TAGS.events, TAGS.categories);
  const preview = await previewing();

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
    .where(preview ? undefined : eq(galleryItems.status, "published"))
    .orderBy(asc(galleryItems.displayOrder));

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    caption: r.caption,
    layout: r.layout,
    filter: r.categorySlug ?? BEHIND_THE_SCENES.slug,
    filterLabel: r.categoryName ?? BEHIND_THE_SCENES.label,
    eventHref:
      r.eventSlug && r.categorySlug && (r.eventStatus === "published" || preview) ? `/events/${r.categorySlug}/${r.eventSlug}` : null,
    media: toMedia(r.asset, r.title, r.altText)!,
  }));
}

// ─── SEO (FR-12) ─────────────────────────────────────────────────────────────

export type SeoTarget = { page: StaticPageKey } | { eventId: string } | { categorySlug: string };

/** The SEO record for a static page, an event or a category, or null if none was entered. */
export async function getSeo(target: SeoTarget): Promise<Seo | null> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.seo, TAGS.categories);

  if ("eventId" in target && (await previewing())) {
    const [draft] = await db.select({ snapshot: eventDrafts.snapshot }).from(eventDrafts).where(eq(eventDrafts.eventCardId, target.eventId));
    if (draft) {
      const seo = (draft.snapshot as EventSnapshot).seo;
      if (!seo) return null;
      const [image] = seo.ogImageAssetId ? await db.select().from(mediaAssets).where(eq(mediaAssets.id, seo.ogImageAssetId)) : [];
      return { ...seo, ogImage: toMedia(image, seo.ogTitle ?? seo.metaTitle ?? "") };
    }
  }

  const where =
    "page" in target
      ? eq(pageSeo.pageKey, target.page)
      : "eventId" in target
        ? eq(pageSeo.eventCardId, target.eventId)
        : eq(eventCategories.slug, target.categorySlug);
  const [row] = await db
    .select({ seo: pageSeo, image: mediaAssets })
    .from(pageSeo)
    .leftJoin(eventCategories, eq(pageSeo.categoryId, eventCategories.id))
    .leftJoin(mediaAssets, eq(pageSeo.ogImageAssetId, mediaAssets.id))
    .where(where);
  if (!row) return null;
  const { seo } = row;
  return {
    metaTitle: seo.metaTitle,
    metaDescription: seo.metaDescription,
    focusKeywords: seo.focusKeywords,
    canonicalUrl: seo.canonicalUrl,
    ogTitle: seo.ogTitle,
    ogDescription: seo.ogDescription,
    ogImage: toMedia(row.image, seo.ogTitle ?? seo.metaTitle ?? ""),
    noIndex: seo.noIndex,
  };
}

// ─── Sitemap (FR-12) ─────────────────────────────────────────────────────────

export interface SitemapData {
  /** Static pages marked "hide from search engines" in the CMS. */
  hiddenPages: StaticPageKey[];
  categories: { slug: string; updatedAt: string; hidden: boolean }[];
  events: { category: string; slug: string; updatedAt: string; hidden: boolean }[];
}

/** Everything the sitemap lists, published content only (never preview). */
export async function getSitemapData(): Promise<SitemapData> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.events, TAGS.categories, TAGS.seo);

  const [pages, categories, events] = await Promise.all([
    db.select({ key: pageSeo.pageKey }).from(pageSeo).where(and(eq(pageSeo.noIndex, true), sql`${pageSeo.pageKey} IS NOT NULL`)),
    db
      .select({ slug: eventCategories.slug, updatedAt: eventCategories.updatedAt, hidden: sql<boolean>`coalesce(${pageSeo.noIndex}, false)` })
      .from(eventCategories)
      .leftJoin(pageSeo, eq(pageSeo.categoryId, eventCategories.id))
      .orderBy(asc(eventCategories.displayOrder)),
    db
      .select({ category: eventCategories.slug, slug: eventCards.slug, updatedAt: eventCards.updatedAt, hidden: sql<boolean>`coalesce(${pageSeo.noIndex}, false)` })
      .from(eventCards)
      .innerJoin(eventCategories, eq(eventCards.categoryId, eventCategories.id))
      .leftJoin(pageSeo, eq(pageSeo.eventCardId, eventCards.id))
      .where(published)
      .orderBy(desc(eventCards.updatedAt)),
  ]);
  return {
    hiddenPages: pages.flatMap((p) => (p.key ? [p.key as StaticPageKey] : [])),
    categories: categories.map((c) => ({ ...c, updatedAt: c.updatedAt.toISOString() })),
    events: events.map((e) => ({ ...e, updatedAt: e.updatedAt.toISOString() })),
  };
}
