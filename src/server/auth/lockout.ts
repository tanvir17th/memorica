/**
 * Sign-in throttling (BR-119, SEC-106). Failed password or code attempts are
 * audit entries ("auth.login_failed"), so the counts below come straight from
 * the audit log:
 * - 5 failures for one email address within 15 minutes lock that address;
 * - 20 failures from one IP address within 15 minutes lock that IP;
 * a lock lasts 15 minutes, is itself an audit entry ("auth.lockout") and
 * sends an alert to every Owner. Unknown addresses are counted the same way
 * as real ones, so throttling reveals nothing about which accounts exist.
 */
import { and, count, eq, gt, sql } from "drizzle-orm";
import * as s from "@/db/schema";
import { audit, type RequestInfo } from "../audit";
import type { Db } from "../db";
import { alertOwners } from "../outbox";

export const ACCOUNT_LIMIT = 5;
export const IP_LIMIT = 20;
export const WINDOW_MS = 15 * 60_000;
export const LOCK_MS = 15 * 60_000;

const since = (now: Date, ms: number) => new Date(now.getTime() - ms);

async function failures(db: Db, where: ReturnType<typeof and>, now: Date): Promise<number> {
  const [r] = await db.select({ n: count() }).from(s.auditLog)
    .where(and(eq(s.auditLog.action, "auth.login_failed"), gt(s.auditLog.at, since(now, WINDOW_MS)), where));
  return Number(r?.n ?? 0);
}

async function activeLock(db: Db, scope: "account" | "ip", key: string, now: Date): Promise<boolean> {
  const field = scope === "account" ? "email" : "ip";
  const [r] = await db.select({ n: count() }).from(s.auditLog).where(and(
    eq(s.auditLog.action, "auth.lockout"),
    gt(s.auditLog.at, since(now, LOCK_MS)),
    sql`${s.auditLog.details}->>'scope' = ${scope}`,
    sql`${s.auditLog.details}->>${field} = ${key}`,
  ));
  return Number(r?.n ?? 0) > 0;
}

/** Whether attempts for this email or from this IP are currently blocked. */
export async function isLocked(db: Db, email: string, ip: string, now = new Date()): Promise<boolean> {
  return (await activeLock(db, "account", email, now)) || (await activeLock(db, "ip", ip, now));
}

/** Failures recorded so far in the window; used for a small growing delay before answering. */
export async function recentFailures(db: Db, email: string, now = new Date()): Promise<number> {
  return failures(db, sql`${s.auditLog.details}->>'email' = ${email}`, now);
}

/**
 * Records one failed attempt and locks the email or IP when it reaches its
 * limit. Returns true when this failure started a lock.
 */
export async function recordFailure(
  db: Db,
  a: { email: string; userId: string | null; step: "password" | "code"; req: RequestInfo },
  now = new Date(),
): Promise<boolean> {
  await audit(db, {
    actor: null, req: a.req, action: "auth.login_failed",
    targetType: a.userId ? "admin_user" : undefined, targetId: a.userId ?? undefined,
    details: { email: a.email, step: a.step },
  });
  let locked = false;
  const byAccount = await failures(db, sql`${s.auditLog.details}->>'email' = ${a.email}`, now);
  if (byAccount >= ACCOUNT_LIMIT && !(await activeLock(db, "account", a.email, now))) {
    await audit(db, { actor: null, req: a.req, action: "auth.lockout", targetType: a.userId ? "admin_user" : undefined, targetId: a.userId ?? undefined, details: { scope: "account", email: a.email, failures: byAccount } });
    await alertOwners(db, "Memorica admin: sign-in locked",
      `${byAccount} failed sign-in attempts for ${a.email} in the last 15 minutes, the last one from IP ${a.req.ip}. ` +
      `Sign-in for this address is blocked for 15 minutes. If this wasn't one of your admins, review the audit log.`);
    locked = true;
  }
  const byIp = await failures(db, eq(s.auditLog.ip, a.req.ip), now);
  if (byIp >= IP_LIMIT && !(await activeLock(db, "ip", a.req.ip, now))) {
    await audit(db, { actor: null, req: a.req, action: "auth.lockout", details: { scope: "ip", ip: a.req.ip, failures: byIp } });
    await alertOwners(db, "Memorica admin: sign-in blocked for an IP address",
      `${byIp} failed sign-in attempts from IP ${a.req.ip} in the last 15 minutes. Sign-in from this address is blocked for 15 minutes.`);
    locked = true;
  }
  return locked;
}
