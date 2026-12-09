"use server";

import { asc, eq, inArray, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { eventCards, galleryItems, mediaAssets } from "@/db/schema";
import { requireAdminAction } from "@/lib/admin/auth";
import { MOVES, publishChanges, reorder } from "@/lib/admin/cms";
import { adminBase } from "@/lib/admin/config";

export type GalleryFormState = { error?: string; success?: string; fieldErrors?: Record<string, string> };
const uuid = z.string().uuid();

const titleFrom = (filename: string | null, alt: string | null) =>
  (alt || filename?.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim() || "Untitled").slice(0, 255);

/** New items start as drafts at the end of the gallery. */
export async function addGalleryItems(assetIds: string[]) {
  await requireAdminAction();
  const ids = z.array(uuid).min(1).max(50).parse(assetIds);
  const assets = await db.select().from(mediaAssets).where(inArray(mediaAssets.id, ids));
  const [{ max }] = (await db.select({ max: sql<number>`coalesce(max(${galleryItems.displayOrder}), 0)::int` }).from(galleryItems)) as [{ max: number }];
  await db.insert(galleryItems).values(
    assets.map((a, i) => ({ assetId: a.id, title: titleFrom(a.originalFilename, a.altText), altText: a.altText, displayOrder: max + (i + 1) * 10 })),
  );
  refresh();
}

async function orderedIds() {
  return (await db.select({ id: galleryItems.id }).from(galleryItems).orderBy(asc(galleryItems.displayOrder), asc(galleryItems.createdAt))).map((r) => r.id);
}

export async function moveGalleryItem(id: string, move: (typeof MOVES)[number]) {
  await requireAdminAction();
  uuid.parse(id);
  z.enum(MOVES).parse(move);
  const order = reorder(await orderedIds(), id, move);
  if (!order) return;
  await db.transaction(async (tx) => {
    for (const [i, itemId] of order.entries()) await tx.update(galleryItems).set({ displayOrder: (i + 1) * 10 }).where(eq(galleryItems.id, itemId));
  });
  publishChanges("gallery");
  refresh();
}

export async function setGalleryStatus(id: string, status: "draft" | "published") {
  await requireAdminAction();
  uuid.parse(id);
  z.enum(["draft", "published"]).parse(status);
  await db.update(galleryItems).set({ status }).where(eq(galleryItems.id, id));
  publishChanges("gallery");
  refresh();
}

export async function publishAllGalleryDrafts() {
  await requireAdminAction();
  await db.update(galleryItems).set({ status: "published" }).where(eq(galleryItems.status, "draft"));
  publishChanges("gallery");
  refresh();
}

const itemSchema = z.object({
  title: z.string().trim().min(1, "Add a title.").max(255),
  caption: z.string().trim().max(1000).transform((v) => v || null),
  altText: z.string().trim().max(255).transform((v) => v || null),
  // "" = Behind the Scenes (no category).
  categoryId: z.union([z.literal("").transform(() => null), uuid]),
  eventCardId: z.union([z.literal("").transform(() => null), uuid]),
  layout: z.enum(["standard", "wide", "large"]),
  status: z.enum(["draft", "published"]),
});

export async function saveGalleryItem(id: string, _prev: GalleryFormState, formData: FormData): Promise<GalleryFormState> {
  await requireAdminAction();
  uuid.parse(id);
  const get = (k: string) => String(formData.get(k) ?? "");
  const parsed = itemSchema.safeParse({ title: get("title"), caption: get("caption"), altText: get("altText"), categoryId: get("categoryId"), eventCardId: get("eventCardId"), layout: get("layout"), status: get("status") });
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message])) };

  const data = parsed.data;
  if (data.eventCardId) {
    const [ev] = await db.select({ categoryId: eventCards.categoryId }).from(eventCards).where(eq(eventCards.id, data.eventCardId));
    if (!ev) return { error: "That event no longer exists." };
    // A linked event implies its category, so the filter chip always matches the event.
    data.categoryId = ev.categoryId;
  }
  await db.update(galleryItems).set(data).where(eq(galleryItems.id, id));
  publishChanges("gallery");
  refresh();
  return { success: data.status === "published" ? "Saved. Changes are live." : "Saved as draft (not shown on the site)." };
}

export async function deleteGalleryItem(id: string) {
  await requireAdminAction();
  uuid.parse(id);
  await db.delete(galleryItems).where(eq(galleryItems.id, id));
  publishChanges("gallery");
  redirect(`${adminBase()}/gallery`);
}
