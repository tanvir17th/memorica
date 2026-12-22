/**
 * Admin sessions (FR-103, BR-118, SEC-103): server-side rows in
 * admin_sessions; the browser holds only a random 256-bit token in an
 * HttpOnly, SameSite=Strict cookie scoped to the admin path (Secure in
 * production). The database stores the token's SHA-256, never the token.
 *
 * Lifetimes: 12 hours from sign-in at most (never extended) and 30 minutes
 * without a request. Signing in always creates a new session (rotation);
 * sign-out, password change, password reset, role change and disabling an
 * account delete sessions.
 */
import { and, eq, lt, ne, or } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import * as s from "@/db/schema";
import { randomToken, sha256 } from "../crypto";
import type { Db } from "../db";
import { adminBase, isProduction } from "../env";

export const IDLE_MS = 30 * 60_000;
export const ABSOLUTE_MS = 12 * 60 * 60_000;
/** "Last seen" is written at most this often, not on every request. */
const TOUCH_MS = 60_000;

export const sessionCookieName = () => (isProduction() ? "__Secure-mm_s" : "mm_s");
export const mfaCookieName = () => (isProduction() ? "__Secure-mm_m" : "mm_m");

export type Role = "owner" | "editor";
export type SessionUser = { id: string; email: string; name: string; role: Role; twoFactorEnabled: boolean };
export type Session = { id: string; tokenHash: string; createdAt: Date; lastSeenAt: Date; expiresAt: Date; user: SessionUser };

/** Set-Cookie value for an admin cookie. */
export function cookie(name: string, value: string, maxAgeSeconds: number): string {
  const parts = [`${name}=${value}`, `Path=${adminBase()}`, "HttpOnly", "SameSite=Strict", `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`];
  if (isProduction()) parts.push("Secure");
  return parts.join("; ");
}
export const clearCookie = (name: string) => cookie(name, "", 0);

export function readCookie(header: string | null | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) {
      const v = part.slice(i + 1).trim();
      return /^[A-Za-z0-9_-]{20,100}$/.test(v) ? v : null;
    }
  }
  return null;
}

export async function createSession(db: Db, userId: string, req: { ip: string; userAgent: string }, now = new Date()) {
  const token = randomToken();
  await db.insert(s.admin_sessions).values({
    id: randomUUID(),
    token: sha256(token),
    userId,
    createdAt: now,
    updatedAt: now,
    expiresAt: new Date(now.getTime() + ABSOLUTE_MS),
    ipAddress: req.ip,
    userAgent: req.userAgent.slice(0, 400),
  });
  return { token, maxAgeSeconds: ABSOLUTE_MS / 1000 };
}

/**
 * The session for a cookie token, or null when it is unknown, expired, idle
 * too long, or its account is no longer active. Expired rows are deleted.
 * Refreshes "last seen" (at most once a minute).
 */
export async function readSession(db: Db, token: string | null, now = new Date()): Promise<Session | null> {
  if (!token) return null;
  const tokenHash = sha256(token);
  const [row] = await db
    .select({ session: s.admin_sessions, user: s.admin_users })
    .from(s.admin_sessions)
    .innerJoin(s.admin_users, eq(s.admin_users.id, s.admin_sessions.userId))
    .where(eq(s.admin_sessions.token, tokenHash));
  if (!row) return null;
  const { session, user } = row;
  const t = now.getTime();
  const lastSeen = session.updatedAt.getTime();
  if (t >= session.expiresAt.getTime() || t - lastSeen > IDLE_MS || user.status !== "active" || !user.twoFactorEnabled) {
    await db.delete(s.admin_sessions).where(eq(s.admin_sessions.id, session.id));
    return null;
  }
  let lastSeenAt = session.updatedAt;
  if (t - lastSeen > TOUCH_MS) {
    lastSeenAt = now;
    await db.update(s.admin_sessions).set({ updatedAt: now }).where(eq(s.admin_sessions.id, session.id));
  }
  return {
    id: session.id, tokenHash, createdAt: session.createdAt, lastSeenAt, expiresAt: session.expiresAt,
    user: { id: user.id, email: user.email, name: user.name, role: user.role as Role, twoFactorEnabled: !!user.twoFactorEnabled },
  };
}

export async function revokeSession(db: Db, sessionId: string): Promise<void> {
  await db.delete(s.admin_sessions).where(eq(s.admin_sessions.id, sessionId));
}

/** Ends every session of a user, optionally keeping one (the caller's own). Returns how many ended. */
export async function revokeUserSessions(db: Db, userId: string, keepSessionId?: string): Promise<number> {
  const rows = await db.delete(s.admin_sessions)
    .where(keepSessionId ? and(eq(s.admin_sessions.userId, userId), ne(s.admin_sessions.id, keepSessionId)) : eq(s.admin_sessions.userId, userId))
    .returning({ id: s.admin_sessions.id });
  return rows.length;
}

/** Housekeeping: deletes sessions past their absolute or idle limit. */
export async function deleteExpiredSessions(db: Db, now = new Date()): Promise<void> {
  await db.delete(s.admin_sessions).where(or(
    lt(s.admin_sessions.expiresAt, now),
    lt(s.admin_sessions.updatedAt, new Date(now.getTime() - IDLE_MS)),
  ));
}
