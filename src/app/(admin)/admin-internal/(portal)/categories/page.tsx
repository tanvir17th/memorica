import type { Metadata } from "next";
import Link from "next/link";
import { asc, eq, sql } from "drizzle-orm";
import { Thumb } from "@/components/admin/thumb";
import { PageHeader } from "@/components/admin/ui";
import { db } from "@/db";
import { eventCards, eventCategories, mediaAssets } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin/auth";
import { adminBase } from "@/lib/admin/config";

export const metadata: Metadata = { title: "Categories" };
export const instant = false;

export default async function CategoriesPage() {
  await requireAdminPage();
  const base = adminBase();
  const rows = await db
    .select({
      slug: eventCategories.slug,
      heading: eventCategories.heading,
      publicId: mediaAssets.cloudinaryPublicId,
      type: mediaAssets.mediaType,
      events: sql<number>`(select count(*) from ${eventCards} where ${eventCards.categoryId} = ${eventCategories.id})::int`,
    })
    .from(eventCategories)
    .leftJoin(mediaAssets, eq(eventCategories.coverAssetId, mediaAssets.id))
    .orderBy(asc(eventCategories.displayOrder));

  return (
    <>
      <PageHeader title="Categories" description="The eight event categories: their copy on the Events page, their cover and their own page." />
      <ul className="grid gap-4 sm:grid-cols-2">
        {rows.map((c) => (
          <li key={c.slug}>
            <Link href={`${base}/categories/${c.slug}`} className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 hover:border-brand-violet/40 hover:bg-slate-50">
              {c.publicId ? <Thumb publicId={c.publicId} type={c.type!} className="h-16 w-24 shrink-0" sizes="96px" /> : <div className="h-16 w-24 shrink-0 rounded-lg bg-slate-100" />}
              <div>
                <p className="font-medium text-slate-800">{c.heading}</p>
                <p className="text-xs text-slate-500">/events/{c.slug} · {c.events} event{c.events === 1 ? "" : "s"}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
