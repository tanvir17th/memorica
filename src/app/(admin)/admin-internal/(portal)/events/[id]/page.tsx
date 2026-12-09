import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { PageHeader, StatusBadge } from "@/components/admin/ui";
import { db } from "@/db";
import { eventCards, eventCategories, eventMedia, mediaAssets } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin/auth";
import { getMedia, getSeoRecord } from "@/lib/admin/cms";
import { adminBase } from "@/lib/admin/config";
import { EventForm } from "./event-form";
import { EventMediaManager } from "./event-media";

export const metadata: Metadata = { title: "Edit event" };
export const instant = false;

export default async function EditEventPage({ params }: PageProps<"/admin-internal/events/[id]">) {
  await requireAdminPage();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const [event] = await db.select().from(eventCards).where(eq(eventCards.id, id));
  if (!event) notFound();

  const [categories, cover, { seo, image }, media] = await Promise.all([
    db.select({ id: eventCategories.id, slug: eventCategories.slug, name: eventCategories.name }).from(eventCategories).orderBy(asc(eventCategories.displayOrder)),
    event.coverAssetId ? getMedia(event.coverAssetId) : null,
    getSeoRecord({ eventCardId: id }),
    db
      .select({
        id: eventMedia.id,
        caption: eventMedia.caption,
        altText: eventMedia.altText,
        publicId: mediaAssets.cloudinaryPublicId,
        type: mediaAssets.mediaType,
      })
      .from(eventMedia)
      .innerJoin(mediaAssets, eq(eventMedia.assetId, mediaAssets.id))
      .where(eq(eventMedia.eventCardId, id))
      .orderBy(asc(eventMedia.displayOrder), asc(eventMedia.createdAt)),
  ]);
  const base = adminBase();
  const categorySlug = categories.find((c) => c.id === event.categoryId)?.slug ?? "";

  return (
    <>
      <PageHeader
        back={{ href: `${base}/events`, label: "All events" }}
        title={<span className="flex flex-wrap items-center gap-3">{event.title} <StatusBadge status={event.status} /></span>}
        description={`/events/${categorySlug}/${event.slug}`}
      />
      <EventForm
        base={base}
        event={{
          id: event.id,
          title: event.title,
          slug: event.slug,
          categoryId: event.categoryId,
          summary: event.summary,
          content: event.content,
          eventDate: event.eventDate,
          location: event.location,
          isWeddingSpotlight: event.isWeddingSpotlight,
          status: event.status,
          publishedAt: event.publishedAt?.toISOString() ?? null,
        }}
        cover={cover}
        categories={categories}
        seo={seo}
        seoImage={image}
      />
      <EventMediaManager eventId={event.id} media={media} />
    </>
  );
}
