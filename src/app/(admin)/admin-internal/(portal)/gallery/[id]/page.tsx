import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { PageHeader, StatusBadge } from "@/components/admin/ui";
import { db } from "@/db";
import { eventCards, eventCategories, galleryItems, mediaAssets } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin/auth";
import { adminBase } from "@/lib/admin/config";
import { GalleryItemForm } from "./gallery-item-form";

export const metadata: Metadata = { title: "Edit gallery item" };
export const instant = false;

export default async function EditGalleryItemPage({ params }: PageProps<"/admin-internal/gallery/[id]">) {
  await requireAdminPage();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [row] = await db
    .select({ item: galleryItems, publicId: mediaAssets.cloudinaryPublicId, type: mediaAssets.mediaType })
    .from(galleryItems)
    .innerJoin(mediaAssets, eq(galleryItems.assetId, mediaAssets.id))
    .where(eq(galleryItems.id, id));
  if (!row) notFound();

  const [categories, events] = await Promise.all([
    db.select({ id: eventCategories.id, name: eventCategories.name }).from(eventCategories).orderBy(asc(eventCategories.displayOrder)),
    db.select({ id: eventCards.id, title: eventCards.title, categoryId: eventCards.categoryId, status: eventCards.status }).from(eventCards).orderBy(asc(eventCards.title)),
  ]);
  const base = adminBase();
  const { item } = row;

  return (
    <>
      <PageHeader back={{ href: `${base}/gallery`, label: "Gallery" }} title={<span className="flex flex-wrap items-center gap-3">{item.title} <StatusBadge status={item.status} /></span>} />
      <GalleryItemForm
        item={{ id: item.id, title: item.title, caption: item.caption, altText: item.altText, categoryId: item.categoryId, eventCardId: item.eventCardId, layout: item.layout, status: item.status, publicId: row.publicId, type: row.type }}
        categories={categories}
        events={events}
      />
    </>
  );
}
