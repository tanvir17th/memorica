/**
 * Reads the live (published) content from the database.
 *
 * Rules every public page follows:
 * - Only rows with status "published" and no deleted_at are shown, in
 *   sort_order (then id) order. Unpublished edits in `pending` are ignored.
 * - Child rows (sub-events, chapter services) follow their chapter.
 * - Items that point at an unpublished chapter are left out, because their
 *   chapter number and colour would not exist on the site.
 * - JSON content is validated (src/db/content.ts), and every image placement
 *   must resolve to a ready asset. Anything else throws, so a bad edit fails
 *   the build or keeps the last good page instead of breaking the page.
 */
import { and, asc, eq, is, isNull, sql, type SQL } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { PgTransaction, type PgColumn, type PgTable } from "drizzle-orm/pg-core";
import * as s from "@/db/schema";
import { collections, settings, type Collection, type CollectionData, type SettingKey, type SettingValue } from "@/db/content";
import { mediaLookup, type Img, type Video } from "./media";

export type Database = NodePgDatabase<typeof s>;

export class ContentError extends Error {}

const NUMBER_WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
  "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen", "Twenty"];

/** 1 -> "01" */
export const pad2 = (n: number) => String(n).padStart(2, "0");
/** 8 -> "Eight" (falls back to digits past twenty). */
export const numberWord = (n: number) => NUMBER_WORDS[n] ?? String(n);

type Publishable = PgTable & { status: PgColumn; deletedAt: PgColumn; sortOrder: PgColumn; id?: PgColumn };
const live = (t: Publishable, extra?: SQL) =>
  and(eq(t.status, "published"), isNull(t.deletedAt), extra);
const order = (t: Publishable) => [asc(t.sortOrder), ...(t.id ? [asc(t.id)] : [])];

/* ------------------------------------------------------------- shapes */

export type Chapter = {
  key: string; no: string; type: string; name: string;
  pieceGlyph: string; pieceName: string; pieceTitle: string | null;
  tagline: string; description: string; accent: string;
  media: Img; subMedia: Img | null; drawerImg: Img;
  subs: { name: string; description: string; points: string[]; img: Img | null }[];
  services: string[];
};

export type Item<C extends Collection> = CollectionData<C> & { img: Img | null };

export type Content = Awaited<ReturnType<typeof loadContent>>;

/* -------------------------------------------------------------- loader */

/**
 * Runs the queries side by side on a pool. Inside a transaction (the admin
 * checks every page before it commits) there is one connection, so they run
 * one after another; pg 9 refuses overlapping queries on one connection.
 */
async function all<T extends unknown[]>(db: Database, queries: [...T]): Promise<{ [K in keyof T]: Awaited<T[K]> }> {
  if (!is(db, PgTransaction)) return Promise.all(queries) as Promise<{ [K in keyof T]: Awaited<T[K]> }>;
  const out: unknown[] = [];
  for (const q of queries) out.push(await q);
  return out as { [K in keyof T]: Awaited<T[K]> };
}

export async function loadContent(db: Database) {
  const [
    mediaRows, catRows, subRows, catSvcRows, homeRows, galleryRows, serviceRows,
    journeyRows, testimonialRows, faqRows, teamRows, itemRows, slotRows, settingRows,
  ] = await all(db, [
    db.select().from(s.mediaAssets),
    db.select().from(s.categories).where(live(s.categories)).orderBy(...order(s.categories)),
    db.select().from(s.subEvents).orderBy(asc(s.subEvents.sortOrder), asc(s.subEvents.id)),
    db.select().from(s.categoryServices).orderBy(asc(s.categoryServices.sortOrder), asc(s.categoryServices.id)),
    db.select().from(s.homeItems).where(live(s.homeItems)).orderBy(...order(s.homeItems)),
    db.select().from(s.galleryItems).where(live(s.galleryItems)).orderBy(...order(s.galleryItems)),
    db.select().from(s.services).where(live(s.services)).orderBy(...order(s.services)),
    db.select().from(s.journeyEntries).where(live(s.journeyEntries)).orderBy(...order(s.journeyEntries)),
    db.select().from(s.testimonials).where(live(s.testimonials)).orderBy(...order(s.testimonials)),
    db.select().from(s.faqs).where(live(s.faqs)).orderBy(...order(s.faqs)),
    db.select().from(s.teamMembers).where(live(s.teamMembers)).orderBy(...order(s.teamMembers)),
    db.select().from(s.contentItems).where(live(s.contentItems)).orderBy(...order(s.contentItems)),
    db.select().from(s.mediaSlots).where(live(s.mediaSlots)),
    db.select().from(s.siteSettings).where(sql`${s.siteSettings.key} in ('contact', 'footer', 'page_meta')`),
  ]);
  const m = mediaLookup(mediaRows);
  /** Ready files by their legacy path ("assets/img/..."), for page_meta's link-preview picture (seo.ts). */
  const byLegacyPath = new Map(mediaRows.filter((r) => r.legacyPath && r.status === "ready" && !r.deletedAt).map((r) => [r.legacyPath!, r]));

  /* ---- settings ---- */
  const setting = <K extends SettingKey>(key: K): SettingValue<K> => {
    const row = settingRows.find((r) => r.key === key);
    if (!row) throw new ContentError(`site setting "${key}" is missing`);
    const parsed = settings[key].safeParse(row.value);
    if (!parsed.success) throw new ContentError(`site setting "${key}" is invalid: ${parsed.error.message}`);
    return parsed.data as SettingValue<K>;
  };

  /* ---- chapters ---- */
  const chapters: Chapter[] = catRows.map((c, i) => ({
    key: c.key, no: pad2(i + 1), type: c.type, name: c.name,
    pieceGlyph: c.pieceGlyph, pieceName: c.pieceName, pieceTitle: c.pieceTitle,
    tagline: c.tagline, description: c.description, accent: c.accentHex,
    media: m.img(c.mediaId, c.mediaAlt, `chapter ${c.key}`),
    subMedia: m.optImg(c.subMediaId, c.subMediaAlt, `chapter ${c.key} sub image`),
    drawerImg: m.img(c.drawerMediaId, "", `chapter ${c.key} drawer image`),
    subs: subRows.filter((x) => x.categoryId === c.id).map((x) => ({
      name: x.name, description: x.description, points: x.points,
      img: m.optImg(x.mediaId, "", `sub-event ${x.name}`),
    })),
    services: catSvcRows.filter((x) => x.categoryId === c.id).map((x) => x.name),
  }));
  const chapterById = new Map(catRows.map((c, i) => [c.id, chapters[i]]));
  const chapterOf = (id: number | null) => (id == null ? undefined : chapterById.get(id));

  /* ---- small lists ---- */
  const items = <C extends Collection>(collection: C): Item<C>[] =>
    itemRows.filter((r) => r.collection === collection).map((r) => {
      const parsed = collections[collection].safeParse(r.data);
      if (!parsed.success) throw new ContentError(`${collection} #${r.id} is invalid: ${parsed.error.message}`);
      return { ...(parsed.data as CollectionData<C>), img: m.optImg(r.mediaId, r.alt, `${collection} #${r.id}`) };
    });

  const slot = (key: string): Img => {
    const row = slotRows.find((r) => r.key === key);
    if (!row) throw new ContentError(`image slot "${key}" is missing or unpublished`);
    return m.img(row.mediaId, row.alt, `slot ${key}`);
  };

  /* ---- home ---- */
  const homeOf = (section: (typeof s.homeSection.enumValues)[number]) => homeRows.filter((h) => h.section === section);
  const chapterCards = (section: "chapter_card" | "chapter_card_mini") =>
    homeOf(section).flatMap((h) => {
      const chapter = chapterOf(h.categoryId);
      return chapter ? [{ chapter, img: m.img(h.mediaId, h.alt, `home ${section} #${h.id}`), labels: h.labels }] : [];
    });

  const home = {
    slides: homeOf("hero_slide").map((h) => ({ caption: h.caption ?? "", img: m.img(h.mediaId, h.alt, `hero slide #${h.id}`) })),
    stats: items("home.hero_stats"),
    signs: items("home.manifesto_signs"),
    chapterCards: chapterCards("chapter_card"),
    miniCards: chapterCards("chapter_card_mini"),
    duo: items("home.duo"),
    highlights: homeOf("highlight").map((h) => ({
      caption: h.caption ?? "", title: h.title ?? "", subtitle: h.subtitle ?? "", landscape: h.isLandscape,
      img: m.img(h.mediaId, h.alt, `highlight #${h.id}`),
    })),
    whyFigures: items("home.why_figures"),
    reasons: items("home.reasons"),
    process: items("home.process"),
    testimonials: testimonialRows.map((t) => ({
      authorName: t.authorName, authorLabel: t.authorLabel, quote: t.quote, lang: t.lang,
      poem: t.poem ? t.poem.split("\n") : null,
      img: m.img(t.mediaId, t.alt, `testimonial #${t.id}`),
    })),
    faqs: faqRows.map((f) => ({ question: f.question, answer: f.answer })),
  };

  /* ---- gallery ---- */
  const tab = (t: "photos" | "reels" | "videos") => galleryRows.filter((g) => g.tab === t);
  const clip = (g: (typeof galleryRows)[number]): { video: Video; poster: Img; caption: string; kicker: string; title: string; feature: boolean } => ({
    video: m.video(g.mediaId, `gallery ${g.tab} #${g.id}`),
    poster: m.img(g.posterMediaId, g.alt, `gallery ${g.tab} #${g.id} poster`),
    caption: g.caption, kicker: g.infoKicker ?? "", title: g.infoTitle ?? "", feature: g.isFeature,
  });
  const gallery = {
    photos: tab("photos").map((g) => ({ img: m.img(g.mediaId, g.alt, `gallery photo #${g.id}`), caption: g.caption, tags: g.filterTags })),
    reels: tab("reels").map(clip),
    videos: tab("videos").map(clip),
  };

  /* ---- services ---- */
  const svc = (group: "social" | "events") => serviceRows.filter((x) => x.group === group).map((x) => ({
    title: x.title, description: x.description, points: x.points,
    preview: m.img(x.previewMediaId, "", `service ${x.title}`).src,
  }));
  const services = { social: svc("social"), events: svc("events") };

  /* ---- journey ---- */
  const journeyOf = (kind: "first_move" | "next_move") => journeyRows.filter((j) => j.kind === kind).flatMap((j) => {
    const chapter = chapterOf(j.categoryId);
    return chapter ? [{
      chapter, kicker: j.kicker, title: j.title, body: j.body, tags: j.tags,
      img: m.optImg(j.mediaId, j.alt, `journey #${j.id}`),
    }] : [];
  });

  return {
    contact: setting("contact"),
    footer: setting("footer"),
    pageMeta: setting("page_meta"),
    chapters,
    home,
    gallery,
    services,
    journey: { firsts: journeyOf("first_move"), nexts: journeyOf("next_move") },
    team: teamRows.map((t) => ({ name: t.name, role: t.role, initials: t.initials, isLead: t.isLead, badge: t.badge })),
    items,
    slot,
    assetAt: (path: string) => byLegacyPath.get(path) ?? null,
  };
}
