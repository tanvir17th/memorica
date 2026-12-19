/**
 * Sprint 3: pages are built from the database.
 * Each test changes rows inside a transaction (rolled back afterwards),
 * renders the real page components and checks that the output follows the
 * data: edits show up, unpublished/trashed rows disappear, order follows
 * sort_order, unpublished edits (`pending`) are ignored, and bad data fails.
 */
import * as cheerio from "cheerio";
import { drizzle } from "drizzle-orm/node-postgres";
import { readFileSync } from "node:fs";
import { Pool } from "pg";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { migrateUp } from "@/db/migrator";
import { seedDatabase } from "@/seed/seed";
import { ContentError, loadContent, type Content } from "@/data/load";
import { MediaError } from "@/data/media";
import { pages } from "@/data/pages";
import { SiteLayout } from "@/components/site/SiteLayout";
import HomeView from "@/views/home";
import EventsView, { subEventsJson } from "@/views/events";
import GalleryView from "@/views/gallery";
import ServicesView from "@/views/services";
import JourneyView from "@/views/journey";
import AboutView from "@/views/about";
import ContactView from "@/views/contact";
import { freshTestDatabase } from "./helpers";

let url: string;

beforeAll(async () => {
  url = await freshTestDatabase("pages");
  await migrateUp(url);
  await seedDatabase(url);
});

/**
 * Applies `sql` in a transaction, loads the content, then rolls back.
 * A one-connection pool keeps every query (including loadContent's parallel
 * ones, which the pool queues) inside the same transaction.
 */
async function withChanges<T>(sql: string[], fn: (c: Content) => T | Promise<T>): Promise<T> {
  const pool = new Pool({ connectionString: url, max: 1, idleTimeoutMillis: 0 });
  try {
    await pool.query("begin");
    for (const q of sql) await pool.query(q);
    return await fn(await loadContent(drizzle(pool, { schema })));
  } finally {
    await pool.query("rollback").catch(() => {});
    await pool.end();
  }
}

const VIEWS = {
  index: HomeView, events: EventsView, gallery: GalleryView, services: ServicesView,
  journey: JourneyView, about: AboutView, contact: ContactView,
} as const;

/** Renders a page (header, menu, content, footer) the way the site does. */
function render(page: keyof typeof VIEWS, c: Content) {
  const props = pages[page](c);
  const View = VIEWS[page] as (p: typeof props) => React.ReactNode;
  return cheerio.load(renderToStaticMarkup(<SiteLayout site={props.site}><View {...props} /></SiteLayout>));
}
const page = (page: keyof typeof VIEWS, sql: string[] = []) => withChanges(sql, (c) => render(page, c));
const texts = ($: cheerio.CheerioAPI, sel: string) => $(sel).map((_, e) => $(e).text()).get();

describe("pages read from the database", () => {
  it("renders the seeded content like legacy (spot checks)", async () => {
    const $ = await page("index");
    expect($(".hero-slide")).toHaveLength(5);
    expect($(".hero-count").text()).toBe("01 / 05");
    expect(texts($, ".faq-q > span:nth-child(2)")[0]).toBe("What makes Memorica different from other event agencies?");
    expect($(".see-more-shadow span").text()).toBe("See all 8 events");
    const ev = await page("events");
    expect(ev("#wedding .chapter-kicker").text()).toBe("No. 01 · Chapter 01 of EightPawn — The Opening Move");
    expect(ev(".site-footer a[href='events.html']").last().text()).toBe("Eight Event Chapters");
  });

  it("the drawer data is byte-identical to the legacy inline JSON", async () => {
    const legacy = cheerio.load(readFileSync("legacy/events.html", "utf8"))("#sub-events").text();
    await withChanges([], (c) => expect(subEventsJson(c.chapters)).toBe(legacy));
  });

  it("an edited FAQ shows up", async () => {
    const $ = await page("index", ["update faqs set question = 'Do you travel?' where sort_order = 1"]);
    expect(texts($, ".faq-q > span:nth-child(2)")[1]).toBe("Do you travel?");
  });

  it("an unpublished gallery photo disappears and the tab count follows", async () => {
    const before = await page("gallery");
    const $ = await page("gallery", [
      "update gallery_items set status = 'unpublished' where tab = 'photos' and sort_order = 0",
    ]);
    expect(before('[data-tab="photos"] sup').text()).toBe("41");
    expect($('[data-tab="photos"] sup').text()).toBe("40");
    expect($(".m-item")).toHaveLength(40);
    expect($(".m-item").first().attr("data-src")).not.toBe(before(".m-item").first().attr("data-src"));
  });

  it("a trashed testimonial disappears, and the counter follows", async () => {
    const $ = await page("index", ["update testimonials set deleted_at = now(), status = 'trashed' where sort_order = 4"]);
    expect($("article.review")).toHaveLength(4);
    expect($(".reviews-media img")).toHaveLength(4);
    expect($(".review-count").text()).toBe("01 / 04");
  });

  it("order follows sort_order", async () => {
    const $ = await page("index", [
      "update home_items set sort_order = case sort_order when 0 then 1 when 1 then 0 end where section = 'hero_slide' and sort_order in (0, 1)",
    ]);
    expect($(".hero-slide").first().attr("data-caption")).toBe("Sweet beginnings — Imrose & Farsad");
    expect($(".hero-slide img").first().attr("fetchpriority")).toBe("high");
    expect($(".hero-caption").text()).toBe("Sweet beginnings — Imrose & Farsad");
  });

  it("unpublished edits (pending) are not shown", async () => {
    const $ = await page("index", [`update faqs set pending = '{"question": "DRAFT"}'::jsonb where sort_order = 0`]);
    expect($.html()).not.toContain("DRAFT");
  });

  it("draft rows are not shown", async () => {
    const $ = await page("about", ["update team_members set status = 'draft' where name = 'Debjani Roy'"]);
    expect(texts($, ".member h3")).not.toContain("Debjani Roy");
    expect($(".member")).toHaveLength(10);
  });

  it("an unpublished chapter disappears everywhere and numbering follows", async () => {
    const hide = ["update categories set status = 'unpublished' where key = 'academic'"];
    const ev = await page("events", hide);
    expect(ev("section.chapter")).toHaveLength(7);
    expect(ev("#academic")).toHaveLength(0);
    expect(ev("#charity .chapter-kicker").text()).toBe("No. 04 · Chapter 04 of SevenQueen — The Move of Compassion");
    expect(ev("#charity").hasClass("flip")).toBe(true);
    expect(JSON.parse(ev("#sub-events").text()).academic).toBeUndefined();
    const home = await page("index", hide);
    expect(home(".chapters-half a[href='events.html#academic']")).toHaveLength(0);
    expect(home(".chapters-half .no").first().text()).toBe("No. 06 · Bishop");
    expect(home(".site-footer a[href='events.html']").last().text()).toBe("Seven Event Chapters");
    const contact = await page("contact", hide);
    expect(texts(contact, "#f-type option")).not.toContain("Academic Event");
    const journey = await page("journey", hide);
    expect(journey("article.first")).toHaveLength(4);
  });

  it("contact settings feed the header menu, footer, CTA and contact page", async () => {
    const sql = [`update site_settings set value = jsonb_set(value, '{email}', '"team@example.com"') where key = 'contact'`];
    const $ = await page("contact", sql);
    expect($(".menu-foot a[href^='mailto:']").text()).toBe("team@example.com");
    expect($(".site-footer a[href='mailto:team@example.com']")).toHaveLength(2);
    expect($(".contact-list b").first().text()).toBe("team@example.com");
    expect($(".form-foot p").text()).toContain("team@example.com");
    expect($.html()).not.toContain("hello@memorica.events");
  });

  it("services: the count on each switch follows the published rows", async () => {
    const $ = await page("services", ["update services set status = 'unpublished' where \"group\" = 'social' and sort_order = 9"]);
    expect($('.switch-btn[href="#social"] .switch-count').text()).toBe("9 services");
    expect($("#social .svc-row")).toHaveLength(9);
  });

  it("invalid content fails loudly instead of rendering", async () => {
    await expect(withChanges([`update content_items set data = '{"title": ""}'::jsonb where collection = 'home.reasons' and sort_order = 0`], () => {}))
      .rejects.toThrow(ContentError);
    await expect(withChanges([`update site_settings set value = '{"email": "nope"}'::jsonb where key = 'contact'`], () => {}))
      .rejects.toThrow(/site setting "contact" is invalid/);
  });

  it("a placement pointing at a trashed image fails loudly", async () => {
    await expect(withChanges([
      "update media_assets set status = 'trashed', deleted_at = now() where id = (select media_id from media_slots where key = 'home.cta')",
    ], () => {})).rejects.toThrow(MediaError);
  });

  it("a missing image slot fails loudly", async () => {
    await expect(withChanges(["update media_slots set status = 'unpublished' where key = 'about.cta'"], (c) => pages.about(c)))
      .rejects.toThrow(/image slot "about.cta"/);
  });
});
