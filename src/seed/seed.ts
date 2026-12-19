/**
 * Imports the legacy static site into an empty, migrated database.
 *
 * - Runs in one transaction: either everything is imported or nothing is.
 * - Runs once: a `site_settings.seed` marker makes later runs a no-op, and it
 *   refuses to run if content exists without that marker (it never overwrites
 *   or deletes anything).
 * - Media rows point at the legacy files (provider "local"); Sprint 4 uploads
 *   them to Cloudinary and fills in public ids.
 */
import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import { Pool } from "pg";
import * as s from "@/db/schema";
import { extractLegacy, referencedImages, type ImageRef, type LegacyContent } from "./extract";
import { readImageInfo } from "./image-info";

export const SEED_VERSION = 1;

export type SeedResult = { skipped: boolean; counts: Record<string, number> };

const slugify = (t: string) =>
  t.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");

function listFiles(dir: string, base = dir): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? listFiles(p, base) : [path.relative(base, p)];
  });
}

export async function seedDatabase(url: string, legacyDir = path.resolve(process.cwd(), "legacy")): Promise<SeedResult> {
  const content: LegacyContent = extractLegacy(legacyDir);
  const pool = new Pool({ connectionString: url, max: 1 });
  const db = drizzle(pool, { schema: s });
  try {
    return await db.transaction(async (tx) => {
      const marker = await tx.select().from(s.siteSettings).where(sql`${s.siteSettings.key} = 'seed'`);
      if (marker.length) return { skipped: true, counts: {} };
      const existing = await tx.execute<{ n: number }>(sql`
        select (select count(*) from media_assets) + (select count(*) from categories)
             + (select count(*) from gallery_items) + (select count(*) from site_settings) as n`);
      if (Number(existing.rows[0].n) > 0) {
        throw new Error("Database already has content but no seed marker; refusing to seed (nothing was changed).");
      }

      const now = new Date();
      const live = { status: "published" as const, publishedAt: now };
      const revisionRows: (typeof s.revisions.$inferInsert)[] = [];
      const track = (entityType: string, row: { id: number | string } & Record<string, unknown>, mediaIds: (string | null | undefined)[]) =>
        revisionRows.push({
          entityType, entityId: String(row.id), entityVersion: 1, action: "create",
          data: row, mediaIds: mediaIds.filter((m): m is string => !!m),
        });

      /* ---- media ---- */
      const used = referencedImages(content);
      const variantFiles = new Set(Object.values(content.variants).flatMap((v) => Object.values(v)));
      const allFiles = listFiles(path.join(legacyDir, "assets/img")).map((f) => `assets/img/${f.split(path.sep).join("/")}`);
      const unused = allFiles.filter((f) => !used.includes(f) && !variantFiles.has(f)).sort();

      // first non-empty alt seen for each file becomes the asset's alt text
      const altSeen = new Map<string, string>();
      const seeAlt = (r?: ImageRef | null) => { if (r && r.alt && !altSeen.has(r.path)) altSeen.set(r.path, r.alt); };
      content.categories.forEach((c) => { seeAlt(c.media); seeAlt(c.subMedia); });
      content.homeItems.forEach((h) => seeAlt(h.image));
      content.gallery.forEach((g) => seeAlt(g.image));
      content.journey.forEach((j) => seeAlt(j.image));
      content.testimonials.forEach((t) => seeAlt(t.image));
      content.contentItems.forEach((c) => seeAlt(c.image));
      content.mediaSlots.forEach((m) => seeAlt(m.image));

      const mediaId = new Map<string, string>();
      for (const p of [...used, ...unused]) {
        const info = readImageInfo(path.join(legacyDir, p));
        const [row] = await tx.insert(s.mediaAssets).values({
          kind: "image", provider: "local", legacyPath: p,
          legacyVariants: content.variants[p] ?? null,
          mime: info.mime, format: info.format, bytes: info.bytes, width: info.width, height: info.height,
          orientation: info.width > info.height ? "landscape" : info.width < info.height ? "portrait" : "square",
          altText: altSeen.get(p) ?? "", checksumSha256: info.sha256,
        }).returning();
        mediaId.set(p, row.id);
      }
      const mid = (p: string | null | undefined) => {
        if (!p) return null;
        return mediaId.get(p) ?? (() => { throw new Error(`no media row for ${p}`); })();
      };

      // Drive videos become external_video assets with their poster image
      const videoId = new Map<string, string>();
      for (const g of content.gallery) {
        if (!g.video || videoId.has(g.video.driveId)) continue;
        const [row] = await tx.insert(s.mediaAssets).values({
          kind: "external_video", provider: "gdrive", publicId: g.video.driveId,
          orientation: g.video.vertical ? "portrait" : "landscape",
          posterMediaId: mid(g.image.path), caption: g.caption,
        }).returning();
        videoId.set(g.video.driveId, row.id);
      }

      /* ---- chapters ---- */
      const catId = new Map<string, number>();
      for (const [i, c] of content.categories.entries()) {
        const [row] = await tx.insert(s.categories).values({
          key: c.key, type: c.type, name: c.name, pieceGlyph: c.pieceGlyph, pieceName: c.pieceName,
          pieceTitle: c.pieceTitle || null, tagline: c.tagline, description: c.description, accentHex: c.accentHex,
          mediaId: mid(c.media.path), mediaAlt: c.media.alt,
          subMediaId: mid(c.subMedia?.path), subMediaAlt: c.subMedia?.alt ?? null,
          drawerMediaId: mid(c.drawerImg), sortOrder: i, ...live,
        }).returning();
        catId.set(c.key, row.id);
        const subs = await tx.insert(s.subEvents).values(c.subs.map((x, j) => ({
          categoryId: row.id, name: x.name, description: x.description, points: x.points, mediaId: mid(x.img), sortOrder: j,
        }))).returning();
        const svcs = await tx.insert(s.categoryServices).values(c.services.map((name, j) => ({ categoryId: row.id, name, sortOrder: j }))).returning();
        track("category", { ...row, subEvents: subs, services: svcs },
          [row.mediaId, row.subMediaId, row.drawerMediaId, ...subs.map((x) => x.mediaId)]);
      }
      const cat = (k?: string) => (k ? catId.get(k) ?? (() => { throw new Error(`no chapter ${k}`); })() : null);

      /* ---- events (the five "first moves" on the journey page) ---- */
      const eventId = new Map<string, number>();
      for (const [i, j] of content.journey.filter((x) => x.kind === "first_move").entries()) {
        const [row] = await tx.insert(s.events).values({
          slug: slugify(j.title), categoryId: cat(j.categoryKey)!, title: j.title, summary: j.body,
          coverMediaId: mid(j.image?.path), coverAlt: j.image?.alt ?? null, sortOrder: i, ...live,
        }).returning();
        eventId.set(j.title, row.id);
        track("event", row, [row.coverMediaId]);
      }

      /* ---- journey ---- */
      for (const kind of ["first_move", "next_move"] as const) {
        for (const [i, j] of content.journey.filter((x) => x.kind === kind).entries()) {
          const [row] = await tx.insert(s.journeyEntries).values({
            kind, categoryId: cat(j.categoryKey)!, eventId: eventId.get(j.title) ?? null,
            kicker: j.kicker, title: j.title, body: j.body, tags: j.tags,
            mediaId: mid(j.image?.path), alt: j.image?.alt ?? null, sortOrder: i, ...live,
          }).returning();
          track("journey_entry", row, [row.mediaId]);
        }
      }

      /* ---- home ---- */
      const homeOrder: Record<string, number> = {};
      for (const h of content.homeItems) {
        const [row] = await tx.insert(s.homeItems).values({
          section: h.section, categoryId: cat(h.categoryKey), mediaId: mid(h.image.path), alt: h.image.alt,
          caption: h.caption ?? null, title: h.title ?? null, subtitle: h.subtitle ?? null,
          labels: h.labels ?? [], isLandscape: h.isLandscape ?? false,
          sortOrder: (homeOrder[h.section] = (homeOrder[h.section] ?? -1) + 1), ...live,
        }).returning();
        track("home_item", row, [row.mediaId]);
      }

      /* ---- gallery ---- */
      const galOrder: Record<string, number> = {};
      for (const g of content.gallery) {
        const [row] = await tx.insert(s.galleryItems).values({
          tab: g.tab, mediaId: g.video ? videoId.get(g.video.driveId)! : mid(g.image.path)!,
          posterMediaId: g.video ? mid(g.image.path) : null, filterTags: g.filterTags, caption: g.caption,
          alt: g.image.alt, infoKicker: g.infoKicker ?? null, infoTitle: g.infoTitle ?? null, isFeature: g.isFeature,
          sortOrder: (galOrder[g.tab] = (galOrder[g.tab] ?? -1) + 1), ...live,
        }).returning();
        track("gallery_item", row, [row.mediaId, row.posterMediaId]);
      }

      /* ---- services ---- */
      const svcOrder: Record<string, number> = {};
      for (const x of content.services) {
        const [row] = await tx.insert(s.services).values({
          group: x.group, title: x.title, description: x.description, points: x.points,
          previewMediaId: mid(x.preview), sortOrder: (svcOrder[x.group] = (svcOrder[x.group] ?? -1) + 1), ...live,
        }).returning();
        track("service", row, [row.previewMediaId]);
      }

      /* ---- testimonials, faq, team ---- */
      for (const [i, t] of content.testimonials.entries()) {
        const [row] = await tx.insert(s.testimonials).values({
          authorName: t.authorName, authorLabel: t.authorLabel, quote: t.quote, poem: t.poem, lang: t.lang,
          mediaId: mid(t.image.path), alt: t.image.alt, sortOrder: i, ...live,
        }).returning();
        track("testimonial", row, [row.mediaId]);
      }
      for (const [i, f] of content.faqs.entries()) {
        const [row] = await tx.insert(s.faqs).values({ ...f, sortOrder: i, ...live }).returning();
        track("faq", row, []);
      }
      for (const [i, m] of content.team.entries()) {
        const [row] = await tx.insert(s.teamMembers).values({ ...m, sortOrder: i, ...live }).returning();
        track("team_member", row, []);
      }

      /* ---- small lists, slots, settings ---- */
      const ciOrder: Record<string, number> = {};
      for (const c of content.contentItems) {
        const [row] = await tx.insert(s.contentItems).values({
          collection: c.collection, data: c.data, mediaId: mid(c.image?.path), alt: c.image?.alt ?? null,
          sortOrder: (ciOrder[c.collection] = (ciOrder[c.collection] ?? -1) + 1), ...live,
        }).returning();
        track("content_item", row, [row.mediaId]);
      }
      for (const m of content.mediaSlots) {
        const [row] = await tx.insert(s.mediaSlots).values({ key: m.key, mediaId: mid(m.image.path)!, alt: m.image.alt, ...live }).returning();
        track("media_slot", { ...row, id: row.key }, [row.mediaId]);
      }
      for (const [key, value] of Object.entries(content.settings)) {
        await tx.insert(s.siteSettings).values({ key, value });
      }

      // .htaccess: /index.html is the only legacy URL that changes (D-1).
      await tx.insert(s.redirects).values({ fromPath: "/index.html", toPath: "/", code: 301 });

      await tx.insert(s.revisions).values(revisionRows);

      const counts = {
        media_images: used.length + unused.length, media_unused: unused.length, media_videos: videoId.size,
        categories: content.categories.length,
        sub_events: content.categories.reduce((n, c) => n + c.subs.length, 0),
        category_services: content.categories.reduce((n, c) => n + c.services.length, 0),
        events: eventId.size, journey_entries: content.journey.length, home_items: content.homeItems.length,
        gallery_items: content.gallery.length, services: content.services.length,
        testimonials: content.testimonials.length, faqs: content.faqs.length, team_members: content.team.length,
        content_items: content.contentItems.length, media_slots: content.mediaSlots.length,
        revisions: revisionRows.length,
      };
      await tx.insert(s.auditLog).values({ action: "seed.import", targetType: "database", details: { version: SEED_VERSION, counts } });
      await tx.insert(s.siteSettings).values({ key: "seed", value: { version: SEED_VERSION, source: "legacy/", at: now.toISOString() } });
      return { skipped: false, counts };
    });
  } finally {
    await pool.end();
  }
}
