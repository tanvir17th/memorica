import { desc } from "drizzle-orm";
import { AuditLog } from "@/components/studio/Owner";
import { NotAllowed, Shell } from "@/components/studio/Shell";
import { db } from "@/db/client";
import * as s from "@/db/schema";
import { requirePage } from "@/server/page-auth";

export const metadata = { title: "Audit log" };

export default async function AuditPage() {
  const { session, base, csrf, allowed } = await requirePage("audit.read", "/audit");
  if (!allowed) return <Shell session={session} base={base} csrf={csrf} active="audit"><h1>Audit log</h1><NotAllowed /></Shell>;
  const rows = await db.select().from(s.auditLog).orderBy(desc(s.auditLog.id)).limit(101);
  const entries = rows.slice(0, 100).map((r) => ({
    id: r.id, at: r.at.toISOString(), actorEmail: r.actorEmail, ip: r.ip, action: r.action, targetType: r.targetType, targetId: r.targetId, details: r.details,
  }));
  return (
    <Shell session={session} base={base} csrf={csrf} active="audit">
      <h1>Audit log</h1>
      <p className="muted small">Sign-ins, content and media changes, and admin changes. Entries can’t be edited or deleted; they’re kept for a year.</p>
      <AuditLog base={base} csrf={csrf} initial={{ entries, more: rows.length > 100, page: 0 }} />
    </Shell>
  );
}
