/**
 * /sitemap.xml and /robots.txt (SEO-105, SEO-106, SEC-107).
 *
 * The sitemap lists the seven public pages (not the 404 page) with the time the
 * live content last changed, and the gallery's photos as image entries. It is
 * read from the database on request and the CDN keeps it for at most 60 s, so a
 * publish shows up within a minute (BR-121) with no refresh step of its own.
 * Every page shares content (chapters, contact details, footer), so they share
 * one "last changed" time.
 *
 * robots.txt allows everything and points to the sitemap. It never names the
 * admin address: that is kept out of search by the X-Robots-Tag header instead
 * (SEC-107), because robots.txt is public.
 */
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { PAGE_PATHS } from "@/admin/types";
import type { PageKey } from "@/db/content";
import * as s from "@/db/schema";
import { toImg } from "@/data/media";
import { absolute } from "@/data/seo";
import type { Database } from "./db";

/** The pages search engines should index, in the site's menu order. */
export const SITEMAP_PAGES = (Object.keys(PAGE_PATHS) as PageKey[]).filter((p) => p !== "404");

/** Tables whose published rows appear on the public pages. */
const LIVE_TABLES = [
  "categories", "home_items", "gallery_items", "services", "journey_entries",
  "testimonials", "faqs", "team_members", "content_items", "media_slots",
] as const;

/**
 * When the live site last changed: the latest publish (or reorder) of a live
 * row, removal of a row that had been published, unpublish, change to the
 * contact/footer/page settings, or change to a ready file (alt text, replaced
 * file). Draft edits of a published row don't count until they are published.
 */
export async function lastContentChange(db: Database): Promise<Date | null> {
  const parts = LIVE_TABLES.flatMap((t) => {
    const table = sql.raw(`"${t}"`);
    return [
      sql`select max(greatest(published_at, case when pending is null then updated_at end)) as t from ${table} where status = 'published' and deleted_at is null`,
      sql`select max(deleted_at) as t from ${table} where published_at is not null`,
      sql`select max(updated_at) as t from ${table} where status = 'unpublished'`,
    ];
  });
  parts.push(
    sql`select max(updated_at) as t from site_settings where key in ('contact', 'footer', 'page_meta')`,
    sql`select max(updated_at) as t from media_assets where status = 'ready' and deleted_at is null`,
  );
  const result = await db.execute<{ last: Date | string | null }>(sql`select max(t) as last from (${sql.join(parts, sql` union all `)}) as changes`);
  const last = result.rows[0]?.last ?? null;
  return last == null ? null : new Date(last);
}

/** The gallery's live photos, as the absolute addresses the page shows. */
export async function galleryPhotoUrls(db: Database, origin: string): Promise<string[]> {
  const items = await db
    .select({ mediaId: s.galleryItems.mediaId })
    .from(s.galleryItems)
    .where(and(eq(s.galleryItems.status, "published"), isNull(s.galleryItems.deletedAt), eq(s.galleryItems.tab, "photos")))
    .orderBy(asc(s.galleryItems.sortOrder), asc(s.galleryItems.id));
  const ids = [...new Set(items.map((i) => i.mediaId).filter((id): id is string => !!id))];
  if (!ids.length) return [];
  const assets = new Map((await db.select().from(s.mediaAssets).where(inArray(s.mediaAssets.id, ids))).map((a) => [a.id, a]));
  return items.flatMap((i) => {
    const a = i.mediaId ? assets.get(i.mediaId) : undefined;
    if (!a || a.kind !== "image" || a.status !== "ready" || a.deletedAt) return [];
    try {
      return [absolute(toImg(a, null).src, origin)];
    } catch {
      return []; // a file without an address is left out rather than failing the whole sitemap
    }
  });
}

const xml = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** The sitemap document (sitemaps.org 0.9 with Google's image extension). */
export function sitemapXml(origin: string, lastmod: Date | null, images: Partial<Record<PageKey, string[]>>): string {
  const when = lastmod ? lastmod.toISOString().replace(/\.\d{3}Z$/, "Z") : null;
  const urls = SITEMAP_PAGES.map((page) => {
    const pics = (images[page] ?? []).map((u) => `\n    <image:image><image:loc>${xml(u)}</image:loc></image:image>`).join("");
    return `  <url>\n    <loc>${xml(absolute(PAGE_PATHS[page], origin))}</loc>${when ? `\n    <lastmod>${when}</lastmod>` : ""}${pics}\n  </url>`;
  });
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">`,
    ...urls,
    `</urlset>`,
    "",
  ].join("\n");
}

export async function buildSitemap(db: Database, origin: string): Promise<string> {
  const [lastmod, gallery] = await Promise.all([lastContentChange(db), galleryPhotoUrls(db, origin)]);
  return sitemapXml(origin, lastmod, { gallery });
}

export function robotsTxt(origin: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`;
}
