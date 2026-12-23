/**
 * Sprint 7: what search engines and link previews read (SEO-103, SEO-104,
 * SEO-105, SEO-106, SEO-111, SEC-107). The helpers on their own, then against
 * the seeded database: the page data, the sitemap's "last changed" time and
 * its gallery pictures. Database changes run in a transaction that is rolled back.
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { migrateUp } from "@/db/migrator";
import { seedDatabase } from "@/seed/seed";
import { loadContent, type Content, type Database } from "@/data/load";
import { absolute, jsonLdText, postalAddress, seoFor, shareImage } from "@/data/seo";
import { PAGE_PATHS } from "@/admin/types";
import type { PageKey } from "@/db/content";
import { galleryPhotoUrls, lastContentChange, robotsTxt, sitemapXml, SITEMAP_PAGES } from "@/server/sitemap";
import { freshTestDatabase, query } from "./helpers";

const ORIGIN = "https://www.memorica.events";
type Asset = typeof schema.mediaAssets.$inferSelect;

const asset = (over: Partial<Asset>): Asset => ({
  id: "00000000-0000-4000-8000-000000000001", kind: "image", provider: "local", publicId: null, providerVersion: null,
  format: null, legacyPath: null, status: "ready", deletedAt: null, width: 1600, height: 1067, ...over,
}) as Asset;

describe("helpers", () => {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  afterEach(() => {
    process.env.CLOUDINARY_CLOUD_NAME = cloud;
  });

  it("makes site paths absolute and leaves full addresses alone", () => {
    expect(absolute("/", ORIGIN)).toBe(`${ORIGIN}/`);
    expect(absolute("/about.html", ORIGIN)).toBe(`${ORIGIN}/about.html`);
    expect(absolute("assets/img/a b.webp", ORIGIN)).toBe(`${ORIGIN}/assets/img/a%20b.webp`);
    expect(absolute("https://res.cloudinary.com/x/y.jpg", ORIGIN)).toBe("https://res.cloudinary.com/x/y.jpg");
  });

  it("reads the contact address lines as a postal address, and keeps unknown shapes as text", () => {
    expect(postalAddress(["10, RCRC Road, Courtpara,", "Kushtia-7000, Bangladesh"])).toEqual({
      "@type": "PostalAddress", streetAddress: "10, RCRC Road, Courtpara", addressLocality: "Kushtia", postalCode: "7000", addressCountry: "BD",
    });
    expect(postalAddress(["House 4, Road 2", "Dhaka - 1212, Bangladesh"])).toMatchObject({ addressLocality: "Dhaka", postalCode: "1212", addressCountry: "BD" });
    expect(postalAddress(["1 High Street", "London-12345, United Kingdom"]).addressCountry).toBe("United Kingdom");
    expect(postalAddress(["Courtpara, Kushtia"])).toEqual({ "@type": "PostalAddress", streetAddress: "Courtpara, Kushtia" });
    expect(postalAddress(["Line one,", "Line two"])).toEqual({ "@type": "PostalAddress", streetAddress: "Line one, Line two" });
  });

  it("escapes JSON-LD so it can't close its <script>", () => {
    const data = { name: "</script><img src=x onerror=alert(1)> & co" };
    const text = jsonLdText(data);
    expect(text).not.toMatch(/[<>&]/);
    expect(JSON.parse(text)).toEqual(data);
  });

  it("picks the link-preview picture: none, a full address, a 1200×630 JPEG crop from Cloudinary, or the site file", () => {
    process.env.CLOUDINARY_CLOUD_NAME = "demo-cloud";
    const files = new Map<string, Asset>([
      ["assets/img/cloud.webp", asset({ provider: "cloudinary", publicId: "memorica/site/img/cloud", providerVersion: "123", format: "webp", legacyPath: "assets/img/cloud.webp" })],
      ["assets/img/local.webp", asset({ legacyPath: "assets/img/local.webp" })],
    ]);
    const at = (p: string) => files.get(p) ?? null;
    expect(shareImage("  ", ORIGIN, at)).toBeNull();
    expect(shareImage("https://example.com/card.jpg", ORIGIN, at)).toEqual({ url: "https://example.com/card.jpg", width: null, height: null });
    expect(shareImage("assets/img/cloud.webp", ORIGIN, at)).toEqual({
      url: "https://res.cloudinary.com/demo-cloud/image/upload/c_fill,w_1200,h_630,q_auto/v123/memorica/site/img/cloud.jpg", width: 1200, height: 630,
    });
    expect(shareImage("/assets/img/cloud.webp", ORIGIN, at)?.width).toBe(1200);
    expect(shareImage("assets/img/local.webp", ORIGIN, at)).toEqual({ url: `${ORIGIN}/assets/img/local.webp`, width: null, height: null });
    expect(shareImage("assets/img/unknown.png", ORIGIN, at)).toEqual({ url: `${ORIGIN}/assets/img/unknown.png`, width: null, height: null });
  });

  it("writes the sitemap: the seven pages, lastmod without milliseconds, gallery pictures, escaped addresses", () => {
    const out = sitemapXml(ORIGIN, new Date("2026-12-22T11:45:08.123Z"), { gallery: ["https://res.cloudinary.com/c/a.webp?x=1&y=2"] });
    expect(SITEMAP_PAGES).toEqual(["index", "events", "services", "gallery", "journey", "about", "contact"]);
    expect(out.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">')).toBe(true);
    expect([...out.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])).toEqual(SITEMAP_PAGES.map((p) => absolute(PAGE_PATHS[p], ORIGIN)));
    expect(out.match(/<lastmod>2026-12-22T11:45:08Z<\/lastmod>/g)).toHaveLength(7);
    expect(out).toContain("<image:image><image:loc>https://res.cloudinary.com/c/a.webp?x=1&amp;y=2</image:loc></image:image>");
    expect(out.match(/<image:image>/g)).toHaveLength(1);
    expect(out).not.toContain("not-found");
    expect(sitemapXml(ORIGIN, null, {})).not.toContain("<lastmod>");
  });

  it("writes robots.txt: everything allowed, the sitemap named, nothing about the admin", () => {
    expect(robotsTxt(ORIGIN)).toBe(`User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
    expect(robotsTxt(ORIGIN)).not.toMatch(/studio|admin|login|preview/i);
  });
});

describe("with the seeded database", () => {
  let url: string;

  beforeAll(async () => {
    url = await freshTestDatabase("seo");
    await migrateUp(url);
    await seedDatabase(url);
  });

  /** Runs `fn` on one connection inside a transaction that is rolled back afterwards. */
  async function inTransaction<T>(sql: string[], fn: (db: Database) => Promise<T>): Promise<T> {
    const pool = new Pool({ connectionString: url, max: 1, idleTimeoutMillis: 0 });
    try {
      await pool.query("begin");
      for (const q of sql) await pool.query(q);
      return await fn(drizzle(pool, { schema }));
    } finally {
      await pool.query("rollback").catch(() => {});
      await pool.end();
    }
  }
  const content = (): Promise<Content> => inTransaction([], (db) => loadContent(db));
  const graphOf = (jsonLd: string) => (JSON.parse(jsonLd) as { "@context": string; "@graph": Record<string, unknown>[] });

  it("gives every page its own canonical address and the business details; the 404 page gets nothing", async () => {
    const c = await content();
    expect(seoFor(c, "404", ORIGIN)).toBeNull();
    for (const page of SITEMAP_PAGES) {
      const seo = seoFor(c, page as PageKey, ORIGIN)!;
      expect(seo.url).toBe(page === "index" ? `${ORIGIN}/` : `${ORIGIN}${PAGE_PATHS[page]}`);
      const ld = graphOf(seo.jsonLd);
      expect(ld["@context"]).toBe("https://schema.org");
      const business = ld["@graph"][0];
      expect(business).toMatchObject({
        "@type": "LocalBusiness", "@id": `${ORIGIN}/#business`, name: "Memorica", url: `${ORIGIN}/`, logo: `${ORIGIN}/assets/brand/logo.png`,
        email: c.contact.email, telephone: c.contact.phones[0].tel, sameAs: [c.contact.facebook.url, c.contact.instagram.url],
        address: { "@type": "PostalAddress", addressLocality: "Kushtia", postalCode: "7000", addressCountry: "BD" },
        description: c.pageMeta.index.description,
      });
      expect(ld["@graph"].some((n) => n["@type"] === "WebSite")).toBe(page === "index");
      expect(ld["@graph"].some((n) => n["@type"] === "ImageGallery")).toBe(page === "gallery");
      // The seed's pictures are the legacy files (no Cloudinary): the site file's absolute address.
      expect(seo.image).toEqual({ url: absolute(c.pageMeta[page as PageKey].ogImage, ORIGIN), width: null, height: null });
    }
  });

  it("lists the gallery's live photos in the gallery page's JSON-LD and in the sitemap, in page order", async () => {
    const live = await query<{ n: number }>(url, "select count(*)::int as n from gallery_items where tab = 'photos' and status = 'published' and deleted_at is null");
    const c = await content();
    const gallery = graphOf(seoFor(c, "gallery", ORIGIN)!.jsonLd)["@graph"].find((n) => n["@type"] === "ImageGallery")!;
    const images = gallery.image as { "@type": string; contentUrl: string; caption?: string }[];
    expect(images).toHaveLength(live[0].n);
    expect(images.map((i) => i.contentUrl)).toEqual(c.gallery.photos.map((p) => absolute(p.img.src, ORIGIN)));
    expect(images.every((i) => i["@type"] === "ImageObject" && i.contentUrl.startsWith(`${ORIGIN}/assets/`))).toBe(true);
    expect(gallery).toMatchObject({ url: `${ORIGIN}/gallery.html`, name: c.pageMeta.gallery.title });

    const urls = await inTransaction([], (db) => galleryPhotoUrls(db, ORIGIN));
    expect(urls).toEqual(images.map((i) => i.contentUrl));
    const fewer = await inTransaction(
      ["update gallery_items set status = 'trashed', deleted_at = now() where id = (select id from gallery_items where tab = 'photos' and status = 'published' order by sort_order, id limit 1)"],
      (db) => galleryPhotoUrls(db, ORIGIN),
    );
    expect(fewer).toEqual(urls.slice(1));
  });

  it("moves the sitemap's lastmod on publish, removal, unpublish and settings changes, not on draft edits", async () => {
    const base = await inTransaction([], lastContentChange);
    expect(base).toBeInstanceOf(Date);
    const later = "2030-01-02T03:04:05Z";
    const oneFaq = "(select id from faqs where status = 'published' order by id limit 1)";
    const at = (sql: string) => inTransaction([sql], lastContentChange).then((d) => d?.toISOString());

    // A draft edit of a published question: the live page doesn't change.
    expect(await at(`update faqs set pending = '{"question":"Draft"}', updated_at = '${later}' where id = ${oneFaq}`)).toBe(base!.toISOString());
    // Published (or reordered) with nothing pending.
    expect(await at(`update faqs set updated_at = '${later}', published_at = '${later}' where id = ${oneFaq}`)).toBe("2030-01-02T03:04:05.000Z");
    // Removed from the site.
    expect(await at(`update faqs set status = 'trashed', deleted_at = '${later}' where id = ${oneFaq}`)).toBe("2030-01-02T03:04:05.000Z");
    // Unpublished.
    expect(await at(`update faqs set status = 'unpublished', updated_at = '${later}' where id = ${oneFaq}`)).toBe("2030-01-02T03:04:05.000Z");
    // Contact details changed.
    expect(await at(`update site_settings set updated_at = '${later}' where key = 'contact'`)).toBe("2030-01-02T03:04:05.000Z");
    // A setting that isn't on the pages doesn't count.
    expect(await at(`update site_settings set updated_at = '${later}' where key = 'seed'`)).toBe(base!.toISOString());
  });
});
