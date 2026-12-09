import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, desc, eq } from "drizzle-orm";
import { PageHeader, StatusBadge } from "@/components/admin/ui";
import { Thumb } from "@/components/admin/thumb";
import { db } from "@/db";
import { eventCards, eventCategories, mediaAssets } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin/auth";
import { adminBase, ADMIN_TIME_ZONE } from "@/lib/admin/config";
import { NewEventForm } from "./new-event-form";

export const metadata: Metadata = { title: "Events" };
export const instant = false;

const updated = (d: Date) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: ADMIN_TIME_ZONE }).format(d);

export default async function EventsPage({ searchParams }: PageProps<"/admin-internal/events">) {
  await requireAdminPage();
  const base = adminBase();
  const sp = await searchParams;
  const category = typeof sp.category === "string" ? sp.category : undefined;
  const status = sp.status === "draft" || sp.status === "published" ? sp.status : undefined;

  const [categories, events] = await Promise.all([
    db.select({ id: eventCategories.id, slug: eventCategories.slug, name: eventCategories.name }).from(eventCategories).orderBy(asc(eventCategories.displayOrder)),
    db
      .select({
        id: eventCards.id,
        title: eventCards.title,
        status: eventCards.status,
        eventDate: eventCards.eventDate,
        updatedAt: eventCards.updatedAt,
        spotlight: eventCards.isWeddingSpotlight,
        categoryName: eventCategories.name,
        cover: { publicId: mediaAssets.cloudinaryPublicId, type: mediaAssets.mediaType },
      })
      .from(eventCards)
      .innerJoin(eventCategories, eq(eventCards.categoryId, eventCategories.id))
      .leftJoin(mediaAssets, eq(eventCards.coverAssetId, mediaAssets.id))
      .where(and(category ? eq(eventCategories.slug, category) : undefined, status ? eq(eventCards.status, status) : undefined))
      .orderBy(desc(eventCards.updatedAt)),
  ]);

  const filterHref = (patch: Record<string, string | undefined>) => {
    const q = new URLSearchParams(Object.entries({ category, status, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `${base}/events${q.size ? `?${q}` : ""}`;
  };
  const chip = (active: boolean) => `rounded-full px-3 py-1 text-sm ${active ? "bg-brand-violet text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`;

  return (
    <>
      <PageHeader title="Events" description="Individual events shown on the category pages, each with its own detail page." />
      <NewEventForm categories={categories.map(({ id, name }) => ({ id, name }))} />

      <div className="mb-4 mt-8 flex flex-wrap gap-2">
        <Link href={filterHref({ category: undefined })} className={chip(!category)}>All categories</Link>
        {categories.map((c) => (
          <Link key={c.slug} href={filterHref({ category: c.slug })} className={chip(category === c.slug)}>{c.name}</Link>
        ))}
      </div>
      <div className="mb-6 flex gap-2">
        {([undefined, "published", "draft"] as const).map((s) => (
          <Link key={s ?? "any"} href={filterHref({ status: s })} className={chip(status === s)}>{s ? s[0]!.toUpperCase() + s.slice(1) : "Any status"}</Link>
        ))}
      </div>

      {events.length ? (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {events.map((e) => (
            <li key={e.id}>
              <Link href={`${base}/events/${e.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-slate-50">
                {e.cover?.publicId ? <Thumb publicId={e.cover.publicId} type={e.cover.type!} className="h-12 w-16 shrink-0" sizes="64px" /> : <div className="h-12 w-16 shrink-0 rounded-lg bg-slate-100" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-800">{e.title}</p>
                  <p className="text-xs text-slate-500">
                    {e.categoryName}
                    {e.spotlight && " · Wedding Spotlight"} · updated {updated(e.updatedAt)}
                  </p>
                </div>
                <StatusBadge status={e.status} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No events match these filters.</p>
      )}
    </>
  );
}
