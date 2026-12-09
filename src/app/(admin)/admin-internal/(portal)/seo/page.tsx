import type { Metadata } from "next";
import Link from "next/link";
import { isNotNull } from "drizzle-orm";
import { PageHeader } from "@/components/admin/ui";
import { db } from "@/db";
import { pageSeo, STATIC_PAGE_KEYS } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin/auth";
import { adminBase } from "@/lib/admin/config";
import { PAGE_LABELS } from "./pages";

export const metadata: Metadata = { title: "SEO" };
export const instant = false;

export default async function SeoPage() {
  await requireAdminPage();
  const base = adminBase();
  const rows = await db.select().from(pageSeo).where(isNotNull(pageSeo.pageKey));
  const byKey = new Map(rows.map((r) => [r.pageKey, r]));

  return (
    <>
      <PageHeader
        title="SEO"
        description={<>Search and sharing details for the main pages. Each event and category has its own SEO section in its editor (<Link href={`${base}/events`} className="text-brand-violet hover:underline">Events</Link>, <Link href={`${base}/categories`} className="text-brand-violet hover:underline">Categories</Link>).</>}
      />
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {STATIC_PAGE_KEYS.map((key) => {
          const seo = byKey.get(key);
          return (
            <li key={key}>
              <Link href={`${base}/seo/${key}`} className="block px-5 py-4 hover:bg-slate-50">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-medium text-slate-800">{PAGE_LABELS[key].label} <span className="text-xs font-normal text-slate-400">{PAGE_LABELS[key].path}</span></p>
                  {seo?.noIndex && <span className="text-xs font-medium text-amber-700">Hidden from search</span>}
                </div>
                <p className="mt-1 truncate text-sm text-[#1a0dab]">{seo?.metaTitle || "Default title"}</p>
                <p className="truncate text-xs text-slate-500">{seo?.metaDescription || "No description yet"}</p>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
