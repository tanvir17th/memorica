import "server-only";

import { and, desc, eq, gt, lt } from "drizzle-orm";
import { db } from "@/db";
import { loginAttempts } from "@/db/schema";

/**
 * Exponential backoff on failed sign-ins (D-16), counted separately per IP hash and per email.
 * Only failures since that key's last success in the past hour count. After `free` failures,
 * each further attempt must wait base × 2^(extra failures), capped at `max`.
 * The per-email cap is shorter so that an attacker cannot lock the owner out for long.
 */
const WINDOW_MS = 60 * 60 * 1000;
const BASE_MS = 30 * 1000;
const RULES = {
  ip: { free: 5, max: 60 * 60 * 1000 },
  email: { free: 10, max: 15 * 60 * 1000 },
};

async function waitMs(where: ReturnType<typeof eq>, rule: { free: number; max: number }) {
  const rows = await db
    .select({ success: loginAttempts.success, createdAt: loginAttempts.createdAt })
    .from(loginAttempts)
    .where(and(where, gt(loginAttempts.createdAt, new Date(Date.now() - WINDOW_MS))))
    .orderBy(desc(loginAttempts.createdAt))
    .limit(200);

  let failures = 0;
  for (const row of rows) {
    if (row.success) break;
    failures++;
  }
  if (failures < rule.free) return 0;
  const delay = Math.min(BASE_MS * 2 ** (failures - rule.free), rule.max);
  return Math.max(0, rows[0]!.createdAt.getTime() + delay - Date.now());
}

/** Milliseconds until another sign-in attempt is allowed (0 = allowed now). */
export async function signInWaitMs(ipHash: string, email: string) {
  const [ip, account] = await Promise.all([
    waitMs(eq(loginAttempts.ipHash, ipHash), RULES.ip),
    waitMs(eq(loginAttempts.email, email), RULES.email),
  ]);
  return Math.max(ip, account);
}

export async function recordSignInAttempt(ipHash: string, email: string, success: boolean) {
  await db.insert(loginAttempts).values({ ipHash, email: email.slice(0, 255), success });
}

/** Attempts are kept 30 days for review, then deleted. */
export async function purgeOldSignInAttempts() {
  await db.delete(loginAttempts).where(lt(loginAttempts.createdAt, new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)));
}
