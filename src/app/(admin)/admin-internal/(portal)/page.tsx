import type { Metadata } from "next";
import Link from "next/link";
import { sql, type AnyColumn } from "drizzle-orm";
import { db } from "@/db";
import { eventCards, galleryItems, inquiries } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin/auth";
import { adminBase } from "@/lib/admin/config";

export const metadata: Metadata = { title: "Dashboard" };
export const instant = false;

const published = (status: AnyColumn) => sql<number>`count(*) filter (where ${status} = 'published')::int`;
const drafts = (status: AnyColumn) => sql<number>`count(*) filter (where ${status} = 'draft')::int`;

export default async function DashboardPage() {
  const { admin } = await requireAdminPage();
  const [[events], [gallery], [inbox]] = await Promise.all([
    db.select({ published: published(eventCards.status), drafts: drafts(eventCards.status) }).from(eventCards),
    db.select({ published: published(galleryItems.status), drafts: drafts(galleryItems.status) }).from(galleryItems),
    db.select({ unread: sql<number>`count(*) filter (where ${inquiries.status} = 'new')::int` }).from(inquiries),
  ]);

  const cards = [
    { label: "Published events", value: events!.published, note: `${events!.drafts} draft${events!.drafts === 1 ? "" : "s"}` },
    { label: "Gallery items", value: gallery!.published, note: `${gallery!.drafts} draft${gallery!.drafts === 1 ? "" : "s"}` },
    { label: "New inquiries", value: inbox!.unread, note: "Online booking arrives in Phase 5" },
  ];

  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold text-brand-navy">Welcome, {admin.name}</h1>
      <p className="mb-8 text-sm text-slate-500">An overview of what is live on the site.</p>
      <dl className="grid gap-4 sm:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-slate-200 bg-white p-5">
            <dt className="text-sm text-slate-500">{c.label}</dt>
            <dd className="mt-1 text-3xl font-semibold text-brand-navy">{c.value}</dd>
            <dd className="mt-1 text-xs text-slate-400">{c.note}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
        <p className="font-medium text-slate-700">Content editing is on its way</p>
        <p className="mt-1">
          Editing events, the gallery and SEO comes in the next phase. Meanwhile you can manage your password and
          signed-in devices under <Link href={`${adminBase()}/account`} className="font-medium text-brand-violet hover:underline">Account</Link>.
        </p>
      </div>
    </>
  );
}
