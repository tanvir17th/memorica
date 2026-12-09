"use server";

import { eq, inArray, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import type { EventSnapshot } from "@/db/event-snapshot";
import { eventCards, mediaAssets } from "@/db/schema";
import { requireAdminAction } from "@/lib/admin/auth";
import { MOVES, publishChanges, reorder, seoFromForm, slugify, SLUG_RE, uniqueEventSlug } from "@/lib/admin/cms";
import {
  applySnapshot,
  checkSnapshot,
  discardDraft,
  ensureBaselineRevision,
  getRevision,
  getWorkingCopy,
  listRevisions,
  recordPublish,
  saveDraft,
  withoutDeletedAssets,
} from "@/lib/admin/event-content";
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

// ─── Save / publish (F-2: published events collect edits as pending changes) ──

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
  intent: z.enum(["save", "publish", "unpublish", "publish-changes"]),
});

const FIX = "Please fix the highlighted fields.";

export async function saveEvent(eventId: string, _prev: EventFormState, formData: FormData): Promise<EventFormState> {
  const { admin } = await requireAdminAction();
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
    return { error: FIX, fieldErrors: Object.fromEntries(issues.map((i) => [i.path.join("."), i.message])) };
  }
  const { intent, ...fields } = parsed.data;

  const working = await getWorkingCopy(eventId);
  if (!working) return { error: "This event no longer exists." };
  const [current] = await db.select({ publishedAt: eventCards.publishedAt }).from(eventCards).where(eq(eventCards.id, eventId));
  const live = working.status === "published";
  // The form edits fields and SEO; the media list comes from the working copy (edited in its own panel).
  const snapshot: EventSnapshot = { v: 1, event: fields, media: working.snapshot.media, seo: seo.data };

  const goingLive = intent === "publish" || intent === "publish-changes";
  const problems = await checkSnapshot(eventId, snapshot, { publishing: goingLive });
  if (Object.keys(problems).length) {
    return { error: problems.coverAssetId && Object.keys(problems).length === 1 ? problems.coverAssetId : FIX, fieldErrors: problems };
  }

  let message: string;
  if (live && intent === "save") {
    await saveDraft(eventId, snapshot, admin.id);
    message = "Saved as pending changes. The live page stays as it is until you publish them.";
  } else if (live && intent === "unpublish") {
    // Hidden events are edited directly, so pending changes are folded into the event.
    await db.transaction(async (tx) => {
      await applySnapshot(tx, eventId, snapshot, { status: "draft", publishedAt: current?.publishedAt ?? null });
      await discardDraft(eventId, tx);
    });
    message = "Unpublished. The event is hidden from the site.";
  } else if (goingLive) {
    const reason = !live ? "publish" : working.draft?.restoredFrom ? "restore" : "publish_changes";
    await db.transaction(async (tx) => {
      if (live) await ensureBaselineRevision(tx, eventId, null);
      await applySnapshot(tx, eventId, snapshot, { status: "published", publishedAt: current?.publishedAt ?? new Date() });
      await recordPublish(tx, eventId, snapshot, reason, admin.id);
      await discardDraft(eventId, tx);
    });
    message = live ? "Changes published. The live page is updated." : "Published. The event is live now.";
  } else {
    // A draft event: nothing is public, so edits go straight to the event.
    await db.transaction((tx) => applySnapshot(tx, eventId, snapshot));
    message = "Draft saved.";
  }

  // A spotlight change can touch other published events, so always refresh the public data.
  publishChanges("events", "seo");
  refresh();
  return { success: message };
}

export type ActionResult = { error?: string; success?: string };

/** Throws away pending changes; the live page is untouched. */
export async function discardChanges(eventId: string): Promise<ActionResult> {
  await requireAdminAction();
  uuid.parse(eventId);
  await discardDraft(eventId);
  refresh();
  return { success: "Pending changes discarded. The editor shows the live version again." };
}

/**
 * Loads an older version for review: into pending changes for a live event (publish to
 * apply, so a restore can itself be undone), or straight into a hidden event.
 */
export async function restoreRevision(eventId: string, revisionId: string): Promise<ActionResult> {
  const { admin } = await requireAdminAction();
  uuid.parse(eventId);
  uuid.parse(revisionId);
  const revision = await getRevision(eventId, revisionId);
  const working = await getWorkingCopy(eventId);
  if (!revision || !working) return { error: "That version no longer exists." };
  const { snapshot, missing } = await withoutDeletedAssets(revision.snapshot);
  const problems = await checkSnapshot(eventId, snapshot, { publishing: false });
  if (problems.slug) return { error: `This version's address (${snapshot.event.slug}) is now used by another event in the same category.` };
  if (problems.categoryId) return { error: "This version's category no longer exists." };
  if (problems.isWeddingSpotlight) snapshot.event.isWeddingSpotlight = false;

  const note = missing ? ` ${missing} file${missing === 1 ? " was" : "s were"} deleted from the library since then and ${missing === 1 ? "is" : "are"} left out.` : "";
  if (working.status === "published") {
    await saveDraft(eventId, snapshot, admin.id, { restoredFrom: revisionId });
    refresh();
    return { success: `Version loaded as pending changes. Preview it, then publish to make it live.${note}` };
  }
  await db.transaction((tx) => applySnapshot(tx, eventId, snapshot));
  publishChanges("events", "seo");
  refresh();
  return { success: `Version restored to this draft.${note}` };
}

/** Puts the previously published version back on the live page immediately. */
export async function undoLastPublish(eventId: string): Promise<ActionResult> {
  const { admin } = await requireAdminAction();
  uuid.parse(eventId);
  const working = await getWorkingCopy(eventId);
  if (!working || working.status !== "published") return { error: "Only a live event can be undone." };
  if (working.draft) return { error: "Publish or discard your pending changes first." };
  const [, previous] = await listRevisions(eventId);
  if (!previous) return { error: "There is no earlier version to go back to." };

  const { snapshot, missing } = await withoutDeletedAssets((await getRevision(eventId, previous.id))!.snapshot);
  const problems = await checkSnapshot(eventId, snapshot, { publishing: true });
  if (Object.keys(problems).length) return { error: `The earlier version can't go live as it is (${Object.values(problems)[0]}). Use Restore to load it and fix it first.` };

  await db.transaction(async (tx) => {
    await applySnapshot(tx, eventId, snapshot);
    await recordPublish(tx, eventId, snapshot, "restore", admin.id);
  });
  publishChanges("events", "seo");
  refresh();
  const note = missing ? ` ${missing} deleted file${missing === 1 ? " was" : "s were"} left out.` : "";
  return { success: `Undone. The previous version is live again.${note}` };
}

export async function deleteEvent(eventId: string) {
  await requireAdminAction();
  uuid.parse(eventId);
  // Media links, SEO, pending changes, history and redirects cascade; gallery links are cleared.
  await db.delete(eventCards).where(eq(eventCards.id, eventId));
  publishChanges("events", "gallery", "seo");
  redirect(`${adminBase()}/events`);
}

// ─── Media (photos & videos with captions) ──────────────────────────────────

/**
 * Applies a change to the event's ordered media list: to pending changes for a live
 * event, directly for a hidden one. Media items are keyed by asset id.
 */
async function mutateMedia(eventId: string, change: (media: EventSnapshot["media"]) => EventSnapshot["media"] | null) {
  const { admin } = await requireAdminAction();
  uuid.parse(eventId);
  const working = await getWorkingCopy(eventId);
  if (!working) return;
  const media = change(working.snapshot.media);
  if (!media) return;
  const snapshot = { ...working.snapshot, media };
  if (working.status === "published") {
    await saveDraft(eventId, snapshot, admin.id);
  } else {
    await db.transaction((tx) => applySnapshot(tx, eventId, snapshot));
  }
  refresh();
}

export async function addEventMedia(eventId: string, assetIds: string[]) {
  const ids = z.array(uuid).max(50).parse(assetIds);
  if (!ids.length) return;
  const found = new Set((await db.select({ id: mediaAssets.id }).from(mediaAssets).where(inArray(mediaAssets.id, ids))).map((a) => a.id));
  await mutateMedia(eventId, (media) => {
    const have = new Set(media.map((m) => m.assetId));
    const added = ids.filter((id) => found.has(id) && !have.has(id));
    return added.length ? [...media, ...added.map((assetId) => ({ assetId, caption: null, altText: null }))] : null;
  });
}

const textSchema = z.object({ caption: z.string().trim().max(1000), altText: z.string().trim().max(255) });

export async function updateEventMediaText(eventId: string, assetId: string, input: { caption: string; altText: string }) {
  uuid.parse(assetId);
  const { caption, altText } = textSchema.parse(input);
  await mutateMedia(eventId, (media) => media.map((m) => (m.assetId === assetId ? { ...m, caption: caption || null, altText: altText || null } : m)));
}

export async function moveEventMedia(eventId: string, assetId: string, move: (typeof MOVES)[number]) {
  uuid.parse(assetId);
  z.enum(MOVES).parse(move);
  await mutateMedia(eventId, (media) => {
    const order = reorder(media.map((m) => m.assetId), assetId, move);
    return order && order.map((id) => media.find((m) => m.assetId === id)!);
  });
}

export async function removeEventMedia(eventId: string, assetId: string) {
  uuid.parse(assetId);
  // Only the link is removed; the file stays in the media library for reuse.
  await mutateMedia(eventId, (media) => media.filter((m) => m.assetId !== assetId));
}
