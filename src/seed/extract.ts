/**
 * Reads the static site in legacy/ and returns its content as plain data.
 *
 * Nothing is typed in by hand: every string comes from the HTML. Text fields
 * must be plain text — if one unexpectedly contains markup, extraction fails
 * instead of silently dropping it. Values the new templates will derive
 * (chapter numbers, "No. 01 · Pawn — …" labels, taglines on home cards) are
 * checked against the legacy text here, so a mismatch is caught now rather
 * than as a visual diff later.
 */
import * as cheerio from "cheerio";
import type { AnyNode, Element } from "domhandler";
import { readFileSync } from "node:fs";
import path from "node:path";

type $T = cheerio.CheerioAPI;
type Sel = cheerio.Cheerio<AnyNode>;

export type ImageRef = { path: string; alt: string };

export type LegacyCategory = {
  key: string; type: string; name: string;
  pieceGlyph: string; pieceName: string; pieceTitle: string;
  tagline: string; description: string; accentHex: string;
  media: ImageRef; subMedia: ImageRef | null; drawerImg: string;
  subs: { name: string; description: string; points: string[]; img: string | null }[];
  services: string[];
};

export type LegacyContent = {
  categories: LegacyCategory[];
  homeItems: {
    section: "hero_slide" | "highlight" | "chapter_card" | "chapter_card_mini";
    categoryKey?: string; image: ImageRef; caption?: string; title?: string;
    subtitle?: string; labels?: string[]; isLandscape?: boolean;
  }[];
  gallery: {
    tab: "photos" | "reels" | "videos"; image: ImageRef; video?: { driveId: string; vertical: boolean };
    filterTags: string[]; caption: string; infoKicker?: string; infoTitle?: string; isFeature: boolean;
  }[];
  services: { group: "social" | "events"; title: string; description: string; points: string[]; preview: string }[];
  journey: {
    kind: "first_move" | "next_move"; categoryKey: string; kicker: string; title: string;
    body: string; tags: string[]; image: ImageRef | null;
  }[];
  testimonials: { authorName: string; authorLabel: string; quote: string; poem: string | null; lang: string; image: ImageRef }[];
  faqs: { question: string; answer: string }[];
  team: { name: string; role: string; initials: string; isLead: boolean; badge: string | null }[];
  contentItems: { collection: string; data: Record<string, unknown>; image?: ImageRef }[];
  mediaSlots: { key: string; image: ImageRef }[];
  settings: Record<string, unknown>;
  /** Every image file referenced, with srcset variants: path -> { width -> path }. */
  variants: Record<string, Record<string, string>>;
};

/* ------------------------------------------------------------- helpers */

const NUMBER_WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

function fail(msg: string): never {
  throw new Error(`legacy extract: ${msg}`);
}

/** Collapse whitespace; the browser renders runs of whitespace as one space. */
const norm = (s: string) => s.replace(/\s+/g, " ").trim();

/** Text of an element that must not contain markup. */
function plain($: $T, el: Sel, what: string): string {
  if (el.length !== 1) fail(`${what}: expected 1 element, found ${el.length}`);
  if (el.children().length) fail(`${what}: contains markup: ${$.html(el).slice(0, 120)}`);
  return norm(el.text());
}

/** Text of an element where only <br> is allowed; <br> becomes "\n". */
function withBreaks($: $T, el: Sel, what: string): string {
  if (el.find("*").not("br").length) fail(`${what}: contains markup other than <br>`);
  const h = (el.html() ?? "").replace(/<br\s*\/?>/gi, "\n");
  return cheerio.load(`<i>${h}</i>`)("i").text().split("\n").map(norm).join("\n");
}

/** Text with leading <span>NN</span> numbering removed (numbers are derived from order). */
function textAfterNumber($: $T, el: Sel, what: string): string {
  const clone = el.clone();
  clone.children("span").first().remove();
  return plain($, clone, what);
}

function attr(el: Sel, name: string, what: string): string {
  const v = el.attr(name);
  if (v === undefined) fail(`${what}: missing ${name}`);
  return v;
}

function img($: $T, el: Sel, what: string): ImageRef {
  if (el.length !== 1) fail(`${what}: expected 1 <img>, found ${el.length}`);
  return { path: attr(el, "src", what), alt: el.attr("alt") ?? "" };
}

const ACCENT = (style: string | undefined, what: string) =>
  /--accent:\s*(#[0-9a-fA-F]{6})/.exec(style ?? "")?.[1] ?? fail(`${what}: no --accent`);

/* ----------------------------------------------------------- extractor */

export function extractLegacy(legacyDir = path.resolve(process.cwd(), "legacy")): LegacyContent {
  const load = (page: string) => cheerio.load(readFileSync(path.join(legacyDir, page), "utf8"));
  const pages = Object.fromEntries(
    ["index", "events", "services", "gallery", "journey", "about", "contact", "404"].map((p) => [p, load(`${p}.html`)]),
  ) as Record<string, $T>;

  const out: LegacyContent = {
    categories: [], homeItems: [], gallery: [], services: [], journey: [], testimonials: [],
    faqs: [], team: [], contentItems: [], mediaSlots: [], settings: {}, variants: {},
  };

  // srcset variants, collected from every page
  for (const $ of Object.values(pages)) {
    $("img[srcset]").each((_, el) => {
      const src = $(el).attr("src")!;
      for (const part of $(el).attr("srcset")!.split(",")) {
        const [p, w] = part.trim().split(/\s+/);
        if (p !== src) (out.variants[src] ??= {})[w.replace(/w$/, "")] = p;
      }
    });
  }

  /* --- chapters (events.html) --- */
  const ev = pages.events;
  const json = JSON.parse(ev("#sub-events").text()) as Record<string, {
    accent: string; type: string; img: string; label: string;
    subs: Record<string, { img?: string; desc?: string; points?: string[] }>;
  }>;
  const chapters = ev("section.chapter");
  if (chapters.length !== Object.keys(json).length) fail("chapter count differs from #sub-events");
  const total = chapters.length;

  chapters.each((i, el) => {
    const s = ev(el);
    const key = attr(s, "id", "chapter");
    const what = `chapter ${key}`;
    const data = json[key] ?? fail(`${what}: not in #sub-events`);
    const n = String(i + 1).padStart(2, "0");
    const name = plain(ev, s.find("h2"), `${what} h2`);

    // <p class="chapter-kicker">No. 01 · Chapter 01 of Eight<b>Pawn — The Opening Move</b></p>
    const kicker = s.find(".chapter-kicker");
    const piece = plain(ev, kicker.find("b"), `${what} piece`);
    const [pieceName, pieceTitle = ""] = piece.split(" — ");
    const kickerLead = norm(kicker.clone().children().remove().end().text());
    const expectLead = `No. ${n} · Chapter ${n} of ${NUMBER_WORDS[total]}`;
    if (kickerLead !== expectLead) fail(`${what}: kicker "${kickerLead}" != derived "${expectLead}"`);
    if (data.label !== `Chapter ${n} · ${name}`) fail(`${what}: drawer label "${data.label}" not derivable`);

    const accentHex = ACCENT(s.attr("style"), what);
    if (accentHex.toLowerCase() !== data.accent.toLowerCase()) fail(`${what}: accent differs from JSON`);
    if (s.hasClass("flip") !== (i % 2 === 1)) fail(`${what}: "flip" is not every second chapter`);

    const chipNames = s.find("[data-sub]").map((_, c) => {
      const [k, nm] = ev(c).attr("data-sub")!.split("|");
      if (k !== key) fail(`${what}: chip for ${k}`);
      if (norm(ev(c).text()) !== nm) fail(`${what}: chip label "${norm(ev(c).text())}" != "${nm}"`);
      return nm;
    }).get();
    if (chipNames.join("|") !== Object.keys(data.subs).join("|")) fail(`${what}: chips and JSON sub-events differ`);

    const sub = s.find(".chapter-media-sub img");
    out.categories.push({
      key, type: data.type, name,
      pieceGlyph: plain(ev, s.find(".chapter-piece"), `${what} glyph`),
      pieceName, pieceTitle,
      tagline: plain(ev, s.find("p.tagline"), `${what} tagline`),
      description: plain(ev, s.find("p.desc"), `${what} desc`),
      accentHex,
      media: img(ev, s.find(".chapter-media img"), `${what} media`),
      subMedia: sub.length ? img(ev, sub, `${what} sub media`) : null,
      drawerImg: data.img,
      subs: Object.entries(data.subs).map(([nm, v]) => ({
        name: nm, description: v.desc ?? "", points: v.points ?? [], img: v.img ?? null,
      })),
      services: s.find("ol.svc-cols > li").map((_, li) => textAfterNumber(ev, ev(li), `${what} service`)).get(),
    });
  });
  const catByKey = new Map(out.categories.map((c) => [c.key, c]));
  const catForHref = (href: string, what: string) =>
    catByKey.get(href.split("#")[1] ?? "") ?? fail(`${what}: no chapter for ${href}`);

  /* --- home (index.html) --- */
  const ix = pages.index;
  ix(".hero-slide").each((_, el) => {
    out.homeItems.push({
      section: "hero_slide",
      image: img(ix, ix(el).find("img"), "hero slide"),
      caption: attr(ix(el), "data-caption", "hero slide"),
    });
  });
  if (ix(".hero-progress button").length !== ix(".hero-slide").length) fail("hero progress count != slides");

  ix(".stats .stat").each((_, el) => {
    const s = ix(el);
    const num = s.find(".stat-num");
    const label = s.find(".stat-label").clone();
    const cta = plain(ix, label.find("small"), "stat cta");
    label.find("small").remove();
    out.contentItems.push({
      collection: "home.hero_stats",
      data: {
        value: Number(attr(num, "data-count", "stat")), suffix: num.attr("data-suffix") ?? "",
        label: withBreaks(ix, label, "stat label"), cta, href: attr(s, "href", "stat"),
      },
    });
  });

  ix(".manifesto-sign p").each((_, el) => {
    const p = ix(el).clone();
    const title = plain(ix, p.find("b"), "manifesto sign");
    p.find("b").remove();
    out.contentItems.push({ collection: "home.manifesto_signs", data: { title, text: plain(ix, p, "manifesto sign") } });
  });

  const chapterCard = (el: Element, section: "chapter_card" | "chapter_card_mini") => {
    const a = ix(el);
    const cat = catForHref(attr(a, "href", "chapter card"), "chapter card");
    const n = String(out.categories.indexOf(cat) + 1).padStart(2, "0");
    const no = plain(ix, a.find("p.no"), "card no");
    const expect = section === "chapter_card" ? `No. ${n} · ${cat.pieceName} — ${cat.pieceTitle}` : `No. ${n} · ${cat.pieceName}`;
    if (no !== expect) fail(`home card ${cat.key}: "${no}" != derived "${expect}"`);
    if (plain(ix, a.find("h3"), "card h3") !== cat.name) fail(`home card ${cat.key}: title != chapter name`);
    if (section === "chapter_card") {
      if (plain(ix, a.find("p.tag"), "card tag") !== cat.tagline) fail(`home card ${cat.key}: tag != tagline`);
      if (plain(ix, a.find(".piece"), "card piece") !== cat.pieceGlyph) fail(`home card ${cat.key}: glyph differs`);
    }
    out.homeItems.push({
      section, categoryKey: cat.key, image: img(ix, a.find("img"), "chapter card"),
      labels: a.find(".subs span").map((_, sp) => plain(ix, ix(sp), "card sub")).get(),
    });
  };
  ix(".chapters-full > a.chapter-card").each((_, el) => chapterCard(el, "chapter_card"));
  ix(".chapters-half > a.chapter-card").each((_, el) => chapterCard(el, "chapter_card_mini"));

  ix(".duo-panel").each((_, el) => {
    const a = ix(el);
    out.contentItems.push({
      collection: "home.duo",
      image: img(ix, a.find("img"), "duo"),
      data: {
        href: attr(a, "href", "duo"),
        label: norm(a.find(".duo-index").clone().children().remove().end().text()),
        title: plain(ix, a.find("h3"), "duo h3"),
        text: plain(ix, a.find("> p"), "duo p"),
        points: a.find(".duo-list li").map((_, li) => plain(ix, ix(li), "duo li")).get(),
        linkLabel: plain(ix, a.find(".link-line"), "duo link"),
      },
    });
  });

  ix(".hs-item").each((_, el) => {
    const f = ix(el);
    const m = f.find(".media");
    if (attr(m, "data-lightbox", "highlight") !== "highlights") fail("highlight lightbox group");
    out.homeItems.push({
      section: "highlight", image: img(ix, m.find("img"), "highlight"),
      caption: attr(m, "data-caption", "highlight"),
      title: plain(ix, f.find("figcaption b"), "highlight title"),
      subtitle: plain(ix, f.find("figcaption span"), "highlight sub"),
      isLandscape: f.hasClass("land"),
    });
  });

  const figures = (root: Sel, collection: string, $: $T) =>
    root.find("> div").each((_, el) => {
      const b = $(el).find("b");
      out.contentItems.push({
        collection,
        data: { value: Number(attr(b, "data-count", collection)), suffix: b.attr("data-suffix") ?? "", label: plain($, $(el).find("span"), collection) },
      });
    });
  figures(ix(".why-sticky .why-figures"), "home.why_figures", ix);

  ix("ol.reasons > li").each((_, el) => {
    out.contentItems.push({ collection: "home.reasons", data: { title: plain(ix, ix(el).find("h3"), "reason"), text: plain(ix, ix(el).find("p"), "reason") } });
  });
  ix(".process .step").each((_, el) => {
    out.contentItems.push({ collection: "home.process", data: { title: plain(ix, ix(el).find("h3"), "step"), text: plain(ix, ix(el).find("p"), "step") } });
  });

  const reviewImgs = ix(".reviews-media img");
  const reviews = ix("article.review");
  if (reviewImgs.length !== reviews.length) fail("review images != reviews");
  reviews.each((i, el) => {
    const r = ix(el);
    const q = r.find("blockquote").clone();
    const poemEl = q.find("span.poem");
    const poem = poemEl.length ? withBreaks(ix, poemEl, "poem") : null;
    poemEl.remove();
    out.testimonials.push({
      authorName: plain(ix, r.find("cite b"), "review name"),
      authorLabel: plain(ix, r.find("cite span"), "review label"),
      quote: plain(ix, q, "review quote"),
      poem, lang: q.attr("lang") ?? "en",
      image: img(ix, reviewImgs.eq(i), "review image"),
    });
  });

  ix(".faq-item").each((_, el) => {
    const it = ix(el);
    const a = it.find(".faq-a p");
    out.faqs.push({ question: plain(ix, it.find(".faq-q > span").eq(1), "faq q"), answer: plain(ix, a, "faq a") });
  });

  /* --- events: cta + hero --- */

  /* --- services.html --- */
  const sv = pages.services;
  sv(".switch-btn").each((_, el) => {
    const a = sv(el);
    const p = a.find("div > p").clone();
    p.find(".switch-count").remove();
    out.contentItems.push({
      collection: "services.switch", image: img(sv, a.find("> img"), "switch"),
      data: { href: attr(a, "href", "switch"), title: plain(sv, a.find("h2"), "switch h2"), text: plain(sv, p, "switch p") },
    });
  });
  for (const group of ["social", "events"] as const) {
    sv(`#${group} .svc-row`).each((_, el) => {
      const r = sv(el);
      out.services.push({
        group,
        title: plain(sv, r.find(".svc-title"), "svc title"),
        description: plain(sv, r.find(".svc-row-inner > p"), "svc desc"),
        points: r.find(".svc-row-inner li").map((_, li) => plain(sv, sv(li), "svc point")).get(),
        preview: attr(r.find("[data-preview]"), "data-preview", "svc preview"),
      });
    });
    const count = sv(`#${group} .svc-row`).length;
    const label = sv(`.switch-btn[href="#${group}"] .switch-count`).text().trim();
    if (label !== `${count} services`) fail(`services ${group}: "${label}" != ${count}`);
  }

  /* --- gallery.html --- */
  const ga = pages.gallery;
  ga(".m-item").each((_, el) => {
    const b = ga(el);
    const image = img(ga, b.find("img"), "photo");
    if (attr(b, "data-src", "photo") !== image.path) fail(`photo ${image.path}: data-src differs`);
    out.gallery.push({
      tab: "photos", image, filterTags: attr(b, "data-cat", "photo").split(/\s+/).filter(Boolean),
      caption: attr(b, "data-caption", "photo"), isFeature: false,
    });
  });
  ga(".reel, .video-card").each((_, el) => {
    const b = ga(el);
    out.gallery.push({
      tab: b.hasClass("reel") ? "reels" : "videos",
      image: img(ga, b.find("img"), "video poster"),
      video: { driveId: attr(b, "data-video", "video"), vertical: b.is("[data-vertical]") },
      filterTags: [], caption: attr(b, "data-caption", "video"),
      infoKicker: plain(ga, b.find(".media-info > span"), "video kicker"),
      infoTitle: plain(ga, b.find(".media-info > b"), "video title"),
      isFeature: b.hasClass("feature"),
    });
  });
  for (const tab of ["photos", "reels", "videos"] as const) {
    const shown = Number(ga(`[data-tab="${tab}"] sup`).text());
    const n = out.gallery.filter((g) => g.tab === tab).length;
    if (shown !== n) fail(`gallery ${tab}: tab says ${shown}, found ${n}`);
  }

  /* --- journey.html --- */
  const jo = pages.journey;
  jo("article.first").each((_, el) => {
    const a = jo(el);
    const accent = ACCENT(a.attr("style"), "first move").toLowerCase();
    const cat = out.categories.find((c) => c.accentHex.toLowerCase() === accent) ?? fail(`first move: no chapter with ${accent}`);
    if (plain(jo, a.find(".first-node"), "first node") !== cat.pieceGlyph) fail(`first move ${cat.key}: glyph differs`);
    out.journey.push({
      kind: "first_move", categoryKey: cat.key,
      kicker: plain(jo, a.find(".first-kicker"), "first kicker"),
      title: plain(jo, a.find("h3"), "first title"),
      body: plain(jo, a.find("> div > p").not(".first-kicker"), "first body"),
      tags: a.find(".tag-row span").map((_, sp) => plain(jo, jo(sp), "first tag")).get(),
      image: img(jo, a.find(".first-media img"), "first media"),
    });
  });
  jo(".next-move").each((_, el) => {
    const d = jo(el);
    const title = plain(jo, d.find("h3"), "next title");
    const cat = out.categories.find((c) => c.name === title) ?? fail(`next move: no chapter ${title}`);
    const n = String(out.categories.indexOf(cat) + 1).padStart(2, "0");
    const kicker = plain(jo, d.find("small"), "next kicker");
    if (kicker !== `${cat.pieceName} · Chapter ${n}`) fail(`next move ${cat.key}: "${kicker}" not derivable`);
    if (ACCENT(d.attr("style"), "next").toLowerCase() !== cat.accentHex.toLowerCase()) fail(`next move ${cat.key}: accent`);
    out.journey.push({ kind: "next_move", categoryKey: cat.key, kicker, title, body: plain(jo, d.find("p"), "next body"), tags: [], image: null });
  });

  /* --- about.html --- */
  const ab = pages.about;
  figures(ab(".about-intro .why-figures"), "about.figures", ab);
  ab("article.value").each((_, el) => {
    const v = ab(el);
    out.contentItems.push({
      collection: "about.values",
      data: { title: plain(ab, v.find("h3"), "value"), text: plain(ab, v.find("p"), "value"), icon: ["spark", "diamond", "heart"][out.contentItems.filter((c) => c.collection === "about.values").length] },
    });
  });
  ab("article.member").each((_, el) => {
    const m = ab(el);
    out.team.push({
      name: plain(ab, m.find("h3"), "member"), role: plain(ab, m.find("p"), "member role"),
      initials: plain(ab, m.find(".mono"), "member mono"), isLead: m.hasClass("member--lead"),
      badge: m.find(".badge").length ? plain(ab, m.find(".badge"), "badge") : null,
    });
  });

  /* --- contact.html --- */
  const co = pages.contact;
  co("ul.promise li").each((_, el) => {
    out.contentItems.push({ collection: "contact.promises", data: { text: plain(co, co(el), "promise") } });
  });
  const options = co("#f-type option").map((_, o) => co(o).text()).get().filter(Boolean);
  const expectOptions = [...out.categories.map((c) => c.type), "Social Media Marketing", "Other"];
  if (options.join("|") !== expectOptions.join("|")) fail(`contact event types differ from BR-120: ${options.join("|")}`);

  const links = co(".contact-list > a");
  const linkFor = (label: string) => links.filter((_, a) => co(a).find("span").text() === label);
  const phones = linkFor("Phone").map((_, a) => ({ display: co(a).find("b").text(), tel: co(a).attr("href")!.replace(/^tel:/, "") })).get();
  const studio = co(".contact-list > div b");
  out.settings.contact = {
    email: linkFor("Email").find("b").text(),
    phones,
    address: withBreaks(co, studio, "address").split("\n"),
    /** One-line form used in the mobile menu and on the map pin. */
    addressShort: plain(ix, ix(".menu-foot > p"), "menu address"),
    instagram: { url: linkFor("Instagram").attr("href"), handle: linkFor("Instagram").find("b").text() },
    facebook: { url: linkFor("Facebook").attr("href"), label: linkFor("Facebook").find("b").text() },
  };
  const short = (out.settings.contact as { addressShort: string }).addressShort;
  if (plain(co, co(".map-pin span"), "map pin") !== short) fail("map pin address differs from menu address");
  const fq = co(".footer-quote").clone();
  const quoteBy = norm(fq.find("span").text()).replace(/^—\s*/, "");
  fq.find("span").remove();
  out.settings.footer = { quote: norm(fq.text()), quoteBy };

  /* --- page meta for every page --- */
  out.settings.page_meta = Object.fromEntries(
    Object.entries(pages).map(([p, $]) => [p, {
      title: $("title").text(),
      description: $('meta[name="description"]').attr("content") ?? "",
      ogImage: $('meta[property="og:image"]').attr("content") ?? "",
    }]),
  );

  /* --- single images fixed in templates --- */
  const slot = (key: string, $: $T, selector: string) => out.mediaSlots.push({ key, image: img($, $(selector), key) });
  slot("home.manifesto", ix, ".manifesto-aside img");
  slot("home.why", ix, ".why-media img");
  slot("home.story", ix, ".story-teaser img");
  slot("home.cta", ix, ".cta-media img");
  slot("events.hero", ev, ".page-hero-media img");
  slot("events.drawer_placeholder", ev, ".drawer-media img");
  slot("events.cta", ev, ".cta-media img");
  slot("services.hero", sv, ".page-hero-media img");
  slot("services.intro_social", sv, "#social .svc-intro img");
  slot("services.intro_events", sv, "#events .svc-intro img");
  slot("services.cta", sv, ".cta-media img");
  slot("gallery.hero", ga, ".page-hero-media img");
  slot("gallery.cta", ga, ".cta-media img");
  slot("journey.hero", jo, ".page-hero-media img");
  slot("journey.story", jo, ".story-aside img");
  slot("journey.cta", jo, ".cta-media img");
  slot("about.hero", ab, ".page-hero-media img");
  slot("about.collage_1", ab, ".about-collage .c1 img");
  slot("about.collage_2", ab, ".about-collage .c2 img");
  slot("about.collage_3", ab, ".about-collage .c3 img");
  slot("about.cta", ab, ".cta-media img");

  return out;
}

/** Every assets/img path referenced by the extracted content (plus srcset variants' bases). */
export function referencedImages(c: LegacyContent): string[] {
  const s = new Set<string>();
  const add = (p: string | null | undefined) => { if (p) s.add(p); };
  for (const cat of c.categories) {
    add(cat.media.path); add(cat.subMedia?.path); add(cat.drawerImg);
    cat.subs.forEach((x) => add(x.img));
  }
  c.homeItems.forEach((h) => add(h.image.path));
  c.gallery.forEach((g) => add(g.image.path));
  c.services.forEach((x) => add(x.preview));
  c.journey.forEach((j) => add(j.image?.path));
  c.testimonials.forEach((t) => add(t.image.path));
  c.contentItems.forEach((x) => add(x.image?.path));
  c.mediaSlots.forEach((m) => add(m.image.path));
  return [...s].sort();
}
