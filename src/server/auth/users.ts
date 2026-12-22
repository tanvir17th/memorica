/**
 * Admin accounts (FR-105): Owners invite admins, change roles, disable and
 * re-enable accounts, and reset someone's authenticator. The last active
 * Owner can never be disabled or demoted. Role changes and disabling end the
 * person's sessions at once (BR-118); new admins and role changes alert every
 * Owner (SEC-113).
 */
import { and, asc, count, eq, ne } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import * as s from "@/db/schema";
import { audit, type RequestInfo } from "../audit";
import type { Db } from "../db";
import { adminBase, siteUrl } from "../env";
import { alertOwners, queueEmail } from "../outbox";
import { isEmail, normaliseEmail, setPassword } from "./flow";
import { passwordProblems } from "./password";
import { revokeUserSessions, type Role, type Session } from "./session";
import { issueToken, revokeTokens } from "./tokens";

export class UserError extends Error {
  constructor(readonly status: 400 | 404 | 409 | 422, message: string, readonly fields?: Record<string, string>) {
    super(message);
  }
}

export type AdminUserRow = {
  id: string; name: string; email: string; role: Role; status: "active" | "disabled" | "invited";
  twoFactorEnabled: boolean; lastLoginAt: Date | null; createdAt: Date;
};

export async function listUsers(db: Db): Promise<AdminUserRow[]> {
  const rows = await db.select().from(s.admin_users).orderBy(asc(s.admin_users.createdAt));
  return rows.map((u) => ({
    id: u.id, name: u.name, email: u.email, role: u.role as Role, status: u.status as AdminUserRow["status"],
    twoFactorEnabled: !!u.twoFactorEnabled, lastLoginAt: u.lastLoginAt, createdAt: u.createdAt,
  }));
}

const actorOf = (session: Session) => ({ id: session.user.id, email: session.user.email });

function checkName(name: string): string {
  const clean = name.trim().replace(/\s+/g, " ");
  if (clean.length < 1 || clean.length > 80) throw new UserError(422, "Check the name.", { name: "Enter a name of 1-80 characters." });
  return clean;
}

export async function inviteUser(db: Db, session: Session, input: { name: string; email: string; role: Role }, req: RequestInfo) {
  const name = checkName(input.name);
  const email = normaliseEmail(input.email);
  if (!isEmail(email)) throw new UserError(422, "Check the email address.", { email: "Enter a valid email address." });
  if (input.role !== "owner" && input.role !== "editor") throw new UserError(422, "Choose a role.", { role: "Choose Owner or Editor." });
  const [existing] = await db.select({ id: s.admin_users.id }).from(s.admin_users).where(eq(s.admin_users.email, email));
  if (existing) throw new UserError(409, "There is already an admin with this email address.", { email: "Already an admin." });
  const id = randomUUID();
  const now = new Date();
  await db.insert(s.admin_users).values({ id, name, email, role: input.role, status: "invited", emailVerified: false, twoFactorEnabled: false, createdAt: now, updatedAt: now });
  const { token, expiresAt } = await issueToken(db, "invite", { userId: id });
  await queueEmail(db, {
    kind: "invite", to: email, subject: "You're invited to the Memorica admin", expiresAt,
    body: `${session.user.name} invited you to manage the Memorica website as ${input.role === "owner" ? "an Owner" : "an Editor"}.\n\n` +
      `Choose your password here within 72 hours:\n${siteUrl()}${adminBase()}/invite/${token}\n\n` +
      `At your first sign-in you'll set up an authenticator app (such as Google Authenticator or 1Password).`,
  });
  await audit(db, { actor: actorOf(session), req, action: "user.invite", targetType: "admin_user", targetId: id, details: { email, role: input.role } });
  await alertOwners(db, "Memorica admin: new admin invited", `${session.user.email} invited ${email} as ${input.role}.`);
  return { id };
}

/** Sends a fresh invitation link to someone who hasn't accepted yet. */
export async function resendInvite(db: Db, session: Session, userId: string, req: RequestInfo) {
  const [user] = await db.select().from(s.admin_users).where(eq(s.admin_users.id, userId));
  if (!user) throw new UserError(404, "No such admin.");
  if (user.status !== "invited") throw new UserError(409, "This admin has already accepted their invitation.");
  await revokeTokens(db, "invite", user.id);
  const { token, expiresAt } = await issueToken(db, "invite", { userId: user.id });
  await queueEmail(db, {
    kind: "invite", to: user.email, subject: "Your invitation to the Memorica admin", expiresAt,
    body: `Choose your password here within 72 hours:\n${siteUrl()}${adminBase()}/invite/${token}`,
  });
  await audit(db, { actor: actorOf(session), req, action: "user.invite_resent", targetType: "admin_user", targetId: user.id });
}

async function activeOwners(db: Db, exceptUserId?: string): Promise<number> {
  const [r] = await db.select({ n: count() }).from(s.admin_users).where(and(
    eq(s.admin_users.role, "owner"), eq(s.admin_users.status, "active"),
    ...(exceptUserId ? [ne(s.admin_users.id, exceptUserId)] : []),
  ));
  return Number(r?.n ?? 0);
}

export async function changeRole(db: Db, session: Session, userId: string, role: Role, req: RequestInfo) {
  if (role !== "owner" && role !== "editor") throw new UserError(422, "Choose Owner or Editor.", { role: "Choose Owner or Editor." });
  return db.transaction(async (tx) => {
    const [user] = await tx.select().from(s.admin_users).where(eq(s.admin_users.id, userId)).for("update");
    if (!user) throw new UserError(404, "No such admin.");
    if (user.role === role) return { changed: false };
    if (user.role === "owner" && user.status === "active" && (await activeOwners(tx, user.id)) === 0) {
      throw new UserError(409, "This is the last active Owner. Make someone else an Owner first.");
    }
    await tx.update(s.admin_users).set({ role, updatedAt: new Date() }).where(eq(s.admin_users.id, user.id));
    const ended = await revokeUserSessions(tx, user.id);
    await audit(tx, { actor: actorOf(session), req, action: "user.role_change", targetType: "admin_user", targetId: user.id, details: { email: user.email, from: user.role, to: role, sessionsEnded: ended } });
    await alertOwners(tx, "Memorica admin: role changed", `${session.user.email} changed ${user.email} from ${user.role} to ${role}.`);
    return { changed: true };
  });
}

export async function setDisabled(db: Db, session: Session, userId: string, disabled: boolean, req: RequestInfo) {
  return db.transaction(async (tx) => {
    const [user] = await tx.select().from(s.admin_users).where(eq(s.admin_users.id, userId)).for("update");
    if (!user) throw new UserError(404, "No such admin.");
    if (user.status === "invited") throw new UserError(409, "This admin hasn't accepted their invitation yet.");
    const status = disabled ? "disabled" : "active";
    if (user.status === status) return { changed: false };
    if (disabled && user.role === "owner" && (await activeOwners(tx, user.id)) === 0) {
      throw new UserError(409, "This is the last active Owner and can't be disabled.");
    }
    await tx.update(s.admin_users).set({ status, updatedAt: new Date() }).where(eq(s.admin_users.id, user.id));
    const ended = disabled ? await revokeUserSessions(tx, user.id) : 0;
    await audit(tx, { actor: actorOf(session), req, action: disabled ? "user.disable" : "user.enable", targetType: "admin_user", targetId: user.id, details: { email: user.email, sessionsEnded: ended } });
    return { changed: true };
  });
}

/** For someone who lost their phone and backup codes: they set up an authenticator again at next sign-in. */
export async function resetTwoFactor(db: Db, session: Session, userId: string, req: RequestInfo) {
  if (userId === session.user.id) throw new UserError(409, "Ask another Owner to reset your own authenticator.");
  return db.transaction(async (tx) => {
    const [user] = await tx.select().from(s.admin_users).where(eq(s.admin_users.id, userId)).for("update");
    if (!user) throw new UserError(404, "No such admin.");
    await tx.delete(s.admin_two_factors).where(eq(s.admin_two_factors.userId, user.id));
    await tx.update(s.admin_users).set({ twoFactorEnabled: false, updatedAt: new Date() }).where(eq(s.admin_users.id, user.id));
    const ended = await revokeUserSessions(tx, user.id);
    await audit(tx, { actor: actorOf(session), req, action: "user.mfa_reset", targetType: "admin_user", targetId: user.id, details: { email: user.email, sessionsEnded: ended } });
    await alertOwners(tx, "Memorica admin: authenticator reset", `${session.user.email} reset the authenticator of ${user.email}. They will set up a new one at their next sign-in.`);
  });
}

/**
 * The first Owner, created from the command line (npm run admin:create-owner);
 * refuses if any Owner already exists. They set up the authenticator at first sign-in.
 */
export async function createFirstOwner(db: Db, input: { name: string; email: string; password: string }) {
  const name = checkName(input.name);
  const email = normaliseEmail(input.email);
  if (!isEmail(email)) throw new UserError(422, "That is not a valid email address.");
  const problems = passwordProblems(input.password, { email, name });
  if (problems.length) throw new UserError(422, problems.join(" "));
  return db.transaction(async (tx) => {
    const [owners] = await tx.select({ n: count() }).from(s.admin_users).where(eq(s.admin_users.role, "owner"));
    if (Number(owners?.n ?? 0) > 0) throw new UserError(409, "An Owner already exists. Further admins are invited from the admin (Users).");
    const [existing] = await tx.select({ id: s.admin_users.id }).from(s.admin_users).where(eq(s.admin_users.email, email));
    if (existing) throw new UserError(409, "There is already an admin with this email address.");
    const id = randomUUID();
    const now = new Date();
    await tx.insert(s.admin_users).values({ id, name, email, role: "owner", status: "active", emailVerified: true, twoFactorEnabled: false, createdAt: now, updatedAt: now });
    await setPassword(tx, id, input.password);
    await audit(tx, { actor: null, req: { ip: "cli", userAgent: "npm run admin:create-owner" }, action: "user.create_owner", targetType: "admin_user", targetId: id, details: { email } });
    return { id, email };
  });
}
