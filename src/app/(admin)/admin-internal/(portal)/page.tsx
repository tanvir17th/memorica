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
  const base = adminBase();
  const [[events], [gallery], [inbox]] = await Promise.all([
    db.select({ published: published(eventCards.status), drafts: drafts(eventCards.status) }).from(eventCards),
    db.select({ published: published(galleryItems.status), drafts: drafts(galleryItems.status) }).from(galleryItems),
    db
      .select({
        unread: sql<number>`count(*) filter (where ${inquiries.status} = 'new')::int`,
        week: sql<number>`count(*) filter (where ${inquiries.status} <> 'spam' and ${inquiries.createdAt} > now() - interval '7 days')::int`,
      })
      .from(inquiries),
  ]);

  const cards = [
    { label: "Published events", value: events!.published, note: `${events!.drafts} draft${events!.drafts === 1 ? "" : "s"}` },
    { label: "Gallery items", value: gallery!.published, note: `${gallery!.drafts} draft${gallery!.drafts === 1 ? "" : "s"}` },
    { label: "New inquiries", value: inbox!.unread, note: `${inbox!.week} received in the last 7 days`, href: "/inquiries?status=new" },
  ];

  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold text-brand-navy">Welcome, {admin.name}</h1>
      <p className="mb-8 text-sm text-slate-500">An overview of what is live on the site.</p>
      <dl className="grid gap-4 sm:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="relative rounded-xl border border-slate-200 bg-white p-5">
            <dt className="text-sm text-slate-500">
              {"href" in c ? <Link href={`${base}${c.href}`} className="after:absolute after:inset-0 hover:text-brand-violet">{c.label}</Link> : c.label}
            </dt>
            <dd className="mt-1 text-3xl font-semibold text-brand-navy">{c.value}</dd>
            <dd className="mt-1 text-xs text-slate-400">{c.note}</dd>
          </div>
        ))}
      </dl>
      <h2 className="mb-3 mt-10 text-sm font-semibold uppercase tracking-wider text-slate-400">Manage</h2>
      <ul className="grid gap-4 sm:grid-cols-2">
        {[
          { href: "/inquiries", title: "Inquiries", text: "Booking requests from the contact form: reply, add notes, track status." },
          { href: "/events", title: "Events", text: "Create events, write their story, add photos and videos, publish." },
          { href: "/gallery", title: "Gallery", text: "Add, order and publish gallery photos and videos." },
          { href: "/categories", title: "Categories", text: "Edit category copy, covers and their pages." },
          { href: "/seo", title: "SEO", text: "Search titles, descriptions and share images for the main pages." },
          { href: "/media", title: "Media", text: "Every uploaded file and where it is used; delete unused files." },
        ].map((l) => (
          <li key={l.href}>
            <Link href={`${base}${l.href}`} className="block h-full rounded-xl border border-slate-200 bg-white p-5 hover:border-brand-violet/40 hover:bg-slate-50">
              <p className="font-medium text-brand-navy">{l.title} →</p>
              <p className="mt-1 text-sm text-slate-500">{l.text}</p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
