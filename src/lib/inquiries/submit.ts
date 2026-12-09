import "server-only";

import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { eventCategories, inquiries } from "@/db/schema";
import type { inquirySchema } from "@/lib/inquiry-schema";
import type { z } from "zod";

/**
 * Spam protection for the contact form (D-30). No third-party widget: the checks below
 * stop form-filling bots, and anything suspicious is kept (as spam, without an email)
 * rather than dropped, so a real visitor caught by mistake can still be found in the studio.
 */

/** Humans need longer than this to fill in the form; bots post instantly. */
export const MIN_FILL_MS = 3000;

export const LIMITS = {
  perIp10Min: 5,
  perIpDay: 20,
  perEmailDay: 5,
} as const;

/** Spam older than this is deleted (it holds personal data nobody needs). */
const SPAM_RETENTION_DAYS = 30;

export type Signals = { honeypot: string; elapsedMs: number };

/** Returns why a submission looks automated, or null. */
export function spamReason(data: { message: string }, { honeypot, elapsedMs }: Signals): string | null {
  if (honeypot.trim()) return "Hidden field filled in";
  if (!Number.isFinite(elapsedMs) || elapsedMs < MIN_FILL_MS) return "Sent too quickly";
  const links = data.message.match(/https?:\/\/|www\./gi)?.length ?? 0;
  if (links > 3) return "Too many links";
  return null;
}

const since = (ms: number) => new Date(Date.now() - ms);

/** Too many inquiries from one address or for one email recently? */
export async function rateLimited(ipHash: string, email: string) {
  const [counts] = await db
    .select({
      ip10: sql<number>`count(*) filter (where ${inquiries.ipHash} = ${ipHash} and ${inquiries.createdAt} > ${since(10 * 60_000)})::int`,
      ipDay: sql<number>`count(*) filter (where ${inquiries.ipHash} = ${ipHash})::int`,
      emailDay: sql<number>`count(*) filter (where ${inquiries.email} = ${email})::int`,
    })
    .from(inquiries)
    .where(and(gt(inquiries.createdAt, since(24 * 3600_000)), sql`(${inquiries.ipHash} = ${ipHash} or ${inquiries.email} = ${email})`));
  return !!counts && (counts.ip10 >= LIMITS.perIp10Min || counts.ipDay >= LIMITS.perIpDay || counts.emailDay >= LIMITS.perEmailDay);
}

type Valid = z.output<typeof inquirySchema>;

/**
 * Saves a validated inquiry. A repeat of the same message from the same email within
 * 10 minutes (double click, resubmitted page) returns the existing row instead.
 */
export async function saveInquiry(
  data: Valid,
  meta: { ipHash: string; userAgent: string | null; sourcePath: string | null; spamReason: string | null },
): Promise<{ id: string; duplicate: boolean }> {
  const [dupe] = await db
    .select({ id: inquiries.id })
    .from(inquiries)
    .where(and(eq(inquiries.email, data.email), eq(inquiries.message, data.message), gt(inquiries.createdAt, since(10 * 60_000))))
    .limit(1);
  if (dupe) return { id: dupe.id, duplicate: true };

  const category =
    data.eventType === "other"
      ? null
      : ((await db.select({ id: eventCategories.id }).from(eventCategories).where(eq(eventCategories.slug, data.eventType)))[0] ?? null);

  const [row] = await db
    .insert(inquiries)
    .values({
      fullName: data.fullName,
      email: data.email,
      phone: data.phone ?? null,
      categoryId: category?.id ?? null,
      // An unknown event type (tampered form) is kept as free text rather than lost.
      eventTypeOther: data.eventType === "other" ? (data.eventTypeOther ?? null) : category ? null : data.eventType.slice(0, 150),
      targetDate: data.targetDate,
      guestCount: data.guestCount ?? null,
      meetingPreference: data.meetingPreference ?? null,
      companyWebsite: data.companyWebsite ?? null,
      message: data.message,
      status: meta.spamReason ? "spam" : "new",
      spamReason: meta.spamReason,
      sourcePath: meta.sourcePath,
      consentAt: new Date(),
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    })
    .returning({ id: inquiries.id });
  return { id: row!.id, duplicate: false };
}

export async function purgeOldSpam() {
  await db.delete(inquiries).where(and(eq(inquiries.status, "spam"), lt(inquiries.createdAt, since(SPAM_RETENTION_DAYS * 24 * 3600_000))));
}
