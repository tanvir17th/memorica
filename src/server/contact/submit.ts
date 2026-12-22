/**
 * The contact form's backend (Sprint 6; As-Is FR-016–FR-018 behaviour kept,
 * BR-120 for Event Type, OQ-112 answered: requests are stored).
 *
 * A request is checked, stored in contact_submissions and two emails are
 * queued (team notification, visitor confirmation; see emails.ts). The
 * visitor gets "success" as soon as the request is stored; the emails go out
 * right after (src/server/outbox.ts).
 *
 * The rules accept what the page's own script lets through, so a visitor who
 * passes the form's checks is never refused by the server:
 * - name, email, Event Type and message are required (as in the form);
 *   Event Type must be one of the form's options (a category's type, or
 *   "Social Media Marketing" / "Other");
 * - optional fields that don't make sense (a date that isn't a date, guests
 *   that aren't a whole number from 1 to 100,000, an unknown call time) are
 *   left out instead of refusing the request.
 * Spam: the form's hidden field (`_honey`) filled in means a bot: it is told
 * "success", stored as spam and nothing is emailed. Limits per sender (the IP
 * is kept only as a keyed hash): 5 requests in 10 minutes and 20 a day per
 * IP, 3 an hour per email address; a visitor's address gets at most 3
 * confirmations a day, so the form can't be used to flood someone's inbox.
 */
import { and, count, eq, gt, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { BEST_TIMES, FIXED_EVENT_TYPES } from "@/admin/contact-form";
import { settings } from "@/db/content";
import * as s from "@/db/schema";
import { hmac } from "../crypto";
import type { Database } from "../db";
import { contactTo, isPlainAddress } from "../email";
import { queueEmail } from "../outbox";
import { confirmationEmail, notificationEmail } from "./emails";

export const CONTACT_LIMITS = {
  perIp10Min: 5,
  perIpDay: 20,
  perEmailHour: 3,
  confirmationsPerAddressDay: 3,
  maxBodyBytes: 32 * 1024,
} as const;

const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u2028\u2029]/g;
const oneLine = (v: string) => v.normalize("NFC").replace(/[\r\n\t]+/g, " ").replace(CONTROL, "").trim();
const multiLine = (v: string) => v.normalize("NFC").replace(/\r\n?/g, "\n").replace(CONTROL, "").trim();
/** The form's own email check (site.js), plus no characters that don't belong in an address. */
const FORM_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const str = z.string().max(20_000);
export const contactInput = z.strictObject({
  name: str, email: str, phone: str.optional(), eventType: str, date: str.optional(), guests: z.union([str, z.number()]).optional(),
  time: str.optional(), message: str, sub: str.optional(), sourceUrl: str.optional(), _honey: str.optional(),
});

export type ContactFields = {
  name: string; email: string; phone: string | null; eventType: string; subEvent: string | null; preferredDate: string | null;
  guests: number | null; bestTime: string | null; message: string; sourceUrl: string | null; honey: boolean;
};

function validDate(v: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  const y = d.getUTCFullYear();
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v && y >= 1900 && y <= 2200 ? v : null;
}

function validGuests(v: string | number | undefined): number | null {
  if (v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).trim());
  return Number.isInteger(n) && n >= 1 && n <= 100_000 ? n : null;
}

function validUrl(v: string | undefined): string | null {
  if (!v) return null;
  try {
    const u = new URL(v.trim());
    return (u.protocol === "https:" || u.protocol === "http:") && u.href.length <= 500 ? u.href : null;
  } catch {
    return null;
  }
}

/** Checks and tidies a submission. `eventTypes`: the options the form can show. */
export function checkContact(raw: unknown, eventTypes: ReadonlySet<string>): { ok: true; value: ContactFields } | { ok: false; fields: Record<string, string> } {
  const parsed = contactInput.safeParse(raw);
  if (!parsed.success) return { ok: false, fields: { _: "The request isn't in the expected form." } };
  const v = parsed.data;
  const fields: Record<string, string> = {};
  const name = oneLine(v.name);
  const email = oneLine(v.email);
  const eventType = oneLine(v.eventType);
  const message = multiLine(v.message);
  if (!name) fields.name = "This field is required.";
  else if (name.length > 120) fields.name = "At most 120 characters.";
  if (!email) fields.email = "This field is required.";
  else if (!FORM_EMAIL.test(email) || !isPlainAddress(email)) fields.email = "Please enter a valid email.";
  if (!eventType) fields.eventType = "This field is required.";
  else if (!eventTypes.has(eventType)) fields.eventType = "Choose one of the options.";
  if (!message) fields.message = "This field is required.";
  else if (message.length > 5000) fields.message = "At most 5,000 characters.";
  if (Object.keys(fields).length) return { ok: false, fields };
  const phone = oneLine(v.phone ?? "").slice(0, 40) || null;
  const time = oneLine(v.time ?? "");
  const sub = oneLine(v.sub ?? "").slice(0, 120) || null;
  return {
    ok: true,
    value: {
      name, email, phone, eventType, subEvent: sub, preferredDate: validDate(oneLine(v.date ?? "")),
      guests: validGuests(v.guests), bestTime: (BEST_TIMES as readonly string[]).includes(time) ? time : null,
      message, sourceUrl: validUrl(v.sourceUrl), honey: !!oneLine(v._honey ?? ""),
    },
  };
}

/** Every Event Type the form can offer: the types of the categories (published or not) and the two fixed ones. */
export async function eventTypeOptions(db: Database): Promise<Set<string>> {
  const rows = await db.select({ type: s.categories.type }).from(s.categories).where(isNull(s.categories.deletedAt));
  return new Set([...rows.map((r) => r.type), ...FIXED_EVENT_TYPES]);
}

export const ipHash = (ip: string) => hmac("ip", ip);

export type ContactOutcome =
  | { status: 201; id: string; spam: boolean; emails: string[] }
  | { status: 422; fields: Record<string, string> }
  | { status: 429 };

const ago = (now: Date, ms: number) => new Date(now.getTime() - ms);

async function overLimit(db: Database, hash: string, email: string, now: Date): Promise<boolean> {
  const n = async (where: ReturnType<typeof and>) => Number((await db.select({ n: count() }).from(s.contactSubmissions).where(where))[0]?.n ?? 0);
  if (await n(and(eq(s.contactSubmissions.ipHash, hash), gt(s.contactSubmissions.createdAt, ago(now, 10 * 60_000)))) >= CONTACT_LIMITS.perIp10Min) return true;
  if (await n(and(eq(s.contactSubmissions.ipHash, hash), gt(s.contactSubmissions.createdAt, ago(now, 24 * 60 * 60_000)))) >= CONTACT_LIMITS.perIpDay) return true;
  return await n(and(sql`lower(${s.contactSubmissions.email}) = ${email.toLowerCase()}`, gt(s.contactSubmissions.createdAt, ago(now, 60 * 60_000)))) >= CONTACT_LIMITS.perEmailHour;
}

export async function submitContact(db: Database, raw: unknown, who: { ip: string; userAgent: string }, now = new Date()): Promise<ContactOutcome> {
  const checked = checkContact(raw, await eventTypeOptions(db));
  if (!checked.ok) return { status: 422, fields: checked.fields };
  const f = checked.value;
  const hash = ipHash(who.ip);
  if (await overLimit(db, hash, f.email, now)) return { status: 429 };

  const row = {
    name: f.name, email: f.email, phone: f.phone, eventType: f.eventType, subEvent: f.subEvent, preferredDate: f.preferredDate,
    guests: f.guests, bestTime: f.bestTime, message: f.message, sourceUrl: f.sourceUrl, ipHash: hash,
    userAgent: who.userAgent.slice(0, 400) || null, createdAt: now,
  };
  if (f.honey) {
    const [spam] = await db.insert(s.contactSubmissions).values({ ...row, status: "spam" }).returning({ id: s.contactSubmissions.id });
    return { status: 201, id: spam.id, spam: true, emails: [] };
  }

  const [contactRow] = await db.select({ value: s.siteSettings.value }).from(s.siteSettings).where(eq(s.siteSettings.key, "contact"));
  const contact = settings.contact.safeParse(contactRow?.value);
  const team = contactTo();
  return db.transaction(async (tx) => {
    const [saved] = await tx.insert(s.contactSubmissions).values(row).returning({ id: s.contactSubmissions.id });
    const request = { ...f, receivedAt: now };
    const emails: string[] = [];
    const note = notificationEmail(request);
    emails.push(await queueEmail(tx, { kind: "contact_notification", to: team, subject: note.subject, body: note, replyTo: f.email, submissionId: saved.id }));
    const [sentToday] = await tx.select({ n: count() }).from(s.emailOutbox).where(and(
      eq(s.emailOutbox.kind, "contact_confirmation"),
      sql`lower(${s.emailOutbox.toEmail}) = ${f.email.toLowerCase()}`,
      gt(s.emailOutbox.createdAt, ago(now, 24 * 60 * 60_000)),
    ));
    if (Number(sentToday?.n ?? 0) < CONTACT_LIMITS.confirmationsPerAddressDay) {
      const thanks = confirmationEmail(f, contact.success ? contact.data : { email: team, phones: [] });
      emails.push(await queueEmail(tx, { kind: "contact_confirmation", to: f.email, subject: thanks.subject, body: thanks, replyTo: team, submissionId: saved.id }));
    }
    return { status: 201 as const, id: saved.id, spam: false, emails };
  });
}
