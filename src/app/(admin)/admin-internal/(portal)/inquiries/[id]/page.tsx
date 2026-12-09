import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Card, PageHeader } from "@/components/admin/ui";
import { siteConfig } from "@/config/site";
import { db } from "@/db";
import { eventCategories, inquiries } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin/auth";
import { adminBase, ADMIN_TIME_ZONE } from "@/lib/admin/config";
import { formatDate } from "@/lib/format";
import { emailConfigured } from "@/lib/inquiries/notify";
import { InquiryBadge } from "../status";
import { InquiryControls, NotificationStatus } from "./controls";

export const metadata: Metadata = { title: "Inquiry" };
export const instant = false;

const when = (d: Date) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: ADMIN_TIME_ZONE, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);

export default async function InquiryPage({ params }: PageProps<"/admin-internal/inquiries/[id]">) {
  await requireAdminPage();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [row] = await db
    .select({ inquiry: inquiries, category: eventCategories.name })
    .from(inquiries)
    .leftJoin(eventCategories, eq(inquiries.categoryId, eventCategories.id))
    .where(eq(inquiries.id, id));
  if (!row) notFound();
  const { inquiry: i, category } = row;

  const eventType = category ?? (i.eventTypeOther ? `Other: ${i.eventTypeOther}` : "Not specified");
  const subject = `Your ${siteConfig.name} inquiry${i.targetDate ? ` for ${formatDate(i.targetDate)}` : ""}`;
  const mailto = `mailto:${encodeURIComponent(i.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`Hi ${i.fullName.split(/\s+/)[0]},\n\nThank you for contacting ${siteConfig.name}.\n\n`)}`;
  const details: [string, React.ReactNode][] = [
    ["Email", <a key="e" href={mailto} className="text-brand-violet hover:underline">{i.email}</a>],
    ["Phone", i.phone ? <a key="p" href={`tel:${i.phone.replace(/[^\d+]/g, "")}`} className="text-brand-violet hover:underline">{i.phone}</a> : null],
    ["Event type", eventType],
    ["Preferred date", i.targetDate ? formatDate(i.targetDate) : null],
    ["Guests", i.guestCount],
    ["Meeting preference", i.meetingPreference],
    ["Company / website", i.companyWebsite ? <a key="w" href={i.companyWebsite} target="_blank" rel="noopener noreferrer nofollow" className="text-brand-violet hover:underline">{i.companyWebsite}</a> : null],
    ["Received", when(i.createdAt)],
    ["Came from", i.sourcePath],
    ["Privacy consent", when(i.consentAt)],
  ];

  return (
    <>
      <PageHeader
        back={{ href: `${adminBase()}/inquiries`, label: "All inquiries" }}
        title={<span className="flex flex-wrap items-center gap-3">{i.fullName} <InquiryBadge status={i.status} /></span>}
        description={`${eventType}${i.targetDate ? ` · ${formatDate(i.targetDate)}` : ""}`}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <div className="space-y-6">
          {i.spamReason && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              Flagged as spam automatically: {i.spamReason}. No email was sent. If it is a real request, mark it as new.
            </p>
          )}
          <Card title="Message">
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{i.message}</p>
          </Card>
          <Card title="Details">
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[10rem_1fr]">
              {details
                .filter(([, v]) => v !== null && v !== undefined && v !== "")
                .map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="break-words text-slate-800">{v}</dd>
                  </div>
                ))}
            </dl>
          </Card>
        </div>
        <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          <InquiryControls id={i.id} status={i.status} notes={i.adminNotes} mailto={mailto} name={i.fullName} />
          {i.status !== "spam" && (
            <NotificationStatus id={i.id} sentAt={i.notifiedAt ? when(i.notifiedAt) : null} error={i.notifyError} configured={emailConfigured()} />
          )}
        </div>
      </div>
    </>
  );
}
