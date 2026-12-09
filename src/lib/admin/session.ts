import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt, ne, or } from "drizzle-orm";
import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "@/db";
import { adminSessions, admins, type Admin } from "@/db/schema";
import { adminBase, SECURE_COOKIES, SESSION_ABSOLUTE_MS, SESSION_COOKIE, SESSION_IDLE_MS, SESSION_TOUCH_MS } from "./config";

export type AdminUser = Pick<Admin, "id" | "email" | "name" | "role">;
export type CurrentSession = { sessionId: string; admin: AdminUser };

/** Only the SHA-256 of the cookie token is stored, so a database leak yields no usable sessions. */
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const cookieOptions = (expires: Date) => ({
  httpOnly: true,
  secure: SECURE_COOKIES,
  sameSite: "strict" as const,
  // Scoped to the secret path: the cookie is never sent with public-site requests.
  path: adminBase(),
  expires,
  priority: "high" as const,
});

export async function createSession(adminId: string, meta: { ipHash: string; userAgent: string | null }) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_ABSOLUTE_MS);
  await db.insert(adminSessions).values({ tokenHash: hashToken(token), adminId, expiresAt, ...meta });
  (await cookies()).set(SESSION_COOKIE, token, cookieOptions(expiresAt));
}

/** The signed-in admin for this request, or null. Deduplicated per request with React `cache`. */
export const getSession = cache(async (): Promise<CurrentSession | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 64) return null;

  const [row] = await db
    .select({
      sessionId: adminSessions.id,
      lastSeenAt: adminSessions.lastSeenAt,
      expiresAt: adminSessions.expiresAt,
      id: admins.id,
      email: admins.email,
      name: admins.name,
      role: admins.role,
    })
    .from(adminSessions)
    .innerJoin(admins, eq(adminSessions.adminId, admins.id))
    .where(eq(adminSessions.tokenHash, hashToken(token)));
  if (!row) return null;

  const now = Date.now();
  if (row.expiresAt.getTime() <= now || row.lastSeenAt.getTime() + SESSION_IDLE_MS <= now) {
    await db.delete(adminSessions).where(eq(adminSessions.id, row.sessionId));
    return null;
  }
  if (now - row.lastSeenAt.getTime() > SESSION_TOUCH_MS) {
    await db.update(adminSessions).set({ lastSeenAt: new Date(now) }).where(eq(adminSessions.id, row.sessionId));
  }
  const { sessionId, id, email, name, role } = row;
  return { sessionId, admin: { id, email, name, role } };
});

export async function destroyCurrentSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(adminSessions).where(eq(adminSessions.tokenHash, hashToken(token)));
  jar.set(SESSION_COOKIE, "", cookieOptions(new Date(0)));
}

export async function revokeOtherSessions(adminId: string, keepSessionId: string) {
  await db.delete(adminSessions).where(and(eq(adminSessions.adminId, adminId), ne(adminSessions.id, keepSessionId)));
}

export async function listActiveSessions(adminId: string) {
  const now = Date.now();
  return db
    .select({
      id: adminSessions.id,
      createdAt: adminSessions.createdAt,
      lastSeenAt: adminSessions.lastSeenAt,
      userAgent: adminSessions.userAgent,
    })
    .from(adminSessions)
    .where(
      and(
        eq(adminSessions.adminId, adminId),
        gt(adminSessions.expiresAt, new Date(now)),
        gt(adminSessions.lastSeenAt, new Date(now - SESSION_IDLE_MS)),
      ),
    )
    .orderBy(adminSessions.lastSeenAt);
}

/** Housekeeping run after each successful sign-in: drop sessions that can no longer be used. */
export async function purgeExpiredSessions() {
  const now = Date.now();
  await db
    .delete(adminSessions)
    .where(or(lt(adminSessions.expiresAt, new Date(now)), lt(adminSessions.lastSeenAt, new Date(now - SESSION_IDLE_MS))));
}
