import type { Metadata } from "next";
import { and, desc, eq, ne, sql, type SQL } from "drizzle-orm";
import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { db } from "@/db";
import { eventCategories, inquiries } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin/auth";
import { adminBase, ADMIN_TIME_ZONE } from "@/lib/admin/config";
import { formatDate } from "@/lib/format";
import { emailConfigured } from "@/lib/inquiries/notify";
import { InquiryBadge } from "./status";

export const metadata: Metadata = { title: "Inquiries" };
export const instant = false;

const PAGE_SIZE = 50;
const TABS = [
  { key: "inbox", label: "Inbox", where: ne(inquiries.status, "spam") },
  { key: "new", label: "New", where: eq(inquiries.status, "new") },
  { key: "contacted", label: "Contacted", where: eq(inquiries.status, "contacted") },
  { key: "closed", label: "Closed", where: eq(inquiries.status, "closed") },
  { key: "spam", label: "Spam", where: eq(inquiries.status, "spam") },
] as const satisfies readonly { key: string; label: string; where: SQL }[];

const received = (d: Date) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: ADMIN_TIME_ZONE, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);

export default async function InquiriesPage({ searchParams }: PageProps<"/admin-internal/inquiries">) {
  await requireAdminPage();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.status) ?? TABS[0];
  const page = Math.max(1, Math.min(1000, Number(sp.page) || 1));

  const [rows, [counts]] = await Promise.all([
    db
      .select({
        id: inquiries.id,
        fullName: inquiries.fullName,
        email: inquiries.email,
        status: inquiries.status,
        category: eventCategories.name,
        other: inquiries.eventTypeOther,
        targetDate: inquiries.targetDate,
        guestCount: inquiries.guestCount,
        createdAt: inquiries.createdAt,
        notifiedAt: inquiries.notifiedAt,
        notifyError: inquiries.notifyError,
        preview: sql<string>`left(${inquiries.message}, 140)`,
      })
      .from(inquiries)
      .leftJoin(eventCategories, eq(inquiries.categoryId, eventCategories.id))
      .where(and(tab.where))
      .orderBy(desc(inquiries.createdAt), desc(inquiries.id))
      .limit(PAGE_SIZE + 1)
      .offset((page - 1) * PAGE_SIZE),
    db
      .select({
        inbox: sql<number>`count(*) filter (where ${inquiries.status} <> 'spam')::int`,
        new: sql<number>`count(*) filter (where ${inquiries.status} = 'new')::int`,
        contacted: sql<number>`count(*) filter (where ${inquiries.status} = 'contacted')::int`,
        closed: sql<number>`count(*) filter (where ${inquiries.status} = 'closed')::int`,
        spam: sql<number>`count(*) filter (where ${inquiries.status} = 'spam')::int`,
      })
      .from(inquiries),
  ]);
  const base = adminBase();
  const list = rows.slice(0, PAGE_SIZE);
  const href = (status: string, p = 1) => `${base}/inquiries?${new URLSearchParams({ ...(status !== "inbox" && { status }), ...(p > 1 && { page: String(p) }) })}`.replace(/\?$/, "");
  const emailReady = emailConfigured();

  return (
    <>
      <PageHeader title="Inquiries" description="Requests sent through the contact form, newest first." />
      {!emailReady && (
        <p className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Email notifications are not set up yet, so new inquiries only appear here. Add <code>RESEND_API_KEY</code> and <code>INQUIRY_EMAIL_TO</code> to turn them on.
        </p>
      )}
      <nav aria-label="Filter inquiries" className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={href(t.key)}
            aria-current={tab.key === t.key ? "page" : undefined}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 ring-inset ${tab.key === t.key ? "bg-brand-lilac text-brand-violet ring-brand-violet/30" : "text-slate-600 ring-slate-200 hover:bg-slate-50"}`}
          >
            {t.label} <span className="ml-1 text-xs opacity-70">{counts?.[t.key] ?? 0}</span>
          </Link>
        ))}
      </nav>

      {list.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 px-6 py-12 text-center text-sm text-slate-500">
          {tab.key === "spam" ? "No spam. Suspected spam is kept here for 30 days." : "No inquiries here yet."}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {list.map((i) => (
            <li key={i.id}>
              <Link href={`${base}/inquiries/${i.id}`} className={`block px-5 py-4 hover:bg-slate-50 ${i.status === "new" ? "bg-sky-50/40" : ""}`}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className={`text-slate-900 ${i.status === "new" ? "font-semibold" : "font-medium"}`}>{i.fullName}</span>
                  <InquiryBadge status={i.status} />
                  {i.status !== "spam" && !i.notifiedAt && i.notifyError && emailReady && (
                    <span className="text-xs font-medium text-amber-700" title={i.notifyError}>Email not sent</span>
                  )}
                  <span className="ml-auto text-xs text-slate-500">{received(i.createdAt)}</span>
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  {[i.category ?? (i.other ? `Other: ${i.other}` : null), i.targetDate ? formatDate(i.targetDate) : null, i.guestCount ? `${i.guestCount} guests` : null]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p className="mt-1 truncate text-sm text-slate-500">{i.preview}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6 flex gap-4 text-sm font-medium">
        {page > 1 && <Link href={href(tab.key, page - 1)} className="text-brand-violet hover:underline">← Newer</Link>}
        {rows.length > PAGE_SIZE && <Link href={href(tab.key, page + 1)} className="text-brand-violet hover:underline">Older →</Link>}
      </div>
    </>
  );
}
