import "server-only";

import { and, asc, desc, eq, inArray, ne, notInArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import type { EventSnapshot } from "@/db/event-snapshot";
import {
  admins,
  eventCards,
  eventCategories,
  eventDrafts,
  eventMedia,
  eventRevisions,
  eventSlugRedirects,
  mediaAssets,
  pageSeo,
} from "@/db/schema";

/**
 * Safe editing of live events (F-2, D-28).
 *
 *   draft events      edits write the live rows directly (nothing is public yet)
 *   published events  edits go to event_drafts; "Publish changes" applies them in one
 *                     transaction and records a revision; "Discard" deletes the draft
 *
 * Every publish records the content that went live in event_revisions (newest 30 kept),
 * and a changed public address leaves a permanent redirect behind (event_slug_redirects).
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Db = typeof db | Tx;

export const REVISIONS_KEPT = 30;

// ─── Snapshot format ────────────────────────────────────────────────────────

const id = z.string().uuid();
const snapshotSchema = z.object({
  v: z.literal(1),
  event: z.object({
    title: z.string(),
    slug: z.string(),
    categoryId: id,
    summary: z.string().nullable(),
    content: z.string().nullable(),
    eventDate: z.string().nullable(),
    location: z.string().nullable(),
    coverAssetId: id.nullable(),
    isWeddingSpotlight: z.boolean(),
  }),
  media: z.array(z.object({ assetId: id, caption: z.string().nullable(), altText: z.string().nullable() })),
  seo: z
    .object({
      metaTitle: z.string().nullable(),
      metaDescription: z.string().nullable(),
      focusKeywords: z.string().nullable(),
      canonicalUrl: z.string().nullable(),
      ogTitle: z.string().nullable(),
      ogDescription: z.string().nullable(),
      ogImageAssetId: id.nullable(),
      noIndex: z.boolean(),
    })
    .nullable(),
});

/** Validates a stored snapshot. Older versions would be migrated here. */
export function parseEventSnapshot(value: unknown): EventSnapshot {
  return snapshotSchema.parse(value);
}

/** Every media asset a snapshot points at (cover, gallery items, share image). */
export function snapshotAssetIds(s: EventSnapshot): string[] {
  return [...new Set([s.event.coverAssetId, s.seo?.ogImageAssetId, ...s.media.map((m) => m.assetId)].filter((x): x is string => !!x))];
}

// ─── Reading ────────────────────────────────────────────────────────────────

/** The content currently in the live tables, as a snapshot. */
export async function buildLiveSnapshot(eventId: string, tx: Db = db): Promise<EventSnapshot | null> {
  const [event] = await tx.select().from(eventCards).where(eq(eventCards.id, eventId));
  if (!event) return null;
  // Sequential: inside a transaction there is one connection.
  const media = await tx
    .select({ assetId: eventMedia.assetId, caption: eventMedia.caption, altText: eventMedia.altText })
    .from(eventMedia)
    .where(eq(eventMedia.eventCardId, eventId))
    .orderBy(asc(eventMedia.displayOrder), asc(eventMedia.createdAt));
  const [seo] = await tx.select().from(pageSeo).where(eq(pageSeo.eventCardId, eventId));
  return {
    v: 1,
    event: {
      title: event.title,
      slug: event.slug,
      categoryId: event.categoryId,
      summary: event.summary,
      content: event.content,
      eventDate: event.eventDate,
      location: event.location,
      coverAssetId: event.coverAssetId,
      isWeddingSpotlight: event.isWeddingSpotlight,
    },
    media,
    seo: seo
      ? {
          metaTitle: seo.metaTitle,
          metaDescription: seo.metaDescription,
          focusKeywords: seo.focusKeywords,
          canonicalUrl: seo.canonicalUrl,
          ogTitle: seo.ogTitle,
          ogDescription: seo.ogDescription,
          ogImageAssetId: seo.ogImageAssetId,
          noIndex: seo.noIndex,
        }
      : null,
  };
}

export async function getDraft(eventId: string, tx: Db = db) {
  const [row] = await tx.select().from(eventDrafts).where(eq(eventDrafts.eventCardId, eventId));
  return row ? { ...row, snapshot: parseEventSnapshot(row.snapshot) } : null;
}

/** What the editor shows: pending changes if there are any, else the live content. */
export async function getWorkingCopy(eventId: string) {
  const [event] = await db.select({ status: eventCards.status }).from(eventCards).where(eq(eventCards.id, eventId));
  if (!event) return null;
  const draft = event.status === "published" ? await getDraft(eventId) : null;
  const snapshot = draft?.snapshot ?? (await buildLiveSnapshot(eventId));
  if (!snapshot) return null;
  return { status: event.status, snapshot, draft };
}

export async function listRevisions(eventId: string) {
  return db
    .select({ id: eventRevisions.id, reason: eventRevisions.reason, createdAt: eventRevisions.createdAt, by: admins.name, snapshot: eventRevisions.snapshot })
    .from(eventRevisions)
    .leftJoin(admins, eq(eventRevisions.createdBy, admins.id))
    .where(eq(eventRevisions.eventCardId, eventId))
    .orderBy(desc(eventRevisions.createdAt), desc(eventRevisions.id))
    .limit(REVISIONS_KEPT);
}

export async function getRevision(eventId: string, revisionId: string) {
  const [row] = await db
    .select()
    .from(eventRevisions)
    .where(and(eq(eventRevisions.id, revisionId), eq(eventRevisions.eventCardId, eventId)));
  return row ? { ...row, snapshot: parseEventSnapshot(row.snapshot) } : null;
}

// ─── Writing ────────────────────────────────────────────────────────────────

export async function saveDraft(eventId: string, snapshot: EventSnapshot, adminId: string, opts: { restoredFrom?: string | null } = {}) {
  const set = { snapshot, updatedBy: adminId, updatedAt: new Date(), ...(opts.restoredFrom !== undefined && { restoredFrom: opts.restoredFrom }) };
  await db
    .insert(eventDrafts)
    .values({ eventCardId: eventId, ...set })
    .onConflictDoUpdate({ target: eventDrafts.eventCardId, set });
}

export async function discardDraft(eventId: string, tx: Db = db) {
  await tx.delete(eventDrafts).where(eq(eventDrafts.eventCardId, eventId));
}

/**
 * Writes the content snapshot to the event's live rows: fields, ordered media and SEO.
 * Run inside a transaction. Status changes are passed separately.
 */
export async function applySnapshot(tx: Tx, eventId: string, s: EventSnapshot, status?: { status: "draft" | "published"; publishedAt: Date | null }) {
  if (s.event.isWeddingSpotlight) {
    // One spotlight at a time (D-08): flagging this event clears the others.
    await tx.update(eventCards).set({ isWeddingSpotlight: false }).where(and(eq(eventCards.isWeddingSpotlight, true), ne(eventCards.id, eventId)));
  }
  await tx.update(eventCards).set({ ...s.event, ...status }).where(eq(eventCards.id, eventId));

  const assetIds = s.media.map((m) => m.assetId);
  await tx.delete(eventMedia).where(and(eq(eventMedia.eventCardId, eventId), assetIds.length ? notInArray(eventMedia.assetId, assetIds) : undefined));
  for (const [i, m] of s.media.entries()) {
    const row = { caption: m.caption, altText: m.altText, displayOrder: (i + 1) * 10 };
    await tx
      .insert(eventMedia)
      .values({ eventCardId: eventId, assetId: m.assetId, ...row })
      .onConflictDoUpdate({ target: [eventMedia.eventCardId, eventMedia.assetId], set: row });
  }

  if (s.seo) {
    await tx.insert(pageSeo).values({ eventCardId: eventId, ...s.seo }).onConflictDoUpdate({ target: pageSeo.eventCardId, set: s.seo });
  } else {
    await tx.delete(pageSeo).where(eq(pageSeo.eventCardId, eventId));
  }
}

/**
 * Records what just went live and keeps the newest REVISIONS_KEPT. If the event's previous
 * public address differs from the new one, the old address is kept as a redirect.
 */
export async function recordPublish(tx: Tx, eventId: string, s: EventSnapshot, reason: "publish" | "publish_changes" | "restore", adminId: string) {
  const [previous] = await tx
    .select({ snapshot: eventRevisions.snapshot })
    .from(eventRevisions)
    .where(eq(eventRevisions.eventCardId, eventId))
    .orderBy(desc(eventRevisions.createdAt), desc(eventRevisions.id))
    .limit(1);

  const newPath = await publicPath(tx, s);
  // The new address must never redirect away (e.g. after renaming back and forth).
  await tx.delete(eventSlugRedirects).where(and(eq(eventSlugRedirects.categorySlug, newPath.categorySlug), eq(eventSlugRedirects.slug, newPath.slug)));
  if (previous) {
    const oldPath = await publicPath(tx, parseEventSnapshot(previous.snapshot));
    if (oldPath.categorySlug !== newPath.categorySlug || oldPath.slug !== newPath.slug) {
      await tx
        .insert(eventSlugRedirects)
        .values({ ...oldPath, eventCardId: eventId })
        .onConflictDoUpdate({ target: [eventSlugRedirects.categorySlug, eventSlugRedirects.slug], set: { eventCardId: eventId, createdAt: new Date() } });
    }
  }

  await tx.insert(eventRevisions).values({ eventCardId: eventId, snapshot: s, reason, createdBy: adminId });
  const keep = tx
    .select({ id: eventRevisions.id })
    .from(eventRevisions)
    .where(eq(eventRevisions.eventCardId, eventId))
    .orderBy(desc(eventRevisions.createdAt), desc(eventRevisions.id))
    .limit(REVISIONS_KEPT);
  await tx.delete(eventRevisions).where(and(eq(eventRevisions.eventCardId, eventId), notInArray(eventRevisions.id, keep)));
}

/**
 * Events published before history existed have no revision. Record their live content
 * first, so the first published change can be undone.
 */
export async function ensureBaselineRevision(tx: Tx, eventId: string, adminId: string | null) {
  const [any] = await tx.select({ id: eventRevisions.id }).from(eventRevisions).where(eq(eventRevisions.eventCardId, eventId)).limit(1);
  if (any) return;
  const live = await buildLiveSnapshot(eventId, tx);
  const [event] = await tx.select({ publishedAt: eventCards.publishedAt }).from(eventCards).where(eq(eventCards.id, eventId));
  if (live) await tx.insert(eventRevisions).values({ eventCardId: eventId, snapshot: live, reason: "publish", createdBy: adminId, createdAt: event?.publishedAt ?? undefined });
}

async function publicPath(tx: Db, s: EventSnapshot) {
  const [cat] = await tx.select({ slug: eventCategories.slug }).from(eventCategories).where(eq(eventCategories.id, s.event.categoryId));
  return { categorySlug: cat?.slug ?? "", slug: s.event.slug };
}

// ─── Checks before content goes live (or into a draft) ─────────────────────

export type SnapshotProblems = Record<string, string>;

/** Field errors that would stop this content being saved (and, with `publishing`, going live). */
export async function checkSnapshot(eventId: string, s: EventSnapshot, { publishing }: { publishing: boolean }): Promise<SnapshotProblems> {
  const problems: SnapshotProblems = {};
  const [category] = await db.select({ slug: eventCategories.slug }).from(eventCategories).where(eq(eventCategories.id, s.event.categoryId));
  if (!category) problems.categoryId = "Choose a category.";
  if (category && s.event.isWeddingSpotlight && category.slug !== "wedding") problems.isWeddingSpotlight = "Only wedding events can be the Wedding Spotlight.";

  const clash = await db
    .select({ id: eventCards.id })
    .from(eventCards)
    .where(and(eq(eventCards.categoryId, s.event.categoryId), eq(eventCards.slug, s.event.slug), ne(eventCards.id, eventId)));
  if (clash.length) problems.slug = "Another event in this category already uses this slug.";

  if (publishing && !s.event.coverAssetId) problems.coverAssetId = "Add a cover image before publishing: it is shown on event cards and when shared.";

  // Pending changes have no foreign keys, so a file could have been deleted from the library since.
  const ids = snapshotAssetIds(s);
  const present = new Set(ids.length ? (await db.select({ id: mediaAssets.id }).from(mediaAssets).where(inArray(mediaAssets.id, ids))).map((r) => r.id) : []);
  if (ids.some((x) => !present.has(x))) problems.media = "Some chosen files were deleted from the media library. Remove them or choose others.";
  return problems;
}

/**
 * Drops references to files deleted from the library since the snapshot was taken (F-1:
 * old versions do not keep files alive). Returns how many were dropped.
 */
export async function withoutDeletedAssets(s: EventSnapshot): Promise<{ snapshot: EventSnapshot; missing: number }> {
  const ids = snapshotAssetIds(s);
  const present = new Set(ids.length ? (await db.select({ id: mediaAssets.id }).from(mediaAssets).where(inArray(mediaAssets.id, ids))).map((r) => r.id) : []);
  const keep = (x: string | null | undefined) => (x && present.has(x) ? x : null);
  const snapshot: EventSnapshot = {
    ...s,
    event: { ...s.event, coverAssetId: keep(s.event.coverAssetId) },
    media: s.media.filter((m) => present.has(m.assetId)),
    seo: s.seo && { ...s.seo, ogImageAssetId: keep(s.seo.ogImageAssetId) },
  };
  return { snapshot, missing: ids.filter((x) => !present.has(x)).length };
}
