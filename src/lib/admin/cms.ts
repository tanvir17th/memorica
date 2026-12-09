import "server-only";

import { v2 as cloudinary } from "cloudinary";
import { and, desc, eq, lt, ne, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { eventCards, mediaAssets, pageSeo, STATIC_PAGE_KEYS, type StaticPageKey } from "@/db/schema";
import { TAGS } from "@/lib/data/public";
import { cloudinaryEnv } from "@/lib/env";

// ─── Cache invalidation (FR-11.3) ────────────────────────────────────────────

/**
 * Called by every CMS mutation. updateTag (Server Actions only) expires the tagged public
 * data immediately, so the next visitor gets fresh pages instead of a stale copy.
 */
export function publishChanges(...tags: (keyof typeof TAGS)[]) {
  for (const tag of new Set(tags)) updateTag(TAGS[tag]);
}

// ─── Media library + Cloudinary uploads ─────────────────────────────────────

/** Browser uploads land here; register only accepts public IDs inside it. */
export const UPLOAD_FOLDER = "memorica/uploads";

export interface AdminMedia {
  id: string;
  publicId: string;
  type: "image" | "video";
  width: number | null;
  height: number | null;
  alt: string | null;
  filename: string | null;
}

const toAdminMedia = (a: typeof mediaAssets.$inferSelect): AdminMedia => ({
  id: a.id,
  publicId: a.cloudinaryPublicId,
  type: a.mediaType,
  width: a.width,
  height: a.height,
  alt: a.altText,
  filename: a.originalFilename,
});

function configureCloudinary() {
  const env = cloudinaryEnv();
  cloudinary.config({ cloud_name: env.CLOUDINARY_CLOUD_NAME, api_key: env.CLOUDINARY_API_KEY, api_secret: env.CLOUDINARY_API_SECRET, secure: true });
  return env;
}

/**
 * A short-lived signature for one direct browser → Cloudinary upload, so files never pass
 * through our server (Vercel bodies are capped at 4.5 MB). Cloudinary rejects it after 1 hour.
 */
export function signUpload() {
  const env = configureCloudinary();
  const timestamp = Math.round(Date.now() / 1000);
  const params = { folder: UPLOAD_FOLDER, timestamp };
  const signature = cloudinary.utils.api_sign_request(params, env.CLOUDINARY_API_SECRET);
  return { cloudName: env.CLOUDINARY_CLOUD_NAME, apiKey: env.CLOUDINARY_API_KEY, folder: UPLOAD_FOLDER, timestamp, signature };
}

/**
 * Records an uploaded file. Dimensions, type and size are read back from Cloudinary's
 * Admin API rather than trusted from the browser.
 */
export async function registerUpload(publicId: string, resourceType: "image" | "video", filename: string | null) {
  if (!publicId.startsWith(`${UPLOAD_FOLDER}/`) || !/^[\w\-/.]+$/.test(publicId)) throw new Error("Unexpected upload location.");
  configureCloudinary();
  const r = await cloudinary.api.resource(publicId, { resource_type: resourceType });
  const record = {
    mediaType: resourceType,
    secureUrl: r.secure_url as string,
    format: (r.format as string | undefined) ?? null,
    width: (r.width as number | undefined) ?? null,
    height: (r.height as number | undefined) ?? null,
    bytes: (r.bytes as number | undefined) ?? null,
    durationSeconds: (r.duration as number | undefined) ?? null,
    originalFilename: filename?.slice(0, 255) ?? null,
  };
  const [row] = await db
    .insert(mediaAssets)
    .values({ cloudinaryPublicId: publicId, ...record })
    .onConflictDoUpdate({ target: mediaAssets.cloudinaryPublicId, set: record })
    .returning();
  return toAdminMedia(row!);
}

export const MEDIA_PAGE_SIZE = 48;

/** Newest first, keyset-paginated by created_at. */
export async function listMedia({ type, before }: { type?: "image" | "video"; before?: string }) {
  const rows = await db
    .select()
    .from(mediaAssets)
    .where(and(type ? eq(mediaAssets.mediaType, type) : undefined, before ? lt(mediaAssets.createdAt, new Date(before)) : undefined))
    .orderBy(desc(mediaAssets.createdAt), desc(mediaAssets.id))
    .limit(MEDIA_PAGE_SIZE + 1);
  const page = rows.slice(0, MEDIA_PAGE_SIZE);
  return {
    items: page.map(toAdminMedia),
    next: rows.length > MEDIA_PAGE_SIZE ? page.at(-1)!.createdAt.toISOString() : null,
  };
}

export async function getMedia(id: string) {
  const [row] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, id));
  return row ? toAdminMedia(row) : null;
}

// ─── Slugs ───────────────────────────────────────────────────────────────────

export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const slugify = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "") || "event";

/** `base`, or `base-2`, `base-3`… — unique within the category. */
export async function uniqueEventSlug(categoryId: string, base: string, excludeId?: string) {
  const taken = new Set(
    (
      await db
        .select({ slug: eventCards.slug })
        .from(eventCards)
        .where(and(eq(eventCards.categoryId, categoryId), sql`${eventCards.slug} LIKE ${base + "%"}`, excludeId ? ne(eventCards.id, excludeId) : undefined))
    ).map((r) => r.slug),
  );
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

// ─── Ordering ────────────────────────────────────────────────────────────────

export const MOVES = ["top", "up", "down", "bottom"] as const;
export type Move = (typeof MOVES)[number];

/** Returns ids in their new order after moving `id`; null if it cannot move. */
export function reorder(ids: string[], id: string, move: Move): string[] | null {
  const from = ids.indexOf(id);
  if (from < 0) return null;
  const to = { top: 0, up: from - 1, down: from + 1, bottom: ids.length - 1 }[move];
  if (to < 0 || to >= ids.length || to === from) return null;
  const next = [...ids];
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

// ─── SEO (FR-12) ─────────────────────────────────────────────────────────────

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .transform((v) => v || null);

export const seoSchema = z.object({
  metaTitle: optional(255),
  metaDescription: optional(500),
  focusKeywords: optional(500),
  canonicalUrl: optional(500).refine(
    (v) => v === null || v.startsWith("/") || /^https:\/\/[^\s]+$/.test(v),
    "Use a path like /events/wedding or a full https:// address.",
  ),
  ogTitle: optional(255),
  ogDescription: optional(500),
  ogImageAssetId: z.string().uuid().nullable().or(z.literal("").transform(() => null)),
  noIndex: z.boolean(),
});
export type SeoInput = z.infer<typeof seoSchema>;

/** Reads the shared SEO fields (prefixed `seo.`) from a form. */
export function seoFromForm(formData: FormData) {
  const get = (k: string) => String(formData.get(`seo.${k}`) ?? "");
  return seoSchema.safeParse({
    metaTitle: get("metaTitle"),
    metaDescription: get("metaDescription"),
    focusKeywords: get("focusKeywords"),
    canonicalUrl: get("canonicalUrl"),
    ogTitle: get("ogTitle"),
    ogDescription: get("ogDescription"),
    ogImageAssetId: get("ogImageAssetId") || null,
    noIndex: formData.get("seo.noIndex") === "on",
  });
}

export type SeoTarget = { pageKey: StaticPageKey } | { eventCardId: string } | { categoryId: string };

export async function saveSeo(target: SeoTarget, input: SeoInput, tx: Pick<typeof db, "insert"> = db) {
  const [column, value] = Object.entries(target)[0] as [keyof SeoTarget & string, string];
  const conflict = { pageKey: pageSeo.pageKey, eventCardId: pageSeo.eventCardId, categoryId: pageSeo.categoryId }[column as "pageKey"];
  await tx
    .insert(pageSeo)
    .values({ [column]: value, ...input })
    .onConflictDoUpdate({ target: conflict, set: input });
}

export async function getSeoRecord(target: SeoTarget) {
  const [column, value] = Object.entries(target)[0] as ["pageKey" | "eventCardId" | "categoryId", string];
  const [row] = await db.select().from(pageSeo).where(eq(pageSeo[column], value));
  const image = row?.ogImageAssetId ? await getMedia(row.ogImageAssetId) : null;
  return { seo: row ?? null, image };
}

export const isStaticPageKey = (v: string): v is StaticPageKey => (STATIC_PAGE_KEYS as readonly string[]).includes(v);
