/**
 * Background jobs (Sprint 7), run by Vercel Schedules (see vercel.json):
 * - "email", every 15 minutes: sends waiting emails and retries. The site also
 *   sends right after each request (deliver-soon.ts); this catches the retries
 *   (1, 5, 15, 60, 180 minutes) and anything a request left behind.
 * - "daily", once a day: removes expired admin sessions and expired preview
 *   links, then runs the site check (integrity.ts) and records its report.
 * Neither deletes content or files. Both are safe to run twice: the outbox
 * locks each email it sends, and the check only reads.
 */
import { deleteExpiredSessions } from "./auth/session";
import type { Database } from "./db";
import { checkIntegrity, deleteExpiredPreviewLinks, problemCount, recordIntegrity, type IntegrityDeps } from "./integrity";
import { deliverOutbox, emailConfigured } from "./outbox";

export async function emailJob(db: Database) {
  if (!emailConfigured()) return { skipped: "email sending isn't set up (RESEND_API_KEY)" };
  return deliverOutbox(db);
}

export async function dailyJob(db: Database, deps: IntegrityDeps = {}) {
  const now = deps.now ?? new Date();
  await deleteExpiredSessions(db, now);
  const previewLinks = await deleteExpiredPreviewLinks(db, now);
  const report = await checkIntegrity(db, { ...deps, now });
  await recordIntegrity(db, report);
  return { previewLinksRemoved: previewLinks, problems: problemCount(report), unused: report.totals.unused, skipped: report.skipped.length };
}
