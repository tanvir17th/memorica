/**
 * Memorica — Neon PostgreSQL schema (Drizzle ORM).
 *
 * This supersedes SRS v2.1 §5.3. Differences from the SRS are deliberate and
 * logged in docs/DECISIONS.md (D-06 … D-10):
 *   - Cloudinary assets live in one `media_assets` table; events and the gallery
 *     reference them (an asset can appear in both without re-uploading).
 *   - `gallery_items` is its own table: many gallery photos belong to no event.
 *   - `page_seo` targets exactly one of: a static page key, an event card, or a
 *     category, enforced by a CHECK constraint and real foreign keys.
 *   - Status columns are Postgres enums, not free-text VARCHAR.
 *   - `admin_sessions` and `login_attempts` back the stealth admin (FR-10.4).
 */
import { sql } from "drizzle-orm";
import type { EventSnapshot } from "./event-snapshot";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

// ─── Shared helpers ──────────────────────────────────────────────────────────

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/** lowercase-kebab-case, no leading/trailing/double hyphens */
const SLUG_PATTERN = "^[a-z0-9]+(-[a-z0-9]+)*$";

// ─── Enums ───────────────────────────────────────────────────────────────────

export const adminRole = pgEnum("admin_role", ["owner", "editor"]);
export const publishStatus = pgEnum("publish_status", ["draft", "published"]);
export const mediaType = pgEnum("media_type", ["image", "video"]);
export const galleryLayout = pgEnum("gallery_layout", ["standard", "wide", "large"]);
export const inquiryStatus = pgEnum("inquiry_status", ["new", "contacted", "closed", "spam"]);

// ─── Admin & authentication (FR-10) ──────────────────────────────────────────

export const admins = pgTable(
  "admins",
  {
    id: id(),
    email: varchar("email", { length: 255 }).notNull(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    role: adminRole("role").notNull().default("editor"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // Case-insensitive uniqueness; the app always stores lowercase too.
    uniqueIndex("admins_email_lower_uq").on(sql`lower(${t.email})`),
  ],
);

/**
 * Server-side sessions. The cookie holds a random token; only its SHA-256
 * hash is stored, so a database leak does not leak live sessions.
 */
export const adminSessions = pgTable(
  "admin_sessions",
  {
    id: id(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
    adminId: uuid("admin_id")
      .notNull()
      .references(() => admins.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    /** Absolute expiry; inactivity expiry is computed from last_seen_at. */
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipHash: varchar("ip_hash", { length: 64 }),
    userAgent: varchar("user_agent", { length: 512 }),
  },
  (t) => [index("admin_sessions_admin_idx").on(t.adminId), index("admin_sessions_expires_idx").on(t.expiresAt)],
);

/** Every login attempt, for per-IP and per-account exponential backoff. */
export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: id(),
    ipHash: varchar("ip_hash", { length: 64 }).notNull(),
    email: varchar("email", { length: 255 }),
    success: boolean("success").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("login_attempts_ip_time_idx").on(t.ipHash, t.createdAt),
    index("login_attempts_email_time_idx").on(t.email, t.createdAt),
  ],
);

// ─── Media (Cloudinary-backed) ───────────────────────────────────────────────

export const mediaAssets = pgTable(
  "media_assets",
  {
    id: id(),
    cloudinaryPublicId: varchar("cloudinary_public_id", { length: 255 }).notNull().unique(),
    mediaType: mediaType("media_type").notNull(),
    secureUrl: text("secure_url").notNull(),
    format: varchar("format", { length: 20 }),
    width: integer("width"),
    height: integer("height"),
    bytes: integer("bytes"),
    /** Videos only. */
    durationSeconds: real("duration_seconds"),
    /** Default alt text; a usage (event media / gallery item) may override it. */
    altText: varchar("alt_text", { length: 255 }),
    originalFilename: varchar("original_filename", { length: 255 }),
    createdAt: createdAt(),
  },
  (t) => [index("media_assets_type_idx").on(t.mediaType, t.createdAt)],
);

// ─── Events (FR-2, FR-11) ────────────────────────────────────────────────────

/** The 8 fixed verticals. Seeded; admins edit copy/cover, not the set itself. */
export const eventCategories = pgTable(
  "event_categories",
  {
    id: id(),
    name: varchar("name", { length: 100 }).notNull().unique(),
    slug: varchar("slug", { length: 100 }).notNull().unique(),
    /** Long-form heading used on /events, e.g. "Festive Events". */
    heading: varchar("heading", { length: 150 }).notNull(),
    description: text("description"),
    /** "Events We Cover" list on /events. */
    coveredItems: jsonb("covered_items").$type<string[]>().notNull().default([]),
    /** Short tag chips on the home-page category card. */
    cardTags: jsonb("card_tags").$type<string[]>().notNull().default([]),
    coverAssetId: uuid("cover_asset_id").references(() => mediaAssets.id, { onDelete: "restrict" }),
    displayOrder: integer("display_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [check("event_categories_slug_format", sql`${t.slug} ~ ${sql.raw(`'${SLUG_PATTERN}'`)}`)],
);

/** Individual projects, e.g. "Rahman–Khan Wedding, Dec 2025" → /events/wedding/rahman-khan-wedding */
export const eventCards = pgTable(
  "event_cards",
  {
    id: id(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => eventCategories.id, { onDelete: "restrict" }),
    title: varchar("title", { length: 255 }).notNull(),
    slug: varchar("slug", { length: 255 }).notNull(),
    summary: text("summary"),
    /** Markdown, rendered and sanitised server-side. */
    content: text("content"),
    eventDate: date("event_date"),
    location: varchar("location", { length: 255 }),
    coverAssetId: uuid("cover_asset_id").references(() => mediaAssets.id, { onDelete: "restrict" }),
    isFeatured: boolean("is_featured").notNull().default(false),
    isWeddingSpotlight: boolean("is_wedding_spotlight").notNull().default(false),
    status: publishStatus("status").notNull().default("draft"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    displayOrder: integer("display_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("event_cards_category_slug_uq").on(t.categoryId, t.slug),
    index("event_cards_listing_idx").on(t.status, t.categoryId, t.displayOrder),
    check("event_cards_slug_format", sql`${t.slug} ~ ${sql.raw(`'${SLUG_PATTERN}'`)}`),
    check(
      "event_cards_published_at_set",
      sql`${t.status} <> 'published' OR ${t.publishedAt} IS NOT NULL`,
    ),
  ],
);

/** Ordered photos/videos with captions on an event's detail page. */
export const eventMedia = pgTable(
  "event_media",
  {
    id: id(),
    eventCardId: uuid("event_card_id")
      .notNull()
      .references(() => eventCards.id, { onDelete: "cascade" }),
    assetId: uuid("asset_id")
      .notNull()
      .references(() => mediaAssets.id, { onDelete: "restrict" }),
    caption: text("caption"),
    /** Overrides media_assets.alt_text for this usage. */
    altText: varchar("alt_text", { length: 255 }),
    displayOrder: integer("display_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [
    index("event_media_card_order_idx").on(t.eventCardId, t.displayOrder),
    uniqueIndex("event_media_card_asset_uq").on(t.eventCardId, t.assetId),
  ],
);

// ─── Gallery (FR-4) ──────────────────────────────────────────────────────────

export const galleryItems = pgTable(
  "gallery_items",
  {
    id: id(),
    assetId: uuid("asset_id")
      .notNull()
      .references(() => mediaAssets.id, { onDelete: "restrict" }),
    /** Filter chip. NULL = "Behind the Scenes" (studio / journey photos). */
    categoryId: uuid("category_id").references(() => eventCategories.id, { onDelete: "set null" }),
    /** Optional link through to the event this photo came from. */
    eventCardId: uuid("event_card_id").references(() => eventCards.id, { onDelete: "set null" }),
    title: varchar("title", { length: 255 }).notNull(),
    caption: text("caption"),
    altText: varchar("alt_text", { length: 255 }),
    layout: galleryLayout("layout").notNull().default("standard"),
    status: publishStatus("status").notNull().default("draft"),
    displayOrder: integer("display_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("gallery_items_listing_idx").on(t.status, t.displayOrder)],
);

// ─── SEO (FR-12) ─────────────────────────────────────────────────────────────

export const STATIC_PAGE_KEYS = [
  "home",
  "events",
  "services",
  "gallery",
  "journey",
  "about",
  "contact",
] as const;
export type StaticPageKey = (typeof STATIC_PAGE_KEYS)[number];

export const pageSeo = pgTable(
  "page_seo",
  {
    id: id(),
    /** Exactly one of page_key / event_card_id / category_id is set. */
    pageKey: varchar("page_key", { length: 50 }).unique(),
    eventCardId: uuid("event_card_id")
      .unique()
      .references(() => eventCards.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .unique()
      .references(() => eventCategories.id, { onDelete: "cascade" }),
    metaTitle: varchar("meta_title", { length: 255 }),
    metaDescription: text("meta_description"),
    focusKeywords: text("focus_keywords"),
    canonicalUrl: text("canonical_url"),
    ogTitle: varchar("og_title", { length: 255 }),
    ogDescription: text("og_description"),
    ogImageAssetId: uuid("og_image_asset_id").references(() => mediaAssets.id, { onDelete: "restrict" }),
    noIndex: boolean("no_index").notNull().default(false),
    /** Extra JSON-LD merged over the generated defaults. */
    structuredData: jsonb("structured_data").$type<Record<string, unknown>>(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check(
      "page_seo_exactly_one_target",
      sql`num_nonnulls(${t.pageKey}, ${t.eventCardId}, ${t.categoryId}) = 1`,
    ),
  ],
);

// ─── Inquiries (FR-7) ────────────────────────────────────────────────────────

export const inquiries = pgTable(
  "inquiries",
  {
    id: id(),
    fullName: varchar("full_name", { length: 150 }).notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    phone: varchar("phone", { length: 50 }),
    categoryId: uuid("category_id").references(() => eventCategories.id, { onDelete: "set null" }),
    /** Free text when the visitor picks "Other". */
    eventTypeOther: varchar("event_type_other", { length: 150 }),
    targetDate: date("target_date"),
    guestCount: integer("guest_count"),
    meetingPreference: varchar("meeting_preference", { length: 50 }),
    companyWebsite: varchar("company_website", { length: 255 }),
    message: text("message").notNull(),
    status: inquiryStatus("status").notNull().default("new"),
    adminNotes: text("admin_notes"),
    /** Page the visitor came from, e.g. "/events/wedding". */
    sourcePath: varchar("source_path", { length: 255 }),
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
    ipHash: varchar("ip_hash", { length: 64 }),
    userAgent: varchar("user_agent", { length: 512 }),
    /** Why the spam checks flagged it (D-30); null for inquiries that passed. */
    spamReason: varchar("spam_reason", { length: 100 }),
    /** When the owner's notification email was accepted by Resend; null if not (yet) sent. */
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    notifyError: varchar("notify_error", { length: 500 }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("inquiries_status_time_idx").on(t.status, t.createdAt),
    index("inquiries_ip_time_idx").on(t.ipHash, t.createdAt),
    index("inquiries_email_time_idx").on(t.email, t.createdAt),
    check("inquiries_guest_count_positive", sql`${t.guestCount} IS NULL OR ${t.guestCount} > 0`),
  ],
);

// ─── Safe live editing (F-2) ─────────────────────────────────────────────────

export const revisionReason = pgEnum("revision_reason", ["publish", "publish_changes", "restore"]);

/** Pending changes to a published event; the live rows stay untouched until published. */
export const eventDrafts = pgTable("event_drafts", {
  eventCardId: uuid("event_card_id")
    .primaryKey()
    .references(() => eventCards.id, { onDelete: "cascade" }),
  snapshot: jsonb("snapshot").$type<EventSnapshot>().notNull(),
  /** Set when an older revision was loaded; publishing then records the revision as a "restore". */
  restoredFrom: uuid("restored_from"),
  updatedBy: uuid("updated_by").references(() => admins.id, { onDelete: "set null" }),
  updatedAt: updatedAt(),
});

/** What went live, and when: one row per publish (newest 30 kept per event). */
export const eventRevisions = pgTable(
  "event_revisions",
  {
    id: id(),
    eventCardId: uuid("event_card_id")
      .notNull()
      .references(() => eventCards.id, { onDelete: "cascade" }),
    snapshot: jsonb("snapshot").$type<EventSnapshot>().notNull(),
    reason: revisionReason("reason").notNull(),
    createdBy: uuid("created_by").references(() => admins.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("event_revisions_event_time_idx").on(t.eventCardId, t.createdAt)],
);

/** Old public addresses of an event, answered with a permanent redirect to its current one. */
export const eventSlugRedirects = pgTable(
  "event_slug_redirects",
  {
    id: id(),
    categorySlug: varchar("category_slug", { length: 100 }).notNull(),
    slug: varchar("slug", { length: 255 }).notNull(),
    eventCardId: uuid("event_card_id")
      .notNull()
      .references(() => eventCards.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("event_slug_redirects_path_uq").on(t.categorySlug, t.slug)],
);

// ─── Media deletion (F-1) ────────────────────────────────────────────────────

/** Cloudinary deletions that failed after the database row was removed; retried from the studio. */
export const mediaDeletionFailures = pgTable("media_deletion_failures", {
  id: id(),
  cloudinaryPublicId: varchar("cloudinary_public_id", { length: 255 }).notNull().unique(),
  mediaType: mediaType("media_type").notNull(),
  error: text("error"),
  attempts: integer("attempts").notNull().default(1),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// ─── Inferred types ──────────────────────────────────────────────────────────

export type Admin = typeof admins.$inferSelect;
export type MediaAsset = typeof mediaAssets.$inferSelect;
export type NewMediaAsset = typeof mediaAssets.$inferInsert;
export type EventCategory = typeof eventCategories.$inferSelect;
export type EventCard = typeof eventCards.$inferSelect;
export type EventMedia = typeof eventMedia.$inferSelect;
export type GalleryItem = typeof galleryItems.$inferSelect;
export type PageSeo = typeof pageSeo.$inferSelect;
export type Inquiry = typeof inquiries.$inferSelect;
export type NewInquiry = typeof inquiries.$inferInsert;
export type EventDraft = typeof eventDrafts.$inferSelect;
export type EventRevision = typeof eventRevisions.$inferSelect;
