/**
 * Single-use tokens kept in admin_verifications: the code step between
 * password and session ("mfa", 10 minutes), password reset links ("reset",
 * 30 minutes, FR-104) and invitations ("invite", 72 hours, FR-105). Only the
 * token's SHA-256 is stored (identifier "<purpose>:<hash>"); the token itself
 * exists in the cookie or the emailed link.
 */
import { and, eq, gt, like } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import * as s from "@/db/schema";
import { randomToken, sha256 } from "../crypto";
import type { Db } from "../db";

export type TokenPurpose = "mfa" | "reset" | "invite";

export const TOKEN_TTL_MS: Record<TokenPurpose, number> = {
  mfa: 10 * 60_000,
  reset: 30 * 60_000,
  invite: 72 * 60 * 60_000,
};

export type TokenData = { userId: string; attempts?: number; enrol?: boolean };

const identifier = (purpose: TokenPurpose, token: string) => `${purpose}:${sha256(token)}`;

export async function issueToken(db: Db, purpose: TokenPurpose, data: TokenData, now = new Date()): Promise<{ token: string; expiresAt: Date }> {
  const token = randomToken();
  const expiresAt = new Date(now.getTime() + TOKEN_TTL_MS[purpose]);
  await db.insert(s.admin_verifications).values({
    id: randomUUID(), identifier: identifier(purpose, token), value: JSON.stringify(data), expiresAt, createdAt: now, updatedAt: now,
  });
  return { token, expiresAt };
}

type Found = { id: string; data: TokenData; expiresAt: Date };

/** The token's data if it exists and has not expired. Does not use it up. */
export async function findToken(db: Db, purpose: TokenPurpose, token: string | null | undefined, now = new Date()): Promise<Found | null> {
  if (!token || !/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const [row] = await db.select().from(s.admin_verifications)
    .where(and(eq(s.admin_verifications.identifier, identifier(purpose, token)), gt(s.admin_verifications.expiresAt, now)));
  if (!row) return null;
  try {
    const data = JSON.parse(row.value) as TokenData;
    return typeof data.userId === "string" ? { id: row.id, data, expiresAt: row.expiresAt } : null;
  } catch {
    return null;
  }
}

/**
 * Uses a token up: deletes it and returns its data, or null if it was already
 * used, expired or unknown. Of two simultaneous calls only one succeeds.
 */
export async function consumeToken(db: Db, purpose: TokenPurpose, token: string | null | undefined, now = new Date()): Promise<TokenData | null> {
  const found = await findToken(db, purpose, token, now);
  if (!found) return null;
  const deleted = await db.delete(s.admin_verifications).where(eq(s.admin_verifications.id, found.id)).returning({ id: s.admin_verifications.id });
  return deleted.length ? found.data : null;
}

export async function updateTokenData(db: Db, id: string, data: TokenData): Promise<void> {
  await db.update(s.admin_verifications).set({ value: JSON.stringify(data), updatedAt: new Date() }).where(eq(s.admin_verifications.id, id));
}

export async function deleteToken(db: Db, id: string): Promise<void> {
  await db.delete(s.admin_verifications).where(eq(s.admin_verifications.id, id));
}

/** Withdraws every open token of one purpose for a user (e.g. older reset links after a reset). */
export async function revokeTokens(db: Db, purpose: TokenPurpose, userId: string): Promise<void> {
  const rows = await db.select({ id: s.admin_verifications.id, value: s.admin_verifications.value }).from(s.admin_verifications)
    .where(like(s.admin_verifications.identifier, `${purpose}:%`));
  for (const r of rows) {
    try {
      if ((JSON.parse(r.value) as TokenData).userId === userId) await deleteToken(db, r.id);
    } catch {
      /* not ours */
    }
  }
}
