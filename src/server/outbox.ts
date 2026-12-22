/**
 * Emails the admin needs to send. Sprint 6 connects an email provider that
 * delivers and marks them; until then they wait here and Owners read them in
 * the admin (Outbox). Bodies can hold one-time links, so they are encrypted at
 * rest and dropped from view once their link has expired.
 */
import { and, desc, eq } from "drizzle-orm";
import * as s from "@/db/schema";
import { open, seal } from "./crypto";
import type { Db } from "./db";

export type EmailKind = "password_reset" | "invite" | "security_alert";

export async function queueEmail(db: Db, m: { kind: EmailKind; to: string; subject: string; body: string; expiresAt?: Date }): Promise<void> {
  await db.insert(s.emailOutbox).values({
    kind: m.kind, toEmail: m.to, subject: m.subject, bodyEnc: seal("outbox", m.body), expiresAt: m.expiresAt ?? null,
  });
}

/** Sends a security alert to every active Owner (BR-119, SEC-113). */
export async function alertOwners(db: Db, subject: string, body: string): Promise<number> {
  const owners = await db.select({ email: s.admin_users.email }).from(s.admin_users)
    .where(and(eq(s.admin_users.role, "owner"), eq(s.admin_users.status, "active")));
  for (const o of owners) await queueEmail(db, { kind: "security_alert", to: o.email, subject, body });
  return owners.length;
}

export type OutboxItem = {
  id: string; kind: string; to: string; subject: string; body: string | null; expired: boolean;
  createdAt: Date; sentAt: Date | null;
};

export async function listOutbox(db: Db, limit = 100): Promise<OutboxItem[]> {
  const rows = await db.select().from(s.emailOutbox).orderBy(desc(s.emailOutbox.createdAt)).limit(limit);
  const now = Date.now();
  return rows.map((r) => {
    const expired = !!r.expiresAt && r.expiresAt.getTime() <= now;
    return {
      id: r.id, kind: r.kind, to: r.toEmail, subject: r.subject,
      body: expired || !r.bodyEnc ? null : open("outbox", r.bodyEnc),
      expired, createdAt: r.createdAt, sentAt: r.sentAt,
    };
  });
}
