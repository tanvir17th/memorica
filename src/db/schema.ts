/**
 * Memorica database schema (Drizzle, Postgres).
 *
 * Conventions
 * - Publishable content rows carry the LIVE values in typed columns, which is
 *   what public pages read. `status` decides visibility. Edits to a published
 *   row are kept in `pending` (jsonb, same shape as the editable form) until
 *   they are published (BR-102). `version` is the optimistic lock (FR-111).
 * - Child rows (sub-events, chapter services, event media) belong to their
 *   parent and are versioned with it; they have no state of their own.
 * - Every save/publish writes a JSON snapshot to `revisions`, with the media
 *   ids it references, so safe media delete (BR-105) can see drafts and history.
 * - Image placements store their own `alt`: NULL = use the asset's alt text,
 *   '' = decorative. The legacy site uses different alt text for the same file
 *   in different places, so this keeps output identical.
 */
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { admin_users } from "./auth-schema";

export * from "./auth-schema";

/* ------------------------------------------------------------------ enums */

export const contentStatus = pgEnum("content_status", ["draft", "published", "unpublished", "trashed"]);
export const mediaKind = pgEnum("media_kind", ["image", "video", "external_video"]);
export const mediaStatus = pgEnum("media_status", ["processing", "ready", "failed", "trashed"]);
export const mediaProvider = pgEnum("media_provider", ["local", "cloudinary", "gdrive", "youtube", "vimeo"]);
export const mediaOrientation = pgEnum("media_orientation", ["landscape", "portrait", "square"]);
export const galleryTab = pgEnum("gallery_tab", ["photos", "reels", "videos"]);
export const homeSection = pgEnum("home_section", ["hero_slide", "highlight", "chapter_card", "chapter_card_mini"]);
export const serviceGroup = pgEnum("service_group", ["social", "events"]);
export const journeyKind = pgEnum("journey_kind", ["first_move", "next_move"]);
export const eventMediaPlacement = pgEnum("event_media_placement", ["gallery", "hero"]);
export const submissionStatus = pgEnum("submission_status", ["new", "read", "archived", "spam"]);
export const revisionAction = pgEnum("revision_action", [
  "create", "save", "publish", "unpublish", "trash", "restore", "rollback",
]);

/* ---------------------------------------------------------------- helpers */

const tstz = (name: string) => timestamp(name, { withTimezone: true });
const userRef = (name: string) => text(name).references(() => admin_users.id, { onDelete: "set null" });
const mediaRef = (name: string) => uuid(name).references(() => mediaAssets.id, { onDelete: "restrict" });

/** Columns shared by every publishable content table. */
const publishable = () => ({
  status: contentStatus("status").notNull().default("draft"),
  pending: jsonb("pending"),
  version: integer("version").notNull().default(1),
  sortOrder: integer("sort_order").notNull().default(0),
  publishedAt: tstz("published_at"),
  deletedAt: tstz("deleted_at"),
  createdAt: tstz("created_at").notNull().defaultNow(),
  updatedAt: tstz("updated_at").notNull().defaultNow(),
  createdBy: userRef("created_by"),
  updatedBy: userRef("updated_by"),
});

/* ------------------------------------------------------------------ media */

export const mediaAssets = pgTable(
  "media_assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: mediaKind("kind").notNull(),
    status: mediaStatus("status").notNull().default("ready"),
    provider: mediaProvider("provider").notNull(),
    /** Cloudinary public id, or the external video id (Drive/YouTube/Vimeo). */
    publicId: text("public_id"),
    providerVersion: text("provider_version"),
    /** Path in the static site (legacy/), kept for migration and parity checks. */
    legacyPath: text("legacy_path"),
    /** Extra legacy files for the same picture, e.g. {"2560": "assets/img/xl/hero-bike.webp"}. */
    legacyVariants: jsonb("legacy_variants").$type<Record<string, string>>(),
    /**
     * Larger copies of the picture that are their own Cloudinary files, by width: the legacy
     * `xl/` images, uploaded unchanged so pages stay byte-identical (Sprint 4), e.g.
     * {"2560": {"publicId": "memorica/site/img/xl/hero-bike", "version": "1766400000", "format": "webp"}}.
     * New uploads get their sizes from Cloudinary transformations instead (BR-111).
     */
    variants: jsonb("variants").$type<Record<string, CloudVariant>>(),
    fileVersion: integer("file_version").notNull().default(1),
    mime: text("mime"),
    format: text("format"),
    bytes: integer("bytes"),
    width: integer("width"),
    height: integer("height"),
    durationS: real("duration_s"),
    orientation: mediaOrientation("orientation"),
    altText: text("alt_text").notNull().default(""),
    isDecorative: boolean("is_decorative").notNull().default(false),
    caption: text("caption"),
    credit: text("credit"),
    focalX: real("focal_x"),
    focalY: real("focal_y"),
    showsMinor: boolean("shows_minor").notNull().default(false),
    consentRecordedAt: tstz("consent_recorded_at"),
    consentNote: text("consent_note"),
    checksumSha256: text("checksum_sha256"),
    /** The file name it was uploaded with (searchable in the media library). */
    originalName: text("original_name"),
    /** Why processing failed, shown in the media library (SRS §4.3 "Failed"). */
    failureReason: text("failure_reason"),
    /** Files this asset used before "Replace file" (BR-107), kept until the asset is purged. */
    previousFiles: jsonb("previous_files").$type<PreviousFile[]>(),
    posterMediaId: uuid("poster_media_id"),
    uploadedBy: userRef("uploaded_by"),
    createdAt: tstz("created_at").notNull().defaultNow(),
    updatedAt: tstz("updated_at").notNull().defaultNow(),
    deletedAt: tstz("deleted_at"),
  },
  (t) => [
    foreignKey({ name: "media_assets_poster_fk", columns: [t.posterMediaId], foreignColumns: [t.id] }).onDelete("set null"),
    uniqueIndex("media_assets_legacy_path_key").on(t.legacyPath),
    uniqueIndex("media_assets_provider_public_id_key").on(t.provider, t.publicId),
    index("media_assets_kind_status_idx").on(t.kind, t.status),
    check("media_assets_alt_len", sql`char_length(${t.altText}) <= 150`),
    check("media_assets_caption_len", sql`${t.caption} is null or char_length(${t.caption}) <= 300`),
    check("media_assets_original_name_len", sql`${t.originalName} is null or char_length(${t.originalName}) <= 200`),
    index("media_assets_created_idx").on(t.createdAt),
    check("media_assets_focal_range", sql`(${t.focalX} is null or ${t.focalX} between 0 and 1) and (${t.focalY} is null or ${t.focalY} between 0 and 1)`),
    check("media_assets_source", sql`${t.publicId} is not null or ${t.legacyPath} is not null`),
    check("media_assets_variants_cloudinary", sql`${t.variants} is null or ${t.provider} = 'cloudinary'`),
  ],
);

/** One entry of `media_assets.variants`. */
export type CloudVariant = { publicId: string; version: string; format: string };

/** One entry of `media_assets.previous_files`. */
export type PreviousFile = {
  fileVersion: number; provider: string; publicId: string | null; providerVersion: string | null;
  legacyPath: string | null; format: string | null; bytes: number | null; width: number | null; height: number | null;
  variants: Record<string, CloudVariant> | null; replacedAt: string;
  /** Restored by "Use this file again" along with the file. */
  mime?: string | null; durationS?: number | null; originalName?: string | null; checksumSha256?: string | null;
};

/* -------------------------------------------------- chapters (categories) */

export const categories = pgTable(
  "categories",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    /** Anchor and data key, e.g. "wedding" (events.html#wedding). */
    key: text("key").notNull(),
    /** Contact form "Event type" option, e.g. "Corporate Event" (BR-120). */
    type: text("type").notNull(),
    name: text("name").notNull(),
    pieceGlyph: text("piece_glyph").notNull(),
    pieceName: text("piece_name").notNull(),
    pieceTitle: text("piece_title"),
    tagline: text("tagline").notNull(),
    description: text("description").notNull(),
    accentHex: text("accent_hex").notNull(),
    mediaId: mediaRef("media_id"),
    mediaAlt: text("media_alt"),
    subMediaId: mediaRef("sub_media_id"),
    subMediaAlt: text("sub_media_alt"),
    /** Default picture in the sub-event drawer. */
    drawerMediaId: mediaRef("drawer_media_id"),
    ...publishable(),
  },
  (t) => [
    uniqueIndex("categories_key_key").on(t.key),
    uniqueIndex("categories_type_key").on(t.type),
    check("categories_key_format", sql`${t.key} ~ '^[a-z0-9-]{1,40}$'`),
    check("categories_accent_format", sql`${t.accentHex} ~ '^#[0-9a-fA-F]{6}$'`),
  ],
);

export const subEvents = pgTable(
  "sub_events",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    categoryId: integer("category_id").notNull().references(() => categories.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    points: text("points").array().notNull().default(sql`'{}'::text[]`),
    mediaId: mediaRef("media_id"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [uniqueIndex("sub_events_category_name_key").on(t.categoryId, t.name)],
);

/** The numbered "<Chapter> services" list under each chapter. */
export const categoryServices = pgTable(
  "category_services",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    categoryId: integer("category_id").notNull().references(() => categories.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("category_services_category_idx").on(t.categoryId, t.sortOrder)],
);

/* --------------------------------------------- events (portfolio entries) */

export const events = pgTable(
  "events",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    slug: text("slug").notNull(),
    categoryId: integer("category_id").notNull().references(() => categories.id, { onDelete: "restrict" }),
    subEventId: integer("sub_event_id").references(() => subEvents.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    eventDate: date("event_date"),
    location: text("location"),
    clientDisplayName: text("client_display_name"),
    summary: text("summary").notNull().default(""),
    body: text("body"),
    coverMediaId: mediaRef("cover_media_id"),
    coverAlt: text("cover_alt"),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    ogMediaId: mediaRef("og_media_id"),
    featuredHome: boolean("featured_home").notNull().default(false),
    ...publishable(),
  },
  (t) => [
    uniqueIndex("events_slug_key").on(t.slug),
    index("events_category_idx").on(t.categoryId, t.status, t.sortOrder),
    check("events_slug_format", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(${t.slug}) <= 80`),
    check("events_title_len", sql`char_length(${t.title}) between 3 and 120`),
    check("events_summary_len", sql`char_length(${t.summary}) <= 300`),
    check("events_seo_description_len", sql`${t.seoDescription} is null or char_length(${t.seoDescription}) <= 160`),
  ],
);

export const eventMedia = pgTable(
  "event_media",
  {
    eventId: integer("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    mediaId: mediaRef("media_id").notNull(),
    placement: eventMediaPlacement("placement").notNull().default("gallery"),
    sortOrder: integer("sort_order").notNull().default(0),
    captionOverride: text("caption_override"),
    altOverride: text("alt_override"),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.mediaId, t.placement] })],
);

/* ---------------------------------------------------------------- gallery */

export const galleryItems = pgTable(
  "gallery_items",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    tab: galleryTab("tab").notNull(),
    /** Photo: the image. Reel/video: the video asset. */
    mediaId: mediaRef("media_id").notNull(),
    /** Reel/video thumbnail shown in the grid. */
    posterMediaId: mediaRef("poster_media_id"),
    filterTags: text("filter_tags").array().notNull().default(sql`'{}'::text[]`),
    caption: text("caption").notNull().default(""),
    alt: text("alt"),
    infoKicker: text("info_kicker"),
    infoTitle: text("info_title"),
    isFeature: boolean("is_feature").notNull().default(false),
    eventId: integer("event_id").references(() => events.id, { onDelete: "set null" }),
    ...publishable(),
  },
  (t) => [
    index("gallery_items_tab_idx").on(t.tab, t.status, t.sortOrder),
    check("gallery_items_caption_len", sql`char_length(${t.caption}) <= 300`),
  ],
);

/* ------------------------------------------------------------------- home */

export const homeItems = pgTable(
  "home_items",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    section: homeSection("section").notNull(),
    categoryId: integer("category_id").references(() => categories.id, { onDelete: "restrict" }),
    eventId: integer("event_id").references(() => events.id, { onDelete: "set null" }),
    mediaId: mediaRef("media_id"),
    alt: text("alt"),
    caption: text("caption"),
    title: text("title"),
    subtitle: text("subtitle"),
    /** e.g. chapter card sub-event labels, which are shortened on the home page. */
    labels: text("labels").array().notNull().default(sql`'{}'::text[]`),
    isLandscape: boolean("is_landscape").notNull().default(false),
    ...publishable(),
  },
  (t) => [index("home_items_section_idx").on(t.section, t.status, t.sortOrder)],
);

/* --------------------------------------------------------------- services */

export const services = pgTable(
  "services",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    group: serviceGroup("group").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    points: text("points").array().notNull().default(sql`'{}'::text[]`),
    previewMediaId: mediaRef("preview_media_id"),
    ...publishable(),
  },
  (t) => [index("services_group_idx").on(t.group, t.status, t.sortOrder)],
);

/* ---------------------------------------------------------------- journey */

export const journeyEntries = pgTable(
  "journey_entries",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    kind: journeyKind("kind").notNull(),
    categoryId: integer("category_id").notNull().references(() => categories.id, { onDelete: "restrict" }),
    eventId: integer("event_id").references(() => events.id, { onDelete: "set null" }),
    kicker: text("kicker").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    mediaId: mediaRef("media_id"),
    alt: text("alt"),
    ...publishable(),
  },
  (t) => [index("journey_entries_kind_idx").on(t.kind, t.status, t.sortOrder)],
);

/* ------------------------------------------------ testimonials, faq, team */

export const testimonials = pgTable("testimonials", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  authorName: text("author_name").notNull(),
  authorLabel: text("author_label").notNull(),
  quote: text("quote").notNull(),
  /** Optional verse shown before the quote; lines separated by "\n". */
  poem: text("poem"),
  lang: text("lang").notNull().default("en"),
  mediaId: mediaRef("media_id"),
  alt: text("alt"),
  ...publishable(),
});

export const faqs = pgTable("faqs", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  ...publishable(),
});

export const teamMembers = pgTable("team_members", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  initials: text("initials").notNull(),
  isLead: boolean("is_lead").notNull().default(false),
  badge: text("badge"),
  ...publishable(),
});

/* ----------------------------------------------------- small typed lists */

/**
 * Short editorial lists (reasons, process steps, values, stats, …). `data` is
 * validated per collection by the zod schemas in src/db/content.ts.
 */
export const contentItems = pgTable(
  "content_items",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    collection: text("collection").notNull(),
    mediaId: mediaRef("media_id"),
    alt: text("alt"),
    data: jsonb("data").notNull(),
    ...publishable(),
  },
  (t) => [index("content_items_collection_idx").on(t.collection, t.status, t.sortOrder)],
);

/** Single images fixed in page templates (page heroes, CTA bands, figures). */
export const mediaSlots = pgTable("media_slots", {
  key: text("key").primaryKey(),
  mediaId: mediaRef("media_id").notNull(),
  alt: text("alt"),
  ...publishable(),
});

export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  /** Optimistic lock for the admin form (FR-111). */
  version: integer("version").notNull().default(1),
  updatedAt: tstz("updated_at").notNull().defaultNow(),
  updatedBy: userRef("updated_by"),
});

/* ------------------------------------------------------ contact requests */

export const contactSubmissions = pgTable(
  "contact_submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    eventType: text("event_type").notNull(),
    subEvent: text("sub_event"),
    preferredDate: date("preferred_date"),
    guests: integer("guests"),
    bestTime: text("best_time"),
    message: text("message").notNull(),
    sourceUrl: text("source_url"),
    /** Salted hash, never the raw IP. */
    ipHash: text("ip_hash"),
    userAgent: text("user_agent"),
    status: submissionStatus("status").notNull().default("new"),
    notifiedAt: tstz("notified_at"),
    createdAt: tstz("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("contact_submissions_status_idx").on(t.status, t.createdAt),
    /** Sprint 6: rate limits per sender (BR-119 style, see src/server/contact). */
    index("contact_submissions_ip_idx").on(t.ipHash, t.createdAt),
    index("contact_submissions_email_idx").on(sql`lower(${t.email})`, t.createdAt),
    check("contact_submissions_name_len", sql`char_length(${t.name}) between 1 and 120`),
    check("contact_submissions_email_len", sql`char_length(${t.email}) between 3 and 254`),
    check("contact_submissions_message_len", sql`char_length(${t.message}) between 1 and 5000`),
    check("contact_submissions_guests_range", sql`${t.guests} is null or ${t.guests} between 1 and 100000`),
  ],
);

/* -------------------------------------------- history, audit, redirects */

export const revisions = pgTable(
  "revisions",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    entityVersion: integer("entity_version").notNull(),
    action: revisionAction("action").notNull(),
    data: jsonb("data").notNull(),
    mediaIds: uuid("media_ids").array().notNull().default(sql`'{}'::uuid[]`),
    createdBy: userRef("created_by"),
    createdAt: tstz("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("revisions_entity_idx").on(t.entityType, t.entityId, t.id),
    index("revisions_media_ids_idx").using("gin", t.mediaIds),
  ],
);

/** Append-only (enforced by trigger, see migration). No FK on the actor so entries outlive users. */
export const auditLog = pgTable(
  "audit_log",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    at: tstz("at").notNull().defaultNow(),
    actorUserId: text("actor_user_id"),
    actorEmail: text("actor_email"),
    ip: text("ip"),
    userAgent: text("user_agent"),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    details: jsonb("details"),
  },
  (t) => [index("audit_log_at_idx").on(t.at), index("audit_log_actor_idx").on(t.actorUserId, t.at)],
);

export const redirects = pgTable(
  "redirects",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    fromPath: text("from_path").notNull(),
    toPath: text("to_path"),
    code: smallint("code").notNull().default(301),
    createdAt: tstz("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("redirects_from_path_key").on(t.fromPath),
    check("redirects_code_check", sql`${t.code} in (301, 308, 410)`),
    check("redirects_target_check", sql`(${t.code} = 410) = (${t.toPath} is null)`),
  ],
);

/* ------------------------------------------------------- admin support */

/**
 * Emails the admin wants to send (password reset, invitations, security
 * alerts). Sprint 6 connects an email provider that sends and marks them;
 * until then Owners read them in the admin. The body holds one-time links,
 * so it is stored encrypted (src/server/crypto.ts) and cleared once it expires.
 */
export const emailOutbox = pgTable(
  "email_outbox",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: text("kind").notNull(),
    toEmail: text("to_email").notNull(),
    subject: text("subject").notNull(),
    bodyEnc: text("body_enc"),
    expiresAt: tstz("expires_at"),
    createdAt: tstz("created_at").notNull().defaultNow(),
    sentAt: tstz("sent_at"),
    error: text("error"),
    /** Sprint 6: delivery through Resend, with retries. */
    replyTo: text("reply_to"),
    submissionId: uuid("submission_id").references(() => contactSubmissions.id, { onDelete: "cascade" }),
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: tstz("next_attempt_at"),
    lastAttemptAt: tstz("last_attempt_at"),
    providerId: text("provider_id"),
  },
  (t) => [
    index("email_outbox_created_idx").on(t.createdAt),
    index("email_outbox_pending_idx").on(t.nextAttemptAt).where(sql`${t.sentAt} is null`),
    index("email_outbox_submission_idx").on(t.submissionId),
    check("email_outbox_kind_check", sql`${t.kind} in ('password_reset', 'invite', 'security_alert', 'contact_notification', 'contact_confirmation')`),
  ],
);

/**
 * Signed preview links (FR-131, SEC-119): one item and one saved version,
 * 24 hours, revocable. The link carries the id and an HMAC, never a password.
 */
export const previewTokens = pgTable(
  "preview_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    entityVersion: integer("entity_version").notNull(),
    createdBy: userRef("created_by"),
    createdAt: tstz("created_at").notNull().defaultNow(),
    expiresAt: tstz("expires_at").notNull(),
    revokedAt: tstz("revoked_at"),
  },
  (t) => [index("preview_tokens_entity_idx").on(t.entityType, t.entityId)],
);
