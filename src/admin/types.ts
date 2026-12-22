/**
 * The content the admin edits, one entry per kind (FR-110 to FR-115): which
 * fields its form has, how its list is split (gallery tabs, home sections…),
 * which page shows it, and who may edit it. Shared by the browser and the
 * server; the server maps each kind to its table in src/server/content/tables.ts.
 */
import type { Field, FormValue } from "./fields";

export type PageKey = "index" | "events" | "services" | "gallery" | "journey" | "about" | "contact" | "404";

export type Scope = { value: string; label: string; help?: string; max?: number; fields: Field[] };

export type ContentType = {
  key: string;
  label: string;
  /** One item, e.g. "chapter". */
  noun: string;
  help: string;
  /** Owner-only kinds use a dedicated permission (SRS §2.3). */
  permission: "content.edit" | "chapters.manage" | "settings.manage";
  /** Draft → Published → Unpublished → Trash (BR-101). Settings and page images are always live. */
  publishable: boolean;
  /** Whether admins can add and remove items, or only edit the fixed set. */
  fixedSet: boolean;
  scopes: Scope[] | null;
  /** Fields when the kind has no scopes. */
  fields: Field[];
  /** Public pages that show this kind (first = preview default). Empty: not shown on the site yet. */
  pages: (scope: string | null, key: string | null) => PageKey[];
  title: (form: FormValue, scope: string | null, key: string | null) => string;
};

const opt = (pairs: [string, string][]) => pairs.map(([value, label]) => ({ value, label }));
const t = (name: string, label: string, max: number, extra: Partial<Extract<Field, { kind: "text" }>> = {}): Field =>
  ({ kind: "text", name, label, max, required: true, ...extra });
const optional = (name: string, label: string, max: number, extra: Partial<Extract<Field, { kind: "text" }>> = {}): Field =>
  ({ kind: "text", name, label, max, ...extra });
const image = (name: string, label: string, required = true, extra: Partial<Extract<Field, { kind: "media" }>> = {}): Field =>
  ({ kind: "media", name, label, accept: "image", required, ...extra });
const alt = (name: string, media: string, label = "Alt text here"): Field => ({ kind: "alt", name, label, media });
const strings = (name: string, label: string, maxItems: number, maxLength: number, help?: string): Field =>
  ({ kind: "strings", name, label, maxItems, maxLength, help });

const GALLERY_TAGS = opt([["wedding", "Wedding"], ["holud", "Holud"], ["birthday", "Birthday"], ["academic", "Academic"], ["brand", "Brand"]]);
const SINGLE_LINE_BREAKS = "Press Enter for a line break where the page shows one.";

const clipFields: Field[] = [
  { kind: "media", name: "mediaId", label: "Video", accept: "clip", required: true, help: "An uploaded video or a YouTube film from the media library." },
  image("posterMediaId", "Thumbnail in the grid"),
  alt("alt", "posterMediaId", "Thumbnail alt text"),
  optional("caption", "Caption", 300, { keepEmpty: true, help: "Shown under the video in the lightbox." }),
  optional("infoKicker", "Small label on the tile", 60),
  optional("infoTitle", "Title on the tile", 120),
  { kind: "boolean", name: "isFeature", label: "Large tile" },
  { kind: "tags", name: "filterTags", label: "Filters", options: GALLERY_TAGS },
];

const figure = (valueLabel = "Number"): Field[] => [
  { kind: "number", name: "value", label: valueLabel, min: 0, max: 1_000_000_000, required: true },
  optional("suffix", "After the number (e.g. + or %)", 6, { keepEmpty: true }),
  t("label", "Label", 120),
];
const titled: Field[] = [t("title", "Title", 120), t("text", "Text", 800, { rows: 4 })];

/** Fields of each list of short texts (`content_items.collection`), matching src/db/content.ts. */
const BLOCKS: Scope[] = [
  { value: "home.hero_stats", label: "Home · numbers in the hero", fields: [{ kind: "object", name: "data", label: "Content", fields: [
    ...figure().slice(0, 2), t("label", "Label", 120, { rows: 2, help: SINGLE_LINE_BREAKS }), t("cta", "Link text", 60), t("href", "Link address", 200)] }] },
  { value: "home.manifesto_signs", label: "Home · manifesto points", fields: [{ kind: "object", name: "data", label: "Content", fields: titled }] },
  { value: "home.duo", label: "Home · two service blocks", fields: [
    { kind: "object", name: "data", label: "Content", fields: [t("label", "Label", 60), t("title", "Title", 120), t("text", "Text", 800, { rows: 4 }),
      strings("points", "Points", 10, 120), t("linkLabel", "Link text", 60), t("href", "Link address", 200)] },
    image("mediaId", "Picture"), alt("alt", "mediaId")] },
  { value: "home.why_figures", label: "Home · numbers in “Why Memorica”", fields: [{ kind: "object", name: "data", label: "Content", fields: figure() }] },
  { value: "home.reasons", label: "Home · reasons", fields: [{ kind: "object", name: "data", label: "Content", fields: titled }] },
  { value: "home.process", label: "Home · process steps", fields: [{ kind: "object", name: "data", label: "Content", fields: titled }] },
  { value: "services.switch", label: "Services · the two switches", fields: [
    { kind: "object", name: "data", label: "Content", fields: [
      { kind: "select", name: "href", label: "Opens", required: true, options: opt([["#social", "Social media"], ["#events", "Events"]]) },
      t("title", "Title", 120), t("text", "Text", 600, { rows: 3 })] },
    image("mediaId", "Picture"), alt("alt", "mediaId")] },
  { value: "about.figures", label: "About · numbers", fields: [{ kind: "object", name: "data", label: "Content", fields: figure() }] },
  { value: "about.values", label: "About · values", fields: [{ kind: "object", name: "data", label: "Content", fields: [
    t("title", "Title", 120), t("text", "Text", 800, { rows: 4 }),
    { kind: "select", name: "icon", label: "Icon", required: true, options: opt([["spark", "Spark"], ["diamond", "Diamond"], ["heart", "Heart"]]) }] }] },
  { value: "contact.promises", label: "Contact · promises", fields: [{ kind: "object", name: "data", label: "Content", fields: [t("text", "Text", 300, { rows: 2 })] }] },
];

const PAGE_META_KEYS: [PageKey, string][] = [["index", "Home"], ["events", "Events"], ["services", "Services"], ["gallery", "Gallery"], ["journey", "Journey"], ["about", "About"], ["contact", "Contact"], ["404", "Not found (404)"]];

const SETTINGS: Scope[] = [
  { value: "contact", label: "Contact details", help: "Shown in the header menu, footer and contact page of every page.", fields: [
    t("email", "Email", 254, { pattern: { re: "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$", message: "Enter an email address." } }),
    { kind: "list", name: "phones", label: "Phone numbers", itemLabel: "Phone", min: 1, max: 4, fields: [
      t("display", "As shown", 40), t("tel", "For the call link", 16, { pattern: { re: "^\\+?[0-9]{6,15}$", message: "Digits only, optionally starting with +." } })] },
    strings("address", "Address lines", 6, 120),
    t("addressShort", "Short address", 120),
    { kind: "object", name: "instagram", label: "Instagram", fields: [t("url", "Address", 300, { pattern: { re: "^https://", message: "Start with https://" } }), t("handle", "Handle", 60)] },
    { kind: "object", name: "facebook", label: "Facebook", fields: [t("url", "Address", 300, { pattern: { re: "^https://", message: "Start with https://" } }), t("label", "Label", 60)] },
  ] },
  { value: "footer", label: "Footer quote", fields: [t("quote", "Quote", 300, { rows: 3 }), t("quoteBy", "By", 80)] },
  { value: "page_meta", label: "Page titles and descriptions", help: "What search engines and link previews show for each page.", fields: PAGE_META_KEYS.map(([k, label]) => ({
    kind: "object" as const, name: k, label, fields: [
      t("title", "Title", 70), optional("description", "Description", 160, { rows: 2, keepEmpty: true }),
      optional("ogImage", "Link preview image address", 300, { keepEmpty: true }),
    ] })) },
];

const pageOfKey = (key: string | null): PageKey[] => {
  const prefix = key?.split(".")[0];
  return prefix === "home" ? ["index"] : prefix && ["events", "services", "gallery", "journey", "about", "contact"].includes(prefix) ? [prefix as PageKey] : ["index"];
};

export const CONTENT_TYPES: ContentType[] = [
  {
    key: "home", label: "Home page", noun: "home page item", help: "Hero slides, highlights and chapter cards on the home page.",
    permission: "content.edit", publishable: true, fixedSet: false, fields: [],
    scopes: [
      { value: "hero_slide", label: "Hero slides", max: 5, help: "At most 5 (as now). Pictures at least 1800 px wide.", fields: [
        image("mediaId", "Picture", true, { minWidth: 1800 }), alt("alt", "mediaId"), optional("caption", "Caption", 200, { keepEmpty: true })] },
      { value: "highlight", label: "Highlights", fields: [
        image("mediaId", "Picture"), alt("alt", "mediaId"), optional("caption", "Caption", 200, { keepEmpty: true }),
        optional("title", "Title", 120, { keepEmpty: true }), optional("subtitle", "Subtitle", 120, { keepEmpty: true }),
        { kind: "boolean", name: "isLandscape", label: "Wide tile" }] },
      { value: "chapter_card", label: "Chapter cards", fields: [
        { kind: "ref", name: "categoryId", label: "Chapter", to: "categories", required: true },
        image("mediaId", "Picture"), alt("alt", "mediaId"), strings("labels", "Sub-event labels", 8, 40)] },
      { value: "chapter_card_mini", label: "Small chapter cards", fields: [
        { kind: "ref", name: "categoryId", label: "Chapter", to: "categories", required: true },
        image("mediaId", "Picture"), alt("alt", "mediaId"), strings("labels", "Sub-event labels", 8, 40)] },
    ],
    pages: () => ["index"],
    title: (f, scope) => String(f.title || f.caption || (scope === "hero_slide" ? "Hero slide" : scope === "highlight" ? "Highlight" : "Chapter card")),
  },
  {
    key: "chapters", label: "Chapters", noun: "chapter", help: "The event chapters (Wedding, Holud…) with their sub-events and services. Owners only (FR-114).",
    permission: "chapters.manage", publishable: true, fixedSet: false, scopes: null,
    fields: [
      t("name", "Name", 40),
      t("key", "Address key", 40, { pattern: { re: "^[a-z0-9-]{1,40}$", message: "Lowercase letters, digits and - only." }, help: "Used in events.html#key. Changing it breaks existing links." }),
      t("type", "Contact form option", 60, { help: "The “What are you planning?” option; must be unique." }),
      t("tagline", "Tagline", 200), t("description", "Description", 1200, { rows: 5 }),
      { kind: "color", name: "accentHex", label: "Accent colour", required: true },
      t("pieceGlyph", "Chess piece symbol", 4), t("pieceName", "Chess piece name", 40), optional("pieceTitle", "Chess piece title", 80),
      image("mediaId", "Picture"), alt("mediaAlt", "mediaId"),
      image("subMediaId", "Second picture", false), alt("subMediaAlt", "subMediaId"),
      image("drawerMediaId", "Default picture in the sub-event panel", true, { help: "Shown as decoration (no alt text)." }),
      { kind: "list", name: "subs", label: "Sub-events", itemLabel: "Sub-event", max: 20, fields: [
        { kind: "id", name: "id", label: "" },
        t("name", "Name", 60, { pattern: { re: "^[^|]*$", message: "Don't use the | character." } }),
        optional("description", "Description", 600, { rows: 3, keepEmpty: true }),
        strings("points", "Points", 8, 120),
        image("mediaId", "Picture (optional)", false, { help: "Shown as decoration (no alt text)." })] },
      { kind: "list", name: "services", label: "Services list", itemLabel: "Service", max: 30, fields: [t("name", "Service", 120)] },
    ],
    pages: () => ["events", "index", "journey", "contact"],
    title: (f) => String(f.name || "Chapter"),
  },
  {
    key: "gallery", label: "Gallery", noun: "gallery item", help: "Photos, reels and films on the gallery page (FR-126).",
    permission: "content.edit", publishable: true, fixedSet: false, fields: [],
    scopes: [
      { value: "photos", label: "Photos", fields: [image("mediaId", "Photo"), alt("alt", "mediaId"),
        optional("caption", "Caption", 300, { keepEmpty: true }), { kind: "tags", name: "filterTags", label: "Filters", options: GALLERY_TAGS }] },
      { value: "reels", label: "Reels", fields: clipFields },
      { value: "videos", label: "Films", fields: clipFields },
    ],
    pages: () => ["gallery"],
    title: (f, scope) => String(f.infoTitle || f.caption || (scope === "photos" ? "Photo" : scope === "reels" ? "Reel" : "Film")),
  },
  {
    key: "services", label: "Services", noun: "service", help: "The social media and event services on the services page.",
    permission: "content.edit", publishable: true, fixedSet: false, fields: [],
    scopes: ["social", "events"].map((g) => ({ value: g, label: g === "social" ? "Social media" : "Events", fields: [
      t("title", "Title", 80), t("description", "Description", 600, { rows: 3 }), strings("points", "Points", 10, 120),
      image("previewMediaId", "Preview picture", true, { help: "Shown as decoration (no alt text)." })] })),
    pages: () => ["services"],
    title: (f) => String(f.title || "Service"),
  },
  {
    key: "journey", label: "Journey", noun: "journey entry", help: "First moves and next moves on the journey page.",
    permission: "content.edit", publishable: true, fixedSet: false, fields: [],
    scopes: [["first_move", "First moves"], ["next_move", "Next moves"]].map(([value, label]) => ({ value, label, fields: [
      { kind: "ref" as const, name: "categoryId", label: "Chapter", to: "categories" as const, required: true },
      t("kicker", "Small label", 80), t("title", "Title", 120), t("body", "Text", 1500, { rows: 5 }), strings("tags", "Tags", 8, 40),
      image("mediaId", "Picture", false), alt("alt", "mediaId")] })),
    pages: () => ["journey"],
    title: (f) => String(f.title || "Journey entry"),
  },
  {
    key: "reviews", label: "Reviews", noun: "review", help: "Client reviews on the home page.",
    permission: "content.edit", publishable: true, fixedSet: false, scopes: null,
    fields: [
      t("authorName", "Name", 80), t("authorLabel", "Under the name", 120), t("quote", "Review", 1200, { rows: 5 }),
      optional("poem", "Verse before the review (optional)", 600, { rows: 4, help: "One line of the verse per line." }),
      { kind: "select", name: "lang", label: "Language", required: true, options: opt([["en", "English"], ["bn", "Bangla"]]) },
      image("mediaId", "Photo"), alt("alt", "mediaId"),
    ],
    pages: () => ["index"],
    title: (f) => String(f.authorName || "Review"),
  },
  {
    key: "faqs", label: "Questions (FAQ)", noun: "question", help: "Questions and answers on the home page.",
    permission: "content.edit", publishable: true, fixedSet: false, scopes: null,
    fields: [t("question", "Question", 200), t("answer", "Answer", 1500, { rows: 5 })],
    pages: () => ["index"],
    title: (f) => String(f.question || "Question"),
  },
  {
    key: "team", label: "Team", noun: "team member", help: "The team on the about page.",
    permission: "content.edit", publishable: true, fixedSet: false, scopes: null,
    fields: [t("name", "Name", 80), t("role", "Role", 80), t("initials", "Initials", 3), { kind: "boolean", name: "isLead", label: "Lead (large card)" }, optional("badge", "Badge", 40)],
    pages: () => ["about"],
    title: (f) => String(f.name || "Team member"),
  },
  {
    key: "blocks", label: "Page text blocks", noun: "text block", help: "Short lists such as numbers, reasons, process steps and values.",
    permission: "content.edit", publishable: true, fixedSet: false, scopes: BLOCKS, fields: [],
    pages: (scope) => pageOfKey(scope),
    title: (f) => {
      const d = (f.data ?? {}) as Record<string, unknown>;
      return String(d.title || d.label || d.text || (d.value != null ? `${d.value}${d.suffix ?? ""}` : "Text block")).split("\n")[0].slice(0, 80);
    },
  },
  {
    key: "events", label: "Events (portfolio)", noun: "event",
    help: "Portfolio entries with their own story and pictures (FR-110). Not shown on the site yet: whether events get their own pages is open (OQ-101).",
    permission: "content.edit", publishable: true, fixedSet: false, scopes: null,
    fields: [
      t("title", "Title", 120, { min: 3 }),
      t("slug", "Address name", 80, { pattern: { re: "^[a-z0-9]+(-[a-z0-9]+)*$", message: "Lowercase letters and digits, joined by single -." } }),
      { kind: "ref", name: "categoryId", label: "Chapter", to: "categories", required: true },
      { kind: "ref", name: "subEventId", label: "Sub-event", to: "sub_events" },
      { kind: "date", name: "eventDate", label: "Date" },
      optional("location", "Location", 120), optional("clientDisplayName", "Client name shown", 120),
      optional("summary", "Summary", 300, { rows: 3, keepEmpty: true }),
      optional("body", "Story", 20000, { rows: 10 }),
      image("coverMediaId", "Cover picture", false), alt("coverAlt", "coverMediaId"),
      optional("seoTitle", "Search title", 70), optional("seoDescription", "Search description", 160, { rows: 2, help: "Left empty, the summary is used." }),
      image("ogMediaId", "Link preview picture", false),
      { kind: "boolean", name: "featuredHome", label: "Feature on the home page" },
      { kind: "list", name: "media", label: "Pictures and videos", itemLabel: "File", max: 200, fields: [
        { kind: "media", name: "mediaId", label: "File", accept: "image", required: true },
        { kind: "select", name: "placement", label: "Where", required: true, options: opt([["gallery", "Gallery"], ["hero", "Top"]]) },
        optional("captionOverride", "Caption here", 300), alt("altOverride", "mediaId")] },
    ],
    pages: () => [],
    title: (f) => String(f.title || "Event"),
  },
  {
    key: "slots", label: "Page pictures", noun: "page picture", help: "The fixed pictures in page heroes, collages and banners.",
    permission: "content.edit", publishable: true, fixedSet: true, scopes: null,
    fields: [image("mediaId", "Picture"), alt("alt", "mediaId")],
    pages: (_scope, key) => pageOfKey(key),
    title: (_f, _scope, key) => slotLabel(key ?? ""),
  },
  {
    key: "settings", label: "Site settings", noun: "setting", help: "Contact details, footer and page titles, used on every page. Owners only.",
    permission: "settings.manage", publishable: false, fixedSet: true, scopes: SETTINGS, fields: [],
    pages: () => ["index", "contact"],
    title: (_f, scope) => SETTINGS.find((x) => x.value === scope)?.label ?? "Setting",
  },
];

export function slotLabel(key: string): string {
  const [page, slot] = key.split(".");
  const pageName = PAGE_META_KEYS.find(([k]) => k === (page === "home" ? "index" : page))?.[1] ?? page;
  return `${pageName} · ${(slot ?? "").replace(/_/g, " ")}`;
}

export const contentType = (key: string) => CONTENT_TYPES.find((c) => c.key === key) ?? null;

/** The fields of a kind for one scope (or the kind's own fields). */
export function fieldsFor(type: ContentType, scope: string | null): Field[] {
  if (!type.scopes) return type.fields;
  return type.scopes.find((s) => s.value === scope)?.fields ?? [];
}

export const PAGE_PATHS: Record<PageKey, string> = {
  index: "/", events: "/events.html", services: "/services.html", gallery: "/gallery.html",
  journey: "/journey.html", about: "/about.html", contact: "/contact.html", "404": "/not-found",
};
export const PAGE_NAMES: Record<PageKey, string> = Object.fromEntries(PAGE_META_KEYS) as Record<PageKey, string>;
