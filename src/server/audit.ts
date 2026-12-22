/**
 * Audit log (FR-134, BR-117): one append-only row per security- or
 * content-relevant action, with who, from where, when and on what. The
 * database refuses updates and deletes (migration 0001).
 */
import * as s from "@/db/schema";
import type { Db } from "./db";

export type Actor = { id: string; email: string } | null;
export type RequestInfo = { ip: string; userAgent: string };

export type AuditEntry = {
  actor: Actor;
  req: RequestInfo | null;
  action: string;
  targetType?: string;
  targetId?: string | number;
  details?: Record<string, unknown>;
};

export async function audit(db: Db, e: AuditEntry): Promise<void> {
  await db.insert(s.auditLog).values({
    actorUserId: e.actor?.id ?? null,
    actorEmail: e.actor?.email ?? null,
    ip: e.req?.ip ?? null,
    userAgent: e.req?.userAgent.slice(0, 400) ?? null,
    action: e.action,
    targetType: e.targetType ?? null,
    targetId: e.targetId == null ? null : String(e.targetId),
    details: e.details ?? null,
  });
}
