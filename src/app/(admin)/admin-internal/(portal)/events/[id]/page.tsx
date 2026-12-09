import type { Metadata } from "next";
import { asc, eq, inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { PageHeader, StatusBadge } from "@/components/admin/ui";
import { db } from "@/db";
import { admins, eventCategories, mediaAssets } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin/auth";
import { getMedia } from "@/lib/admin/cms";
import { adminBase, ADMIN_TIME_ZONE } from "@/lib/admin/config";
import { getWorkingCopy, listRevisions, parseEventSnapshot } from "@/lib/admin/event-content";
import { EventEditor } from "./event-editor";

export const metadata: Metadata = { title: "Edit event" };
export const instant = false;

const when = (d: Date) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: ADMIN_TIME_ZONE, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);

export default async function EditEventPage({ params }: PageProps<"/admin-internal/events/[id]">) {
  await requireAdminPage();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const working = await getWorkingCopy(id);
  if (!working) notFound();
  const { snapshot, draft, status } = working;
  const { event, seo } = snapshot;

  const [categories, cover, seoImage, assets, revisions, draftBy] = await Promise.all([
    db.select({ id: eventCategories.id, slug: eventCategories.slug, name: eventCategories.name }).from(eventCategories).orderBy(asc(eventCategories.displayOrder)),
    event.coverAssetId ? getMedia(event.coverAssetId) : null,
    seo?.ogImageAssetId ? getMedia(seo.ogImageAssetId) : null,
    snapshot.media.length
      ? db.select({ id: mediaAssets.id, publicId: mediaAssets.cloudinaryPublicId, type: mediaAssets.mediaType }).from(mediaAssets).where(inArray(mediaAssets.id, snapshot.media.map((m) => m.assetId)))
      : [],
    listRevisions(id),
    draft?.updatedBy ? db.select({ name: admins.name }).from(admins).where(eq(admins.id, draft.updatedBy)).then((r) => r[0]?.name ?? null) : null,
  ]);
  const base = adminBase();
  const slugOf = (categoryId: string) => categories.find((c) => c.id === categoryId)?.slug ?? "";
  const byId = new Map(assets.map((a) => [a.id, a]));
  const media = snapshot.media.flatMap((m) => {
    const a = byId.get(m.assetId);
    return a ? [{ assetId: m.assetId, caption: m.caption, altText: m.altText, publicId: a.publicId, type: a.type }] : [];
  });

  return (
    <>
      <PageHeader
        back={{ href: `${base}/events`, label: "All events" }}
        title={<span className="flex flex-wrap items-center gap-3">{event.title} <StatusBadge status={status} />{draft && <span className="inline-flex items-center rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800 ring-1 ring-inset ring-sky-200">Pending changes</span>}</span>}
        description={`/events/${slugOf(event.categoryId)}/${event.slug}`}
      />
      <EventEditor
        base={base}
        event={{ id, ...event, status }}
        pending={draft ? { updatedAt: when(draft.updatedAt), by: draftBy, restored: !!draft.restoredFrom } : null}
        cover={cover}
        categories={categories}
        seo={seo}
        seoImage={seoImage}
        media={media}
        revisions={revisions.map((r) => {
          const s = parseEventSnapshot(r.snapshot);
          return {
            id: r.id,
            reason: r.reason,
            when: when(r.createdAt),
            by: r.by,
            title: s.event.title,
            path: `/events/${slugOf(s.event.categoryId)}/${s.event.slug}`,
            mediaCount: s.media.length,
          };
        })}
      />
    </>
  );
}
