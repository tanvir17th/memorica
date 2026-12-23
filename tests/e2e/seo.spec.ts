/**
 * Sprint 7: /robots.txt and /sitemap.xml on the production build (SEO-105,
 * SEO-106, SEC-107). The static site had neither (Hostinger answered 404).
 */
import { expect, test } from "@playwright/test";
import * as cheerio from "cheerio";
import { NEXT, PAGES } from "./sites";

/** SITE_URL of the e2e build (next-server.ts). */
const SITE = "https://www.memorica.events";

test("robots.txt allows crawling, names the sitemap and nothing else", async ({ request }) => {
  const r = await request.get(`${NEXT}/robots.txt`);
  expect(r.status()).toBe(200);
  expect(r.headers()["content-type"]).toBe("text/plain; charset=utf-8");
  expect(await r.text()).toBe(`User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
});

test("sitemap.xml lists the seven pages with lastmod, and the gallery's photos", async ({ request }) => {
  const r = await request.get(`${NEXT}/sitemap.xml`);
  expect(r.status()).toBe(200);
  expect(r.headers()["content-type"]).toBe("application/xml; charset=utf-8");
  expect(r.headers()["cache-control"]).toBe("public, max-age=0, s-maxage=60");
  const xml = await r.text();
  const pages = PAGES.filter((p) => p.key !== "404");
  expect([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).sort()).toEqual(pages.map((p) => `${SITE}${p.next}`).sort());
  expect(xml.match(/<lastmod>\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ<\/lastmod>/g)).toHaveLength(pages.length);
  expect(xml).not.toMatch(/studio|admin|login|preview|not-found/i);

  // The image entries are exactly the photos the gallery page shows (Photos tab), in order.
  const $ = cheerio.load(await (await request.get(`${NEXT}/gallery.html`)).text());
  const photos = $('[data-panel="photos"] img').map((_, i) => $(i).attr("src") ?? "").get();
  const images = [...xml.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map((m) => m[1].replace(/&amp;/g, "&"));
  expect(photos.length).toBeGreaterThan(0);
  expect(images).toEqual(photos.map((src) => (src.startsWith("http") ? src : `${SITE}/${src.replace(/^\/+/, "")}`)));
});
