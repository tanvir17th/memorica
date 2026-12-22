/**
 * Requests: the contact form's submissions in the admin (Sprint 6).
 * Owners and Editors read them and change their state (new, read, archived,
 * spam); only Owners delete one for good. Opening a new request marks it
 * read. Every change is an audit entry, which names the request but never
 * holds the visitor's personal details.
 */
import { and, count, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import * as s from "@/db/schema";
import { audit, type RequestInfo } from "../audit";
import type { Session } from "../auth/session";
import type { Database } from "../db";
import { HttpError } from "../http";
import { emailsOf, MAX_ATTEMPTS, requeue, retryNow, type OutboxItem } from "../outbox";

export const REQUEST_STATES = ["new", "read", "archived", "spam"] as const;
export type RequestState = (typeof REQUEST_STATES)[number];
/** List views: "inbox" is new and read requests. */
export const REQUEST_VIEWS = ["inbox", "new", "archived", "spam", "all"] as const;
export type RequestView = (typeof REQUEST_VIEWS)[number];

const VIEW_STATES: Record<RequestView, RequestState[]> = {
  inbox: ["new", "read"], new: ["new"], archived: ["archived"], spam: ["spam"], all: [...REQUEST_STATES],
};

export type RequestSummary = {
  id: string; receivedAt: string; name: string; email: string; eventType: string; preferredDate: string | null;
  status: RequestState; excerpt: string; notified: boolean;
};

export type RequestDetail = RequestSummary & {
  phone: string | null; subEvent: string | null; guests: number | null; bestTime: string | null; message: string;
  sourceUrl: string | null; emails: (Omit<OutboxItem, "body" | "createdAt" | "sentAt" | "nextAttemptAt"> & { createdAt: string; sentAt: string | null; nextAttemptAt: string | null })[];
};

const summary = (r: typeof s.contactSubmissions.$inferSelect): RequestSummary => ({
  id: r.id, receivedAt: r.createdAt.toISOString(), name: r.name, email: r.email, eventType: r.eventType, preferredDate: r.preferredDate,
  status: r.status, excerpt: r.message.length > 140 ? `${r.message.slice(0, 140)}…` : r.message, notified: !!r.notifiedAt,
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export async function listRequests(db: Database, o: { view?: string | null; q?: string | null; before?: string | null; limit?: number } = {}) {
  const view: RequestView = (REQUEST_VIEWS as readonly string[]).includes(o.view ?? "") ? (o.view as RequestView) : "inbox";
  const conds: SQL[] = [inArray(s.contactSubmissions.status, VIEW_STATES[view])];
  const q = o.q?.trim().slice(0, 100);
  if (q) {
    const p = like(q);
    conds.push(or(ilike(s.contactSubmissions.name, p), ilike(s.contactSubmissions.email, p), ilike(s.contactSubmissions.message, p),
      ilike(s.contactSubmissions.phone, p), ilike(s.contactSubmissions.eventType, p))!);
  }
  // "Older": everything after the request with this id, in list order (exact, whatever the clock's precision).
  if (o.before && UUID.test(o.before)) {
    conds.push(sql`(${s.contactSubmissions.createdAt}, ${s.contactSubmissions.id}) < (select created_at, id from contact_submissions where id = ${o.before})`);
  }
  const limit = Math.min(Math.max(o.limit ?? 50, 1), 100);
  const rows = await db.select().from(s.contactSubmissions).where(and(...conds))
    .orderBy(desc(s.contactSubmissions.createdAt), desc(s.contactSubmissions.id)).limit(limit + 1);
  const totals = await db.select({ status: s.contactSubmissions.status, n: count() }).from(s.contactSubmissions).groupBy(s.contactSubmissions.status);
  const counts = Object.fromEntries(REQUEST_STATES.map((st) => [st, Number(totals.find((t) => t.status === st)?.n ?? 0)])) as Record<RequestState, number>;
  return { view, items: rows.slice(0, limit).map(summary), more: rows.length > limit, counts };
}

/** How many requests nobody has opened yet (for the menu). */
export async function newRequestCount(db: Database): Promise<number> {
  const [r] = await db.select({ n: count() }).from(s.contactSubmissions).where(eq(s.contactSubmissions.status, "new"));
  return Number(r?.n ?? 0);
}

async function load(db: Database, id: string) {
  if (!UUID.test(id)) throw new HttpError(404, "This request doesn't exist (any more).");
  const [r] = await db.select().from(s.contactSubmissions).where(eq(s.contactSubmissions.id, id));
  if (!r) throw new HttpError(404, "This request doesn't exist (any more).");
  return r;
}

const actor = (session: Session) => ({ id: session.user.id, email: session.user.email });
const iso = (d: Date | null) => d?.toISOString() ?? null;

async function detail(db: Database, r: typeof s.contactSubmissions.$inferSelect): Promise<RequestDetail> {
  const emails = (await emailsOf(db, r.id)).map(({ body: _body, ...e }) => ({ ...e, createdAt: e.createdAt.toISOString(), sentAt: iso(e.sentAt), nextAttemptAt: iso(e.nextAttemptAt) }));
  return {
    ...summary(r), phone: r.phone, subEvent: r.subEvent, guests: r.guests, bestTime: r.bestTime, message: r.message, sourceUrl: r.sourceUrl, emails,
  };
}

/** One request; opening a new one marks it read. */
export async function openRequest(db: Database, session: Session, id: string, req: RequestInfo): Promise<RequestDetail> {
  let r = await load(db, id);
  if (r.status === "new") {
    const [updated] = await db.update(s.contactSubmissions).set({ status: "read" })
      .where(and(eq(s.contactSubmissions.id, id), eq(s.contactSubmissions.status, "new"))).returning();
    if (updated) {
      r = updated;
      await audit(db, { actor: actor(session), req, action: "contact.read", targetType: "contact_request", targetId: id });
    }
  }
  return detail(db, r);
}

export async function setRequestStatus(db: Database, session: Session, id: string, status: RequestState, req: RequestInfo): Promise<RequestDetail> {
  const r = await load(db, id);
  if (r.status === status) return detail(db, r);
  const [updated] = await db.update(s.contactSubmissions).set({ status }).where(eq(s.contactSubmissions.id, id)).returning();
  await audit(db, { actor: actor(session), req, action: "contact.status", targetType: "contact_request", targetId: id, details: { from: r.status, to: status } });
  return detail(db, updated);
}

/**
 * "Send again": emails Resend refused are queued anew (new Idempotency-Key);
 * emails waiting for a retry are tried now. Returns how many will go out.
 */
export async function sendRequestEmailsAgain(db: Database, session: Session, id: string, req: RequestInfo): Promise<{ queued: number; detail: RequestDetail }> {
  const r = await load(db, id);
  const latest = new Map<string, OutboxItem>();
  for (const e of await emailsOf(db, id)) latest.set(e.kind, e);
  let queued = 0;
  for (const e of latest.values()) {
    if (e.sentAt) continue;
    if (e.attempts >= MAX_ATTEMPTS) queued += (await requeue(db, e.id)) ? 1 : 0;
    else queued += (await retryNow(db, e.id)) ? 1 : 0;
  }
  if (queued) await audit(db, { actor: actor(session), req, action: "contact.resend", targetType: "contact_request", targetId: id, details: { emails: queued } });
  return { queued, detail: await detail(db, r) };
}

/** Deletes a request and its emails for good (Owner). `confirm` must be "DELETE". */
export async function deleteRequest(db: Database, session: Session, id: string, confirm: string, req: RequestInfo): Promise<void> {
  const r = await load(db, id);
  if (confirm !== "DELETE") throw new HttpError(422, 'Type DELETE to confirm.', { fields: { confirm: 'Type DELETE to confirm.' } });
  await db.transaction(async (tx) => {
    await tx.delete(s.contactSubmissions).where(eq(s.contactSubmissions.id, id));
    await audit(tx, { actor: actor(session), req, action: "contact.delete", targetType: "contact_request", targetId: id,
      details: { status: r.status, eventType: r.eventType, receivedAt: r.createdAt.toISOString() } });
  });
}

