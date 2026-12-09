import "server-only";

import { v2 as cloudinary } from "cloudinary";
import { and, desc, eq, inArray, lt, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  eventCards,
  eventCategories,
  eventDrafts,
  eventMedia,
  galleryItems,
  mediaAssets,
  mediaDeletionFailures,
  pageSeo,
} from "@/db/schema";
import { CODE_REFERENCED_ASSETS } from "@/content/asset-references.generated";
import { cloudinaryEnv } from "@/lib/env";
import { adminBase } from "./config";

/**
 * Safe media deletion (F-1, D-29). A file can be deleted only when nothing shows it:
 * covers, event media, gallery items, share images, pending event changes, or the
 * code-managed pages (CODE_REFERENCED_ASSETS). Saved versions (history) don't count;
 * restoring one leaves deleted files out.
 *
 * Order: database row first (locked and re-checked in a transaction; the RESTRICT foreign
 * keys back this up), Cloudinary after the commit. A failed Cloudinary call can only leave
 * an unused file behind, never a broken page; failures are kept for a retry.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Db = typeof db | Tx;

export interface Usage {
  label: string;
  href: string | null;
}

const PAGE_LABELS: Record<string, string> = { home: "Home", events: "Events", services: "Services", gallery: "Gallery", journey: "Journey", about: "About", contact: "Contact" };
const CODE_IDS = Object.keys(CODE_REFERENCED_ASSETS);

/** Every place each file is used, with links into the studio. */
export async function getMediaUsage(ids: string[], tx: Db = db): Promise<Map<string, Usage[]>> {
  const usage = new Map<string, Usage[]>(ids.map((id) => [id, []]));
  if (!ids.length) return usage;
  const base = adminBase();
  const add = (id: string | null, u: Usage) => id && usage.get(id)?.push(u);

  // One connection can't run queries concurrently, so inside a transaction they go one by one.
  const run = async <const T extends readonly (() => Promise<unknown>)[]>(qs: T) =>
    (tx === db ? Promise.all(qs.map((q) => q())) : qs.reduce(async (acc, q) => [...(await acc), await q()], Promise.resolve([] as unknown[]))) as Promise<{ [K in keyof T]: Awaited<ReturnType<T[K]>> }>;
  const [covers, categoryCovers, media, gallery, seo, drafts, assets] = await run([
    () => tx.select({ asset: eventCards.coverAssetId, id: eventCards.id, title: eventCards.title }).from(eventCards).where(inArray(eventCards.coverAssetId, ids)),
    () => tx.select({ asset: eventCategories.coverAssetId, slug: eventCategories.slug, name: eventCategories.name }).from(eventCategories).where(inArray(eventCategories.coverAssetId, ids)),
    () => tx
      .select({ asset: eventMedia.assetId, id: eventCards.id, title: eventCards.title })
      .from(eventMedia)
      .innerJoin(eventCards, eq(eventMedia.eventCardId, eventCards.id))
      .where(inArray(eventMedia.assetId, ids)),
    () => tx.select({ asset: galleryItems.assetId, id: galleryItems.id, title: galleryItems.title }).from(galleryItems).where(inArray(galleryItems.assetId, ids)),
    () => tx
      .select({ asset: pageSeo.ogImageAssetId, page: pageSeo.pageKey, eventId: pageSeo.eventCardId, eventTitle: eventCards.title, categorySlug: eventCategories.slug, categoryName: eventCategories.name })
      .from(pageSeo)
      .leftJoin(eventCards, eq(pageSeo.eventCardId, eventCards.id))
      .leftJoin(eventCategories, eq(pageSeo.categoryId, eventCategories.id))
      .where(inArray(pageSeo.ogImageAssetId, ids)),
    () => tx
      .select({ id: eventDrafts.eventCardId, title: eventCards.title, text: sql<string>`${eventDrafts.snapshot}::text` })
      .from(eventDrafts)
      .innerJoin(eventCards, eq(eventDrafts.eventCardId, eventCards.id))
      .where(sql`${eventDrafts.snapshot}::text ~ ${ids.join("|")}`),
    () => tx.select({ id: mediaAssets.id, publicId: mediaAssets.cloudinaryPublicId }).from(mediaAssets).where(inArray(mediaAssets.id, ids)),
  ]);

  for (const r of covers) add(r.asset, { label: `Cover of event “${r.title}”`, href: `${base}/events/${r.id}` });
  for (const r of categoryCovers) add(r.asset, { label: `Cover of category “${r.name}”`, href: `${base}/categories/${r.slug}` });
  for (const r of media) add(r.asset, { label: `Photo/video in event “${r.title}”`, href: `${base}/events/${r.id}` });
  for (const r of gallery) add(r.asset, { label: `Gallery item “${r.title}”`, href: `${base}/gallery/${r.id}` });
  for (const r of seo) {
    if (r.page) add(r.asset, { label: `Share image of the ${PAGE_LABELS[r.page] ?? r.page} page`, href: `${base}/seo/${r.page}` });
    else if (r.eventId) add(r.asset, { label: `Share image of event “${r.eventTitle}”`, href: `${base}/events/${r.eventId}` });
    else if (r.categorySlug) add(r.asset, { label: `Share image of category “${r.categoryName}”`, href: `${base}/categories/${r.categorySlug}` });
  }
  for (const d of drafts) {
    for (const id of ids) if (d.text.includes(id)) add(id, { label: `Pending changes of event “${d.title}”`, href: `${base}/events/${d.id}` });
  }
  for (const a of assets) {
    for (const file of CODE_REFERENCED_ASSETS[a.publicId] ?? []) add(a.id, { label: `Built-in site page (${file.replace(/^src\/content\//, "")})`, href: null });
  }
  return usage;
}

/** SQL for "nothing uses this file", matching getMediaUsage. */
const unusedSql: SQL = sql`
  NOT EXISTS (SELECT 1 FROM ${eventCards} WHERE ${eventCards.coverAssetId} = ${mediaAssets.id})
  AND NOT EXISTS (SELECT 1 FROM ${eventCategories} WHERE ${eventCategories.coverAssetId} = ${mediaAssets.id})
  AND NOT EXISTS (SELECT 1 FROM ${eventMedia} WHERE ${eventMedia.assetId} = ${mediaAssets.id})
  AND NOT EXISTS (SELECT 1 FROM ${galleryItems} WHERE ${galleryItems.assetId} = ${mediaAssets.id})
  AND NOT EXISTS (SELECT 1 FROM ${pageSeo} WHERE ${pageSeo.ogImageAssetId} = ${mediaAssets.id})
  AND NOT EXISTS (SELECT 1 FROM ${eventDrafts} WHERE ${eventDrafts.snapshot}::text LIKE '%' || ${mediaAssets.id}::text || '%')
  ${CODE_IDS.length ? sql`AND ${mediaAssets.cloudinaryPublicId} NOT IN (${sql.join(CODE_IDS.map((p) => sql`${p}`), sql`, `)})` : sql``}
`;

export const LIBRARY_PAGE_SIZE = 48;

export type LibraryFilter = { type?: "image" | "video"; unused?: boolean; before?: string };

/** The media library, newest first, with where each file is used. */
export async function listLibrary({ type, unused, before }: LibraryFilter) {
  const rows = await db
    .select()
    .from(mediaAssets)
    .where(and(type ? eq(mediaAssets.mediaType, type) : undefined, unused ? unusedSql : undefined, before ? lt(mediaAssets.createdAt, new Date(before)) : undefined))
    .orderBy(desc(mediaAssets.createdAt), desc(mediaAssets.id))
    .limit(LIBRARY_PAGE_SIZE + 1);
  const page = rows.slice(0, LIBRARY_PAGE_SIZE);
  const usage = await getMediaUsage(page.map((r) => r.id));
  return {
    items: page.map((a) => ({
      id: a.id,
      publicId: a.cloudinaryPublicId,
      type: a.mediaType,
      width: a.width,
      height: a.height,
      bytes: a.bytes,
      filename: a.originalFilename,
      createdAt: a.createdAt.toISOString(),
      usage: usage.get(a.id) ?? [],
    })),
    next: rows.length > LIBRARY_PAGE_SIZE ? page.at(-1)!.createdAt.toISOString() : null,
  };
}

export async function listDeletionFailures() {
  return db.select().from(mediaDeletionFailures).orderBy(desc(mediaDeletionFailures.updatedAt));
}

// ─── Deleting ───────────────────────────────────────────────────────────────

function configureCloudinary() {
  const env = cloudinaryEnv();
  cloudinary.config({ cloud_name: env.CLOUDINARY_CLOUD_NAME, api_key: env.CLOUDINARY_API_KEY, api_secret: env.CLOUDINARY_API_SECRET, secure: true });
}

/** Removes a file from Cloudinary and purges CDN copies. "not found" counts as done. */
async function destroyInCloudinary(publicId: string, type: "image" | "video"): Promise<string | null> {
  try {
    configureCloudinary();
    const r = await cloudinary.uploader.destroy(publicId, { resource_type: type, invalidate: true });
    return r.result === "ok" || r.result === "not found" ? null : String(r.result ?? "unknown response");
  } catch (e) {
    const err = e as { message?: string; error?: { message?: string } };
    return (err.error?.message ?? err.message ?? "Cloudinary request failed").slice(0, 500);
  }
}

async function recordFailure(publicId: string, type: "image" | "video", error: string) {
  await db
    .insert(mediaDeletionFailures)
    .values({ cloudinaryPublicId: publicId, mediaType: type, error })
    .onConflictDoUpdate({ target: mediaDeletionFailures.cloudinaryPublicId, set: { error, attempts: sql`${mediaDeletionFailures.attempts} + 1`, updatedAt: new Date() } });
}

export interface DeleteResult {
  deleted: number;
  inUse: { id: string; usage: Usage[] }[];
  cloudFailures: number;
}

/** Deletes unused files: each one checked under a row lock, then removed from Cloudinary. */
export async function deleteMedia(ids: string[]): Promise<DeleteResult> {
  const result: DeleteResult = { deleted: 0, inUse: [], cloudFailures: 0 };
  for (const id of ids) {
    const removed = await db.transaction(async (tx) => {
      const [asset] = await tx.select().from(mediaAssets).where(eq(mediaAssets.id, id)).for("update");
      if (!asset) return null;
      const usage = (await getMediaUsage([id], tx)).get(id) ?? [];
      if (usage.length) {
        result.inUse.push({ id, usage });
        return null;
      }
      await tx.delete(mediaAssets).where(eq(mediaAssets.id, id));
      return asset;
    });
    if (!removed) continue;
    result.deleted++;
    const error = await destroyInCloudinary(removed.cloudinaryPublicId, removed.mediaType);
    if (error) {
      result.cloudFailures++;
      await recordFailure(removed.cloudinaryPublicId, removed.mediaType, error);
    }
  }
  return result;
}

/** Retries Cloudinary deletions that failed earlier. Returns how many still fail. */
export async function retryDeletionFailures() {
  let failing = 0;
  for (const f of await listDeletionFailures()) {
    // A file re-uploaded under the same ID since then is in the library again: leave it alone.
    const [back] = await db.select({ id: mediaAssets.id }).from(mediaAssets).where(eq(mediaAssets.cloudinaryPublicId, f.cloudinaryPublicId));
    const error = back ? null : await destroyInCloudinary(f.cloudinaryPublicId, f.mediaType);
    if (error) {
      failing++;
      await recordFailure(f.cloudinaryPublicId, f.mediaType, error);
    } else {
      await db.delete(mediaDeletionFailures).where(eq(mediaDeletionFailures.id, f.id));
    }
  }
  return failing;
}
