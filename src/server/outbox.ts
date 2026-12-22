/**
 * Every email the site sends goes through this outbox (Sprint 5, delivery in
 * Sprint 6): admin emails (invitations, password resets, security alerts) and
 * the contact form's two emails (team notification, visitor confirmation).
 *
 * - `queueEmail` stores the email; its text is encrypted at rest (it can hold
 *   one-time links or a visitor's details) and dropped from view once a link
 *   in it has expired.
 * - `deliverOutbox` sends what is due through Resend (src/server/email.ts).
 *   Each email is claimed with FOR UPDATE SKIP LOCKED, so two runs never send
 *   the same one, and its id is the Idempotency-Key, so a retry after a lost
 *   answer can't send it twice. Failures Resend calls temporary (429, 5xx,
 *   network) are retried after 1, 5, 15, 60 and 180 minutes; refusals (bad
 *   address, unverified domain) are not, and an Owner can send them again.
 * - `deliverSoon` (deliver-soon.ts, App Router only) runs a delivery right
 *   after the current response, so nobody waits for Resend. Without
 *   RESEND_API_KEY nothing is sent: emails wait here and Owners read them in
 *   the admin (Outbox), as before.
 */
import { and, desc, eq, isNull, ne, sql } from "drizzle-orm";
import * as s from "@/db/schema";
import { open, seal } from "./crypto";
import type { Database, Db } from "./db";
import { emailSettings, MailError, sendMail, type EmailSettings } from "./email";

export type EmailKind = "password_reset" | "invite" | "security_alert" | "contact_notification" | "contact_confirmation";

/** Tries per email, and the wait before each retry (minutes). */
export const MAX_ATTEMPTS = 6;
const RETRY_MINUTES = [1, 5, 15, 60, 180];

type Body = { text: string; html?: string };

const pack = (b: string | Body) => JSON.stringify({ v: 1, ...(typeof b === "string" ? { text: b } : b) });
function unpack(sealed: string | null): Body | null {
  if (!sealed) return null;
  const raw = open("outbox", sealed);
  if (raw === null) return null;
  try {
    const b = JSON.parse(raw) as { v?: number; text?: unknown; html?: unknown };
    if (b.v === 1 && typeof b.text === "string") return { text: b.text, html: typeof b.html === "string" ? b.html : undefined };
  } catch {
    // Stored before Sprint 6: plain text.
  }
  return { text: raw };
}

export async function queueEmail(db: Db, m: {
  kind: EmailKind; to: string; subject: string; body: string | Body; expiresAt?: Date; replyTo?: string; submissionId?: string;
}): Promise<string> {
  const [row] = await db.insert(s.emailOutbox).values({
    kind: m.kind, toEmail: m.to, subject: m.subject, bodyEnc: seal("outbox", pack(m.body)), expiresAt: m.expiresAt ?? null,
    replyTo: m.replyTo ?? null, submissionId: m.submissionId ?? null,
  }).returning({ id: s.emailOutbox.id });
  return row.id;
}

/** Sends a security alert to every active Owner (BR-119, SEC-113). */
export async function alertOwners(db: Db, subject: string, body: string): Promise<number> {
  const owners = await db.select({ email: s.admin_users.email }).from(s.admin_users)
    .where(and(eq(s.admin_users.role, "owner"), eq(s.admin_users.status, "active")));
  for (const o of owners) await queueEmail(db, { kind: "security_alert", to: o.email, subject, body });
  return owners.length;
}

export type DeliveryState = "sent" | "waiting" | "retrying" | "failed" | "expired" | "not_configured";

export type OutboxItem = {
  id: string; kind: string; to: string; subject: string; body: string | null; expired: boolean;
  createdAt: Date; sentAt: Date | null; state: DeliveryState; attempts: number; error: string | null;
  nextAttemptAt: Date | null; submissionId: string | null;
  /** A newer copy of this email exists (it was sent again). */
  superseded: boolean;
};

export function stateOf(r: typeof s.emailOutbox.$inferSelect, configured: boolean, now = Date.now()): DeliveryState {
  if (r.sentAt) return "sent";
  if (r.expiresAt && r.expiresAt.getTime() <= now) return "expired";
  if (r.attempts >= MAX_ATTEMPTS) return "failed";
  if (!configured) return "not_configured";
  return r.attempts > 0 ? "retrying" : "waiting";
}

function item(r: typeof s.emailOutbox.$inferSelect, configured: boolean, now: number): OutboxItem {
  const expired = !!r.expiresAt && r.expiresAt.getTime() <= now;
  return {
    id: r.id, kind: r.kind, to: r.toEmail, subject: r.subject,
    body: expired ? null : unpack(r.bodyEnc)?.text ?? null,
    expired, createdAt: r.createdAt, sentAt: r.sentAt, state: stateOf(r, configured, now), attempts: r.attempts,
    error: r.error, nextAttemptAt: r.nextAttemptAt, submissionId: r.submissionId, superseded: false,
  };
}

/** Marks emails that have a newer copy (same kind, recipient, subject and request); `items` newest first. */
function markSuperseded(items: OutboxItem[]): OutboxItem[] {
  const seen = new Set<string>();
  for (const it of items) {
    const key = JSON.stringify([it.kind, it.to, it.subject, it.submissionId]);
    it.superseded = seen.has(key);
    seen.add(key);
  }
  return items;
}

/** Whether sending is set up (RESEND_API_KEY, and valid sender settings). */
export function emailConfigured(): boolean {
  try {
    return emailSettings() !== null;
  } catch {
    return false;
  }
}
const configured = emailConfigured;

export async function listOutbox(db: Db, limit = 100): Promise<OutboxItem[]> {
  const rows = await db.select().from(s.emailOutbox).orderBy(desc(s.emailOutbox.createdAt)).limit(limit);
  const on = configured();
  const now = Date.now();
  return markSuperseded(rows.map((r) => item(r, on, now)));
}

/** The emails of one contact request, oldest first (the team's notification before the confirmation). */
export async function emailsOf(db: Db, submissionId: string): Promise<OutboxItem[]> {
  const rows = await db.select().from(s.emailOutbox).where(eq(s.emailOutbox.submissionId, submissionId))
    .orderBy(desc(s.emailOutbox.createdAt), s.emailOutbox.kind);
  const on = configured();
  const now = Date.now();
  return markSuperseded(rows.map((r) => item(r, on, now))).reverse();
}

export type DeliveryReport = { configured: boolean; sent: number; failed: number; retrying: number; expired: number };

type Claimed = {
  id: string; kind: string; to_email: string; subject: string; body_enc: string | null; reply_to: string | null; submission_id: string | null;
};

/**
 * Sends the emails that are due (at most `limit`). Safe to run from several
 * places at once. Returns what happened, for the admin and the tests.
 */
export async function deliverOutbox(db: Database, opts: { limit?: number; now?: Date; settings?: EmailSettings | null } = {}): Promise<DeliveryReport> {
  const now = opts.now ?? new Date();
  const cfg = opts.settings !== undefined ? opts.settings : emailSettings();
  const report: DeliveryReport = { configured: !!cfg, sent: 0, failed: 0, retrying: 0, expired: 0 };
  if (!cfg) return report;

  // A reset link that expired while waiting is never sent.
  const expired = await db.update(s.emailOutbox)
    .set({ attempts: MAX_ATTEMPTS, error: "Expired before it could be sent." })
    .where(sql`${s.emailOutbox.sentAt} is null and ${s.emailOutbox.attempts} < ${MAX_ATTEMPTS} and ${s.emailOutbox.expiresAt} <= ${now}`)
    .returning({ id: s.emailOutbox.id });
  report.expired = expired.length;

  const wait = sql.raw(`(case o.attempts ${RETRY_MINUTES.map((m, i) => `when ${i} then interval '${m} minutes'`).join(" ")} else interval '${RETRY_MINUTES.at(-1)} minutes' end)`);
  const claimed = await db.execute<Claimed>(sql`
    with due as (
      select id from email_outbox
      where sent_at is null and attempts < ${MAX_ATTEMPTS} and (next_attempt_at is null or next_attempt_at <= ${now})
      order by created_at
      limit ${opts.limit ?? 20}
      for update skip locked
    )
    update email_outbox o
    set attempts = o.attempts + 1, last_attempt_at = ${now}, next_attempt_at = ${now}::timestamptz + ${wait}
    from due where o.id = due.id
    returning o.id, o.kind, o.to_email, o.subject, o.body_enc, o.reply_to, o.submission_id`);

  for (const r of claimed.rows) {
    const body = unpack(r.body_enc);
    if (!body) {
      await db.update(s.emailOutbox).set({ attempts: MAX_ATTEMPTS, error: "The stored text can't be read (AUTH_SECRET changed?)." }).where(eq(s.emailOutbox.id, r.id));
      report.failed++;
      continue;
    }
    try {
      const sent = await sendMail(cfg, { to: r.to_email, subject: r.subject, text: body.text, html: body.html, replyTo: r.reply_to, tag: r.kind }, `memorica-outbox/${r.id}`);
      const at = new Date();
      await db.update(s.emailOutbox).set({ sentAt: at, providerId: sent.id, error: null, nextAttemptAt: null }).where(eq(s.emailOutbox.id, r.id));
      if (r.kind === "contact_notification" && r.submission_id) {
        await db.update(s.contactSubmissions).set({ notifiedAt: at }).where(eq(s.contactSubmissions.id, r.submission_id));
      }
      report.sent++;
    } catch (e) {
      const err = e instanceof MailError ? e : new MailError(e instanceof Error ? e.message : "Sending failed", null, true);
      await db.update(s.emailOutbox).set({ error: err.message.slice(0, 300), ...(err.retryable ? {} : { attempts: MAX_ATTEMPTS }) }).where(eq(s.emailOutbox.id, r.id));
      if (err.retryable) report.retrying++;
      else report.failed++;
    }
  }
  return report;
}

/**
 * "Send again" for an email Resend refused: a new email with the same text
 * (and so a new Idempotency-Key). Once per refused email: the row is locked
 * while looking for a newer copy, so a double click queues one, not two.
 */
export async function requeue(db: Db, id: string): Promise<string | null> {
  return db.transaction(async (tx) => {
    const [r] = await tx.select().from(s.emailOutbox).where(eq(s.emailOutbox.id, id)).for("update");
    if (!r || r.sentAt || r.attempts < MAX_ATTEMPTS || (r.expiresAt && r.expiresAt.getTime() <= Date.now())) return null;
    // Compared in the database: its timestamps are finer than a JavaScript Date.
    const [newer] = await tx.select({ id: s.emailOutbox.id }).from(s.emailOutbox).where(and(
      ne(s.emailOutbox.id, r.id), eq(s.emailOutbox.kind, r.kind), eq(s.emailOutbox.toEmail, r.toEmail), eq(s.emailOutbox.subject, r.subject),
      r.submissionId ? eq(s.emailOutbox.submissionId, r.submissionId) : isNull(s.emailOutbox.submissionId),
      sql`${s.emailOutbox.createdAt} > (select created_at from email_outbox where id = ${r.id})`)).limit(1);
    if (newer) return null;
    const body = unpack(r.bodyEnc);
    if (!body) return null;
    return queueEmail(tx, {
      kind: r.kind as EmailKind, to: r.toEmail, subject: r.subject, body, replyTo: r.replyTo ?? undefined,
      submissionId: r.submissionId ?? undefined, expiresAt: r.expiresAt ?? undefined,
    });
  });
}

/** "Try now" for an email waiting for its next retry. */
export async function retryNow(db: Db, id: string): Promise<boolean> {
  const r = await db.update(s.emailOutbox).set({ nextAttemptAt: null })
    .where(sql`${s.emailOutbox.id} = ${id} and ${s.emailOutbox.sentAt} is null and ${s.emailOutbox.attempts} < ${MAX_ATTEMPTS}`)
    .returning({ id: s.emailOutbox.id });
  return r.length > 0;
}
