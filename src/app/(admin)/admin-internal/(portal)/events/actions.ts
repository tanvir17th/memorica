"use server";

import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { eventCards, eventCategories, eventMedia, mediaAssets } from "@/db/schema";
import { requireAdminAction } from "@/lib/admin/auth";
import { MOVES, publishChanges, reorder, saveSeo, seoFromForm, slugify, SLUG_RE, uniqueEventSlug } from "@/lib/admin/cms";
import { adminBase } from "@/lib/admin/config";

export type EventFormState = { error?: string; success?: string; fieldErrors?: Record<string, string> };

const uuid = z.string().uuid();

// ─── Create ──────────────────────────────────────────────────────────────────

const createSchema = z.object({
  title: z.string().trim().min(1, "Give the event a title.").max(255),
  categoryId: uuid,
});

export async function createEvent(_prev: EventFormState, formData: FormData): Promise<EventFormState> {
  await requireAdminAction();
  const parsed = createSchema.safeParse({ title: formData.get("title"), categoryId: formData.get("categoryId") });
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };
  const { title, categoryId } = parsed.data;

  const slug = await uniqueEventSlug(categoryId, slugify(title));
  const [{ max }] = (await db
    .select({ max: sql<number>`coalesce(max(${eventCards.displayOrder}), 0)::int` })
    .from(eventCards)
    .where(eq(eventCards.categoryId, categoryId))) as [{ max: number }];
  const [row] = await db.insert(eventCards).values({ title, slug, categoryId, displayOrder: max + 10 }).returning({ id: eventCards.id });
  // Drafts are invisible publicly, so no cache to update yet.
  redirect(`${adminBase()}/events/${row!.id}`);
}

// ─── Save / publish ──────────────────────────────────────────────────────────

const optionalText = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`).transform((v) => v || null);

const eventSchema = z.object({
  title: z.string().trim().min(1, "Give the event a title.").max(255),
  slug: z.string().trim().toLowerCase().min(1, "Add a URL slug.").max(120).regex(SLUG_RE, "Use lowercase letters, numbers and single hyphens, e.g. rahman-khan-wedding."),
  categoryId: uuid,
  summary: optionalText(500),
  content: optionalText(20000),
  eventDate: z.union([z.literal("").transform(() => null), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.")]),
  location: optionalText(255),
  coverAssetId: z.union([z.literal("").transform(() => null), uuid]),
  isWeddingSpotlight: z.boolean(),
  intent: z.enum(["save", "publish", "unpublish"]),
});

export async function saveEvent(eventId: string, _prev: EventFormState, formData: FormData): Promise<EventFormState> {
  await requireAdminAction();
  uuid.parse(eventId);
  const get = (k: string) => String(formData.get(k) ?? "");
  const parsed = eventSchema.safeParse({
    title: get("title"),
    slug: get("slug"),
    categoryId: get("categoryId"),
    summary: get("summary"),
    content: get("content"),
    eventDate: get("eventDate"),
    location: get("location"),
    coverAssetId: get("coverAssetId"),
    isWeddingSpotlight: formData.get("isWeddingSpotlight") === "on",
    intent: get("intent") || "save",
  });
  const seo = seoFromForm(formData);
  if (!parsed.success || !seo.success) {
    const issues = [...(parsed.error?.issues ?? []), ...(seo.error?.issues.map((i) => ({ ...i, path: ["seo", ...i.path] })) ?? [])];
    const fieldErrors = Object.fromEntries(issues.map((i) => [i.path.join("."), i.message]));
    return { error: "Please fix the highlighted fields.", fieldErrors };
  }
  const { intent, ...data } = parsed.data;

  const [current] = await db.select({ status: eventCards.status, publishedAt: eventCards.publishedAt }).from(eventCards).where(eq(eventCards.id, eventId));
  if (!current) return { error: "This event no longer exists." };
  const [category] = await db.select({ slug: eventCategories.slug }).from(eventCategories).where(eq(eventCategories.id, data.categoryId));
  if (!category) return { error: "Choose a category.", fieldErrors: { categoryId: "Choose a category." } };

  const clash = await db
    .select({ id: eventCards.id })
    .from(eventCards)
    .where(and(eq(eventCards.categoryId, data.categoryId), eq(eventCards.slug, data.slug), ne(eventCards.id, eventId)));
  if (clash.length) return { error: "Please fix the highlighted fields.", fieldErrors: { slug: "Another event in this category already uses this slug." } };

  if (data.isWeddingSpotlight && category.slug !== "wedding") {
    return { error: "Please fix the highlighted fields.", fieldErrors: { isWeddingSpotlight: "Only wedding events can be the Wedding Spotlight." } };
  }

  const status = intent === "publish" ? "published" : intent === "unpublish" ? "draft" : current.status;
  if (status === "published" && !data.coverAssetId) {
    return { error: "Add a cover image before publishing: it is shown on event cards and when shared.", fieldErrors: { coverAssetId: "Required to publish." } };
  }

  await db.transaction(async (tx) => {
    if (data.isWeddingSpotlight) {
      // One spotlight at a time (D-08): flagging this event clears the others.
      await tx.update(eventCards).set({ isWeddingSpotlight: false }).where(and(eq(eventCards.isWeddingSpotlight, true), ne(eventCards.id, eventId)));
    }
    await tx
      .update(eventCards)
      .set({ ...data, status, publishedAt: status === "published" ? (current.publishedAt ?? new Date()) : current.publishedAt })
      .where(eq(eventCards.id, eventId));
    await saveSeo({ eventCardId: eventId }, seo.data, tx);
  });

  publishChanges("events", "seo");
  refresh();
  const message =
    intent === "publish" ? "Published. The event is live now." :
    intent === "unpublish" ? "Unpublished. The event is hidden from the site." :
    status === "published" ? "Saved. Changes are live." : "Draft saved.";
  return { success: message };
}

export async function deleteEvent(eventId: string) {
  await requireAdminAction();
  uuid.parse(eventId);
  // event_media and its SEO row cascade; gallery links are cleared (set null).
  await db.delete(eventCards).where(eq(eventCards.id, eventId));
  publishChanges("events", "gallery", "seo");
  redirect(`${adminBase()}/events`);
}

// ─── Media (photos & videos with captions) ──────────────────────────────────

async function mediaIds(eventId: string) {
  return (
    await db.select({ id: eventMedia.id }).from(eventMedia).where(eq(eventMedia.eventCardId, eventId)).orderBy(asc(eventMedia.displayOrder), asc(eventMedia.createdAt))
  ).map((r) => r.id);
}

export async function addEventMedia(eventId: string, assetIds: string[]) {
  await requireAdminAction();
  uuid.parse(eventId);
  const ids = z.array(uuid).max(50).parse(assetIds);
  if (!ids.length) return;
  const existing = await mediaIds(eventId);
  const assets = await db.select({ id: mediaAssets.id }).from(mediaAssets).where(inArray(mediaAssets.id, ids));
  await db
    .insert(eventMedia)
    .values(assets.map((a, i) => ({ eventCardId: eventId, assetId: a.id, displayOrder: (existing.length + i + 1) * 10 })))
    .onConflictDoNothing();
  publishChanges("events");
  refresh();
}

const textSchema = z.object({ caption: z.string().trim().max(1000), altText: z.string().trim().max(255) });

export async function updateEventMediaText(mediaId: string, input: { caption: string; altText: string }) {
  await requireAdminAction();
  uuid.parse(mediaId);
  const { caption, altText } = textSchema.parse(input);
  await db.update(eventMedia).set({ caption: caption || null, altText: altText || null }).where(eq(eventMedia.id, mediaId));
  publishChanges("events");
  refresh();
}

export async function moveEventMedia(mediaId: string, move: (typeof MOVES)[number]) {
  await requireAdminAction();
  uuid.parse(mediaId);
  z.enum(MOVES).parse(move);
  const [row] = await db.select({ eventId: eventMedia.eventCardId }).from(eventMedia).where(eq(eventMedia.id, mediaId));
  if (!row) return;
  const order = reorder(await mediaIds(row.eventId), mediaId, move);
  if (!order) return;
  await db.transaction(async (tx) => {
    for (const [i, id] of order.entries()) await tx.update(eventMedia).set({ displayOrder: (i + 1) * 10 }).where(eq(eventMedia.id, id));
  });
  publishChanges("events");
  refresh();
}

export async function removeEventMedia(mediaId: string) {
  await requireAdminAction();
  uuid.parse(mediaId);
  // Only the link is removed; the file stays in the media library for reuse.
  await db.delete(eventMedia).where(eq(eventMedia.id, mediaId));
  publishChanges("events");
  refresh();
}
