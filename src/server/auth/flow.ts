/**
 * Admin sign-in (FR-102 to FR-105), in two steps as in SRS §5.2:
 * 1. email + password → a short-lived "code step" token (cookie);
 * 2. authenticator code (or a backup code) → session cookie.
 * An admin without an authenticator yet sets one up in step 2 (first sign-in);
 * two-factor is required for every admin (OQ-104).
 */
import { and, count, eq, gt, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import * as s from "@/db/schema";
import { audit, type RequestInfo } from "../audit";
import { open, seal } from "../crypto";
import type { Db } from "../db";
import { adminBase, siteUrl } from "../env";
import { queueEmail } from "../outbox";
import { isLocked, recentFailures, recordFailure } from "./lockout";
import { equalizeTiming, hashPassword, needsRehash, passwordProblems, verifyPassword } from "./password";
import { createSession, revokeUserSessions, type Session } from "./session";
import { consumeToken, deleteToken, findToken, issueToken, revokeTokens, TOKEN_TTL_MS, updateTokenData } from "./tokens";
import { generateBackupCodes, generateTotpSecret, hashBackupCode, looksLikeBackupCode, otpauthUri, verifyTotp } from "./totp";

export const MSG = {
  invalidPassword: "Invalid email or password.",
  invalidCode: "That code didn't work. Enter the current code from your authenticator app, or a backup code.",
  throttled: "Too many attempts. Wait 15 minutes, then try again.",
  expired: "This sign-in has expired. Start again.",
} as const;

/** Wrong code attempts allowed on one code-step token before the password must be entered again. */
const MAX_CODE_ATTEMPTS = 5;

export const normaliseEmail = (email: string) => email.trim().toLowerCase();
export const isEmail = (email: string) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Small growing pause before answering a failure (SEC-106 progressive delay). */
const failurePause = async (db: Db, email: string) => sleep(Math.min(3000, 250 * (await recentFailures(db, email))));

async function userByEmail(db: Db, email: string) {
  const [row] = await db.select({ user: s.admin_users, password: s.admin_accounts.password, accountId: s.admin_accounts.id })
    .from(s.admin_users)
    .leftJoin(s.admin_accounts, and(eq(s.admin_accounts.userId, s.admin_users.id), eq(s.admin_accounts.providerId, "credential")))
    .where(eq(s.admin_users.email, email));
  return row ?? null;
}

export async function setPassword(db: Db, userId: string, password: string): Promise<void> {
  const hash = await hashPassword(password);
  const [account] = await db.select({ id: s.admin_accounts.id }).from(s.admin_accounts)
    .where(and(eq(s.admin_accounts.userId, userId), eq(s.admin_accounts.providerId, "credential")));
  const now = new Date();
  if (account) await db.update(s.admin_accounts).set({ password: hash, updatedAt: now }).where(eq(s.admin_accounts.id, account.id));
  else await db.insert(s.admin_accounts).values({ id: randomUUID(), accountId: userId, providerId: "credential", userId, password: hash, createdAt: now, updatedAt: now });
}

/* ------------------------------------------------------------ step 1 */

export type PasswordResult =
  | { ok: true; pendingToken: string; maxAgeSeconds: number; enrol: boolean }
  | { ok: false; status: 401 | 429; message: string };

export async function signInWithPassword(db: Db, input: { email: string; password: string }, req: RequestInfo): Promise<PasswordResult> {
  const email = normaliseEmail(input.email).slice(0, 254);
  if (await isLocked(db, email, req.ip)) {
    await audit(db, { actor: null, req, action: "auth.login_throttled", details: { email } });
    return { ok: false, status: 429, message: MSG.throttled };
  }
  const found = isEmail(email) ? await userByEmail(db, email) : null;
  const usable = found && found.user.status === "active" && found.password;
  const passwordOk = usable ? await verifyPassword(input.password, found.password) : (await equalizeTiming(input.password), false);
  if (!usable || !passwordOk) {
    await failurePause(db, email);
    const nowLocked = await recordFailure(db, { email, userId: found?.user.id ?? null, step: "password", req });
    return { ok: false, status: nowLocked ? 429 : 401, message: nowLocked ? MSG.throttled : MSG.invalidPassword };
  }
  if (needsRehash(found.password!)) await setPassword(db, found.user.id, input.password);
  const enrol = !found.user.twoFactorEnabled;
  const { token } = await issueToken(db, "mfa", { userId: found.user.id, attempts: 0, enrol });
  return { ok: true, pendingToken: token, maxAgeSeconds: TOKEN_TTL_MS.mfa / 1000, enrol };
}

/* ------------------------------------------------------------ step 2 */

export type CodeStep = { userId: string; email: string; name: string; enrol: boolean; setup: { secret: string; uri: string } | null };

/**
 * What the code page shows for a code-step token, or null if it is unknown or
 * expired. For a first sign-in it prepares (or re-shows) an authenticator
 * secret that becomes active only once a code from it is entered.
 */
export async function codeStep(db: Db, pendingToken: string | null): Promise<CodeStep | null> {
  const pending = await findToken(db, "mfa", pendingToken);
  if (!pending) return null;
  const [user] = await db.select().from(s.admin_users).where(eq(s.admin_users.id, pending.data.userId));
  if (!user || user.status !== "active") return null;
  if (!pending.data.enrol) return { userId: user.id, email: user.email, name: user.name, enrol: false, setup: null };
  const [existing] = await db.select().from(s.admin_two_factors).where(eq(s.admin_two_factors.userId, user.id));
  let secret = existing && existing.verified === false ? open("totp-secret", existing.secret) : null;
  if (!secret) {
    secret = generateTotpSecret();
    if (existing) await db.delete(s.admin_two_factors).where(eq(s.admin_two_factors.id, existing.id));
    await db.insert(s.admin_two_factors).values({
      id: randomUUID(), userId: user.id, secret: seal("totp-secret", secret), backupCodes: "[]", verified: false,
    });
  }
  return { userId: user.id, email: user.email, name: user.name, enrol: true, setup: { secret, uri: otpauthUri(secret, user.email) } };
}

export type CodeResult =
  | { ok: true; sessionToken: string; maxAgeSeconds: number; backupCodes: string[] | null }
  | { ok: false; status: 401 | 429; message: string; restart: boolean };

export async function signInWithCode(db: Db, input: { pendingToken: string | null; code: string }, req: RequestInfo): Promise<CodeResult> {
  const pending = await findToken(db, "mfa", input.pendingToken);
  if (!pending) return { ok: false, status: 401, message: MSG.expired, restart: true };
  const [user] = await db.select().from(s.admin_users).where(eq(s.admin_users.id, pending.data.userId));
  if (!user || user.status !== "active") {
    await deleteToken(db, pending.id);
    return { ok: false, status: 401, message: MSG.expired, restart: true };
  }
  if (await isLocked(db, user.email, req.ip)) {
    await audit(db, { actor: null, req, action: "auth.login_throttled", targetType: "admin_user", targetId: user.id, details: { email: user.email } });
    await deleteToken(db, pending.id);
    return { ok: false, status: 429, message: MSG.throttled, restart: true };
  }
  const [tf] = await db.select().from(s.admin_two_factors).where(eq(s.admin_two_factors.userId, user.id));
  const secret = tf ? open("totp-secret", tf.secret) : null;
  const enrol = !!pending.data.enrol;

  let step: number | null = null;
  let usedBackup: string | null = null;
  if (tf && secret && (enrol ? tf.verified === false : tf.verified !== false)) {
    step = verifyTotp(secret, input.code, { lastUsedStep: tf.lastUsedStep });
    if (step === null && !enrol && looksLikeBackupCode(input.code)) {
      const hashes = JSON.parse(tf.backupCodes || "[]") as string[];
      const h = hashBackupCode(input.code);
      if (hashes.includes(h)) usedBackup = h;
    }
  }

  if (step === null && !usedBackup) {
    await failurePause(db, user.email);
    const nowLocked = await recordFailure(db, { email: user.email, userId: user.id, step: "code", req });
    const attempts = (pending.data.attempts ?? 0) + 1;
    const restart = nowLocked || attempts >= MAX_CODE_ATTEMPTS;
    if (restart) await deleteToken(db, pending.id);
    else await updateTokenData(db, pending.id, { ...pending.data, attempts });
    return { ok: false, status: nowLocked ? 429 : 401, message: nowLocked ? MSG.throttled : MSG.invalidCode, restart };
  }

  // Use up the code-step token first: of two simultaneous requests only one gets a session.
  if (!(await consumeToken(db, "mfa", input.pendingToken))) return { ok: false, status: 401, message: MSG.expired, restart: true };

  let backupCodes: string[] | null = null;
  if (enrol) {
    const generated = generateBackupCodes();
    backupCodes = generated.codes;
    await db.update(s.admin_two_factors).set({ verified: true, lastUsedStep: step, backupCodes: JSON.stringify(generated.hashes) })
      .where(eq(s.admin_two_factors.id, tf!.id));
    await db.update(s.admin_users).set({ twoFactorEnabled: true }).where(eq(s.admin_users.id, user.id));
    await audit(db, { actor: { id: user.id, email: user.email }, req, action: "auth.mfa_enrolled", targetType: "admin_user", targetId: user.id });
  } else if (usedBackup) {
    const remaining = (JSON.parse(tf!.backupCodes || "[]") as string[]).filter((h) => h !== usedBackup);
    await db.update(s.admin_two_factors).set({ backupCodes: JSON.stringify(remaining) }).where(eq(s.admin_two_factors.id, tf!.id));
  } else {
    await db.update(s.admin_two_factors).set({ lastUsedStep: step }).where(eq(s.admin_two_factors.id, tf!.id));
  }

  const session = await createSession(db, user.id, req);
  await db.update(s.admin_users).set({ lastLoginAt: new Date() }).where(eq(s.admin_users.id, user.id));
  await audit(db, {
    actor: { id: user.id, email: user.email }, req, action: "auth.login", targetType: "admin_user", targetId: user.id,
    details: { method: usedBackup ? "backup_code" : "totp" },
  });
  return { ok: true, sessionToken: session.token, maxAgeSeconds: session.maxAgeSeconds, backupCodes };
}

/* ------------------------------------------------------------ sign-out */

export async function signOut(db: Db, session: Session, req: RequestInfo): Promise<void> {
  await db.delete(s.admin_sessions).where(eq(s.admin_sessions.id, session.id));
  await audit(db, { actor: { id: session.user.id, email: session.user.email }, req, action: "auth.logout", targetType: "admin_user", targetId: session.user.id });
}

/* ------------------------------------------------- forgotten password */

/** Requests per address (and per IP) per 15 minutes; extra requests are silently ignored. */
const RESET_LIMIT_PER_EMAIL = 3;
const RESET_LIMIT_PER_IP = 20;

/**
 * FR-104: always answers the same way, whether or not the address belongs to
 * an admin. For an active admin it queues an email with a single-use link
 * valid for 30 minutes.
 */
export async function requestPasswordReset(db: Db, emailInput: string, req: RequestInfo): Promise<void> {
  const email = normaliseEmail(emailInput).slice(0, 254);
  const windowStart = new Date(Date.now() - 15 * 60_000);
  const [byEmail] = await db.select({ n: count() }).from(s.auditLog).where(and(
    eq(s.auditLog.action, "auth.reset_requested"), gt(s.auditLog.at, windowStart), sql`${s.auditLog.details}->>'email' = ${email}`));
  const [byIp] = await db.select({ n: count() }).from(s.auditLog).where(and(
    eq(s.auditLog.action, "auth.reset_requested"), gt(s.auditLog.at, windowStart), eq(s.auditLog.ip, req.ip)));
  const limited = Number(byEmail?.n ?? 0) >= RESET_LIMIT_PER_EMAIL || Number(byIp?.n ?? 0) >= RESET_LIMIT_PER_IP;
  const found = isEmail(email) ? await userByEmail(db, email) : null;
  await audit(db, { actor: null, req, action: "auth.reset_requested", targetType: found ? "admin_user" : undefined, targetId: found?.user.id, details: { email, limited } });
  if (limited || !found || found.user.status !== "active") return;
  const { token, expiresAt } = await issueToken(db, "reset", { userId: found.user.id });
  const link = `${siteUrl()}${adminBase()}/reset/${token}`;
  await queueEmail(db, {
    kind: "password_reset", to: email, subject: "Reset your Memorica admin password", expiresAt,
    body: `Someone (hopefully you) asked to reset the password for ${email}.\n\nSet a new password here within 30 minutes:\n${link}\n\nThe link works once. If you didn't ask for this, ignore this email; your password stays the same.`,
  });
}

export type SetPasswordResult = { ok: true } | { ok: false; status: 400 | 422; message: string; problems?: string[] };

/** FR-104: sets a new password from a reset link and ends every session of that account. */
export async function resetPassword(db: Db, token: string, password: string, req: RequestInfo): Promise<SetPasswordResult> {
  const found = await findToken(db, "reset", token);
  if (!found) return { ok: false, status: 400, message: "This reset link is invalid or has expired. Ask for a new one." };
  const [user] = await db.select().from(s.admin_users).where(eq(s.admin_users.id, found.data.userId));
  if (!user || user.status !== "active") return { ok: false, status: 400, message: "This reset link is invalid or has expired. Ask for a new one." };
  const problems = passwordProblems(password, user);
  if (problems.length) return { ok: false, status: 422, message: "Choose a stronger password.", problems };
  if (!(await consumeToken(db, "reset", token))) return { ok: false, status: 400, message: "This reset link is invalid or has expired. Ask for a new one." };
  await setPassword(db, user.id, password);
  await revokeTokens(db, "reset", user.id);
  const ended = await revokeUserSessions(db, user.id);
  await audit(db, { actor: { id: user.id, email: user.email }, req, action: "auth.password_reset", targetType: "admin_user", targetId: user.id, details: { sessionsEnded: ended } });
  return { ok: true };
}

/** FR-103: a signed-in admin changes their own password; all their other sessions end. */
export async function changePassword(db: Db, session: Session, current: string, next: string, req: RequestInfo): Promise<SetPasswordResult> {
  const found = await userByEmail(db, session.user.email);
  if (!found?.password || !(await verifyPassword(current, found.password))) {
    return { ok: false, status: 422, message: "Your current password is not correct.", problems: ["Your current password is not correct."] };
  }
  const problems = passwordProblems(next, session.user);
  if (problems.length) return { ok: false, status: 422, message: "Choose a stronger password.", problems };
  await setPassword(db, session.user.id, next);
  const ended = await revokeUserSessions(db, session.user.id, session.id);
  await audit(db, { actor: { id: session.user.id, email: session.user.email }, req, action: "auth.password_changed", targetType: "admin_user", targetId: session.user.id, details: { otherSessionsEnded: ended } });
  return { ok: true };
}

/* ------------------------------------------------------------ invites */

/** FR-105: an invited admin sets their password; they set up the authenticator at first sign-in. */
export async function acceptInvite(db: Db, token: string, password: string, req: RequestInfo): Promise<SetPasswordResult> {
  const found = await findToken(db, "invite", token);
  const [user] = found ? await db.select().from(s.admin_users).where(eq(s.admin_users.id, found.data.userId)) : [];
  if (!found || !user || user.status !== "invited") return { ok: false, status: 400, message: "This invitation is invalid or has expired. Ask an Owner for a new one." };
  const problems = passwordProblems(password, user);
  if (problems.length) return { ok: false, status: 422, message: "Choose a stronger password.", problems };
  if (!(await consumeToken(db, "invite", token))) return { ok: false, status: 400, message: "This invitation is invalid or has expired. Ask an Owner for a new one." };
  await setPassword(db, user.id, password);
  await db.update(s.admin_users).set({ status: "active", emailVerified: true, updatedAt: new Date() }).where(eq(s.admin_users.id, user.id));
  await audit(db, { actor: { id: user.id, email: user.email }, req, action: "user.invite_accepted", targetType: "admin_user", targetId: user.id });
  return { ok: true };
}

export async function inviteDetails(db: Db, token: string) {
  const found = await findToken(db, "invite", token);
  const [user] = found ? await db.select().from(s.admin_users).where(eq(s.admin_users.id, found.data.userId)) : [];
  return found && user && user.status === "invited" ? { email: user.email, name: user.name, role: user.role } : null;
}

export async function resetDetails(db: Db, token: string) {
  const found = await findToken(db, "reset", token);
  const [user] = found ? await db.select().from(s.admin_users).where(eq(s.admin_users.id, found.data.userId)) : [];
  return found && user && user.status === "active" ? { email: user.email } : null;
}
