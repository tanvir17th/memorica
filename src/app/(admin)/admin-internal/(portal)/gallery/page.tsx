import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { PageHeader } from "@/components/admin/ui";
import { db } from "@/db";
import { eventCategories, galleryItems, mediaAssets } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin/auth";
import { adminBase } from "@/lib/admin/config";
import { GalleryManager } from "./gallery-manager";

export const metadata: Metadata = { title: "Gallery" };
export const instant = false;

export default async function GalleryAdminPage() {
  await requireAdminPage();
  const items = await db
    .select({
      id: galleryItems.id,
      title: galleryItems.title,
      status: galleryItems.status,
      layout: galleryItems.layout,
      filter: eventCategories.name,
      publicId: mediaAssets.cloudinaryPublicId,
      type: mediaAssets.mediaType,
      alt: galleryItems.altText,
    })
    .from(galleryItems)
    .innerJoin(mediaAssets, eq(galleryItems.assetId, mediaAssets.id))
    .leftJoin(eventCategories, eq(galleryItems.categoryId, eventCategories.id))
    .orderBy(asc(galleryItems.displayOrder), asc(galleryItems.createdAt));

  return (
    <>
      <PageHeader title="Gallery" description="Photos and videos on the Gallery page, in display order. New items start as drafts." />
      <GalleryManager base={adminBase()} items={items.map((i) => ({ ...i, filter: i.filter ?? "Behind the Scenes" }))} />
    </>
  );
}
