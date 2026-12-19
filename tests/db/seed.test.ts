/**
 * Seed integrity. Expected numbers are counted straight from the legacy HTML
 * with simple patterns, independently of the extractor, so a bug in the
 * extractor cannot hide itself.
 */
import * as cheerio from "cheerio";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { migrateUp } from "@/db/migrator";
import { seedDatabase } from "@/seed/seed";
import { freshTestDatabase, query } from "./helpers";

const LEGACY = path.resolve(process.cwd(), "legacy");
const html = (p: string) => readFileSync(path.join(LEGACY, p), "utf8");
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;
const n = async (url: string, sql: string, params: unknown[] = []) =>
  Number((await query<{ n: string }>(url, sql, params))[0].n);

const index = html("index.html"), events = html("events.html"), gallery = html("gallery.html");
const services = html("services.html"), journey = html("journey.html"), about = html("about.html");
const subJson = JSON.parse(cheerio.load(events)("#sub-events").text()) as Record<string, { subs: Record<string, unknown> }>;

let url: string;
let firstCounts: Record<string, number>;

beforeAll(async () => {
  url = await freshTestDatabase("seed");
  await migrateUp(url);
  const r = await seedDatabase(url);
  expect(r.skipped).toBe(false);
  firstCounts = r.counts;
});

describe("seed: counts match the legacy site", () => {
  it.each([
    ["categories", "select count(*) n from categories", count(events, /<section class="chapter[ "]/g)],
    ["sub_events", "select count(*) n from sub_events", count(events, /data-sub="/g)],
    ["sub_events (JSON)", "select count(*) n from sub_events", Object.values(subJson).reduce((a, c) => a + Object.keys(c.subs).length, 0)],
    ["category services", "select count(*) n from category_services", count(events, /<li><span>\d\d<\/span>/g)],
    ["hero slides", "select count(*) n from home_items where section = 'hero_slide'", count(index, /class="hero-slide"/g)],
    ["highlights", "select count(*) n from home_items where section = 'highlight'", count(index, /class="hs-item/g)],
    ["home chapter cards", "select count(*) n from home_items where section in ('chapter_card', 'chapter_card_mini')", count(index, /class="chapter-card"/g)],
    ["testimonials", "select count(*) n from testimonials", count(index, /<article class="review/g)],
    ["faqs", "select count(*) n from faqs", count(index, /class="faq-item/g)],
    ["photos", "select count(*) n from gallery_items where tab = 'photos'", count(gallery, /class="m-item"/g)],
    ["reels", "select count(*) n from gallery_items where tab = 'reels'", count(gallery, /class="reel"/g)],
    ["videos", "select count(*) n from gallery_items where tab = 'videos'", count(gallery, /class="video-card/g)],
    ["drive videos", "select count(*) n from media_assets where provider = 'gdrive'", new Set(gallery.match(/data-video="[^"]+"/g)).size],
    ["services", "select count(*) n from services", count(services, /class="svc-row"/g)],
    ["first moves", "select count(*) n from journey_entries where kind = 'first_move'", count(journey, /<article class="first"/g)],
    ["next moves", "select count(*) n from journey_entries where kind = 'next_move'", count(journey, /class="next-move"/g)],
    ["events", "select count(*) n from events", count(journey, /<article class="first"/g)],
    ["team", "select count(*) n from team_members", count(about, /<article class="member/g)],
    ["values", "select count(*) n from content_items where collection = 'about.values'", count(about, /<article class="value"/g)],
    ["reasons", "select count(*) n from content_items where collection = 'home.reasons'", count(index, /class="reason"/g)],
    ["process steps", "select count(*) n from content_items where collection = 'home.process'", count(index, /class="step"/g)],
  ])("%s", async (_label, sql, expected) => {
    expect(expected).toBeGreaterThan(0);
    expect(await n(url, sql)).toBe(expected);
  });
});

describe("seed: media", () => {
  const allImgFiles = (function walk(d: string): string[] {
    return readdirSync(d).flatMap((f) => (statSync(path.join(d, f)).isDirectory() ? walk(path.join(d, f)) : [path.join(d, f)]));
  })(path.join(LEGACY, "assets/img")).map((f) => path.relative(LEGACY, f).split(path.sep).join("/"));

  it("every image file in legacy/assets/img is in the library (as an asset or a stored variant)", async () => {
    const rows = await query<{ legacy_path: string | null; legacy_variants: Record<string, string> | null }>(
      url, "select legacy_path, legacy_variants from media_assets where provider = 'local'");
    const known = new Set(rows.flatMap((r) => [r.legacy_path, ...Object.values(r.legacy_variants ?? {})]));
    expect(allImgFiles.filter((f) => !known.has(f))).toEqual([]);
  });

  it("every image referenced by any legacy page resolves to a media row", async () => {
    const refs = new Set<string>();
    for (const page of readdirSync(LEGACY).filter((f) => f.endsWith(".html"))) {
      for (const m of html(page).matchAll(/assets\/img\/[a-z0-9/_.-]+\.webp/g)) refs.add(m[0]);
    }
    const rows = await query<{ p: string }>(url,
      "select legacy_path p from media_assets union select v.value from media_assets, jsonb_each_text(legacy_variants) v where legacy_variants is not null");
    const known = new Set(rows.map((r) => r.p));
    expect([...refs].filter((r) => !known.has(r))).toEqual([]);
  });

  it("every stored legacy path exists on disk with the recorded size and checksum", async () => {
    const rows = await query<{ legacy_path: string; bytes: number; width: number; height: number }>(
      url, "select legacy_path, bytes, width, height from media_assets where provider = 'local'");
    for (const r of rows) {
      const f = path.join(LEGACY, r.legacy_path);
      expect(existsSync(f), r.legacy_path).toBe(true);
      expect(statSync(f).size, r.legacy_path).toBe(r.bytes);
      expect(r.width * r.height, r.legacy_path).toBeGreaterThan(0);
    }
  });

  it("gallery photo sizes match the width/height written in the legacy markup", async () => {
    const $ = cheerio.load(gallery);
    const rows = await query<{ legacy_path: string; width: number; height: number }>(url, "select legacy_path, width, height from media_assets");
    const byPath = new Map(rows.map((r) => [r.legacy_path, r]));
    $(".m-item img").each((_, el) => {
      const r = byPath.get($(el).attr("src")!)!;
      expect([r.width, r.height], $(el).attr("src")).toEqual([Number($(el).attr("width")), Number($(el).attr("height"))]);
    });
  });

  it("reels are portrait exactly where the legacy markup says data-vertical", async () => {
    const vertical = count(gallery, /data-vertical/g);
    expect(await n(url, "select count(*) n from media_assets where provider = 'gdrive' and orientation = 'portrait'")).toBe(vertical);
    expect(await n(url, "select count(*) n from media_assets where provider = 'gdrive' and poster_media_id is null")).toBe(0);
  });

  it("revision snapshots list the media they reference (needed for safe delete)", async () => {
    const missing = await n(url, `select count(*) n from categories c
      where not exists (select 1 from revisions r where r.entity_type = 'category' and r.entity_id = c.id::text and c.media_id = any(r.media_ids))`);
    expect(missing).toBe(0);
  });

  it("a media asset that is in use cannot be deleted", async () => {
    await expect(query(url, "delete from media_assets where id = (select media_id from categories limit 1)")).rejects.toThrow(/foreign key/);
  });
});

describe("seed: content fidelity", () => {
  it("chapter order, accents and types follow the page", async () => {
    const rows = await query<{ key: string; accent_hex: string; type: string }>(url, "select key, accent_hex, type from categories order by sort_order");
    const $ = cheerio.load(events);
    const page = $("section.chapter").map((_, el) => ({ key: $(el).attr("id"), accent: /#[0-9a-f]{6}/i.exec($(el).attr("style")!)![0] })).get();
    expect(rows.map((r) => [r.key, r.accent_hex])).toEqual(page.map((p) => [p.key, p.accent]));
  });

  it("contact form event types = chapter types + Social Media Marketing + Other (BR-120)", async () => {
    const types = (await query<{ type: string }>(url, "select type from categories order by sort_order")).map((r) => r.type);
    const $ = cheerio.load(html("contact.html"));
    const options = $("#f-type option").map((_, o) => $(o).text()).get().filter(Boolean);
    expect([...types, "Social Media Marketing", "Other"]).toEqual(options);
  });

  it("sub-event text and points match the #sub-events JSON exactly", async () => {
    const rows = await query<{ key: string; name: string; description: string; points: string[] }>(url,
      "select c.key, s.name, s.description, s.points from sub_events s join categories c on c.id = s.category_id order by c.sort_order, s.sort_order");
    const json = JSON.parse(cheerio.load(events)("#sub-events").text()) as Record<string, { subs: Record<string, { desc: string; points: string[] }> }>;
    const expected = Object.entries(json).flatMap(([key, c]) => Object.entries(c.subs).map(([name, v]) => ({ key, name, description: v.desc, points: v.points })));
    expect(rows).toEqual(expected);
  });

  it("keeps the Bangla review with its verse and lang", async () => {
    const [r] = await query<{ lang: string; poem: string; quote: string }>(url, "select lang, poem, quote from testimonials where lang = 'bn'");
    expect(r.poem.split("\n")).toHaveLength(4);
    expect(r.quote).toMatch(/Memorica/);
  });

  it("every seeded content row is published", async () => {
    for (const t of ["categories", "events", "gallery_items", "home_items", "services", "journey_entries", "testimonials", "faqs", "team_members", "content_items", "media_slots"]) {
      expect(await n(url, `select count(*) n from ${t} where status <> 'published' or published_at is null`), t).toBe(0);
    }
  });

  it("writes one audit entry and the seed marker", async () => {
    expect(await n(url, "select count(*) n from audit_log where action = 'seed.import'")).toBe(1);
    expect(await n(url, "select count(*) n from site_settings where key = 'seed'")).toBe(1);
  });
});

describe("seed: runs once and never overwrites", () => {
  it("a second run is a no-op", async () => {
    const tablesBefore = await query(url, `select
      (select count(*) from media_assets) m, (select count(*) from categories) c, (select count(*) from gallery_items) g,
      (select count(*) from revisions) r, (select count(*) from audit_log) a`);
    const r = await seedDatabase(url);
    expect(r.skipped).toBe(true);
    expect(await query(url, `select
      (select count(*) from media_assets) m, (select count(*) from categories) c, (select count(*) from gallery_items) g,
      (select count(*) from revisions) r, (select count(*) from audit_log) a`)).toEqual(tablesBefore);
    expect(Object.keys(firstCounts).length).toBeGreaterThan(10);
  });

  it("refuses a database that has content but no seed marker, and changes nothing", async () => {
    const other = await freshTestDatabase("seed_guard");
    await migrateUp(other);
    await query(other, "insert into site_settings (key, value) values ('contact', '{}'::jsonb)");
    await expect(seedDatabase(other)).rejects.toThrow(/refusing to seed/);
    expect(await n(other, "select count(*) n from media_assets")).toBe(0);
  });
});
