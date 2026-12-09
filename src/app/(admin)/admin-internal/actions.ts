"use server";

import { randomBytes } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { requireAdminAction } from "@/lib/admin/auth";
import { adminBase } from "@/lib/admin/config";
import { purgeOldSignInAttempts, recordSignInAttempt, signInWaitMs } from "@/lib/admin/rate-limit";
import { createSession, destroyCurrentSession, purgeExpiredSessions, revokeOtherSessions } from "@/lib/admin/session";
import { hashPassword, verifyPassword } from "@/lib/password";
import { requestMeta } from "@/lib/request";

export type FormState = { error?: string; success?: string; email?: string };

const GENERIC_ERROR = "Email or password is incorrect.";

/** Compared against when the email is unknown, so both cases take the same bcrypt time. */
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword(randomBytes(16).toString("hex")));

const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  // bcrypt only reads 72 bytes; the cap also stops oversized bodies from costing CPU.
  password: z.string().min(1).max(200),
});

const minutes = (ms: number) => Math.max(1, Math.ceil(ms / 60000));

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const typedEmail = String(formData.get("email") ?? "").slice(0, 255);
  const parsed = signInSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: GENERIC_ERROR, email: typedEmail };
  const { email, password } = parsed.data;

  const meta = await requestMeta();
  const wait = await signInWaitMs(meta.ipHash, email);
  if (wait > 0) {
    const m = minutes(wait);
    return { error: `Too many sign-in attempts. Try again in ${m} minute${m === 1 ? "" : "s"}.`, email: typedEmail };
  }

  const [admin] = await db
    .select({ id: admins.id, passwordHash: admins.passwordHash })
    .from(admins)
    .where(eq(sql`lower(${admins.email})`, email));
  const valid = await verifyPassword(password, admin?.passwordHash ?? (await getDummyHash()));
  const success = Boolean(admin && valid);
  await recordSignInAttempt(meta.ipHash, email, success);
  if (!success || !admin) return { error: GENERIC_ERROR, email: typedEmail };

  await createSession(admin.id, meta);
  await db.update(admins).set({ lastLoginAt: new Date() }).where(eq(admins.id, admin.id));
  await Promise.all([purgeExpiredSessions(), purgeOldSignInAttempts()]);
  redirect(adminBase());
}

export async function signOut() {
  await destroyCurrentSession();
  redirect(`${adminBase()}/login`);
}

const passwordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password.").max(200),
    next: z.string().min(12, "Use at least 12 characters.").max(200, "Use at most 200 characters."),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { message: "The new passwords do not match.", path: ["confirm"] })
  .refine((v) => v.next !== v.current, { message: "Choose a password you are not already using.", path: ["next"] });

export async function changePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const { sessionId, admin } = await requireAdminAction();
  const parsed = passwordSchema.safeParse(Object.fromEntries(["current", "next", "confirm"].map((k) => [k, formData.get(k) ?? ""])));
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };

  const [row] = await db.select({ passwordHash: admins.passwordHash }).from(admins).where(eq(admins.id, admin.id));
  if (!row || !(await verifyPassword(parsed.data.current, row.passwordHash))) {
    return { error: "Your current password is incorrect." };
  }
  await db.update(admins).set({ passwordHash: await hashPassword(parsed.data.next) }).where(eq(admins.id, admin.id));
  await revokeOtherSessions(admin.id, sessionId);
  return { success: "Password changed. Any other devices have been signed out." };
}

export async function signOutOtherDevices(): Promise<FormState> {
  const { sessionId, admin } = await requireAdminAction();
  await revokeOtherSessions(admin.id, sessionId);
  return { success: "Other devices have been signed out." };
}
