import "server-only";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { eventCategories, inquiries, type Inquiry } from "@/db/schema";
import { inquiryEmailEnv } from "@/lib/env";
import { formatDate } from "@/lib/format";

/**
 * Owner notification for a new inquiry, sent through Resend's HTTP API (D-31).
 * The inquiry is always saved first; the result of the send is recorded on the row
 * (notified_at / notify_error), so a failed email shows in the studio and can be retried.
 *
 * The email holds the inquiry, not a studio link: the admin address is a secret and
 * shouldn't sit in mailboxes.
 */

export type NotifyResult = { sent: true } | { sent: false; error: string };

export const emailConfigured = () => {
  const env = inquiryEmailEnv();
  return !!(env.RESEND_API_KEY && env.INQUIRY_EMAIL_TO);
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
/** Header values must be single-line. */
const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

export function buildNotification(i: Inquiry, eventType: string) {
  const rows: [string, string | null][] = [
    ["Name", i.fullName],
    ["Email", i.email],
    ["Phone", i.phone],
    ["Event type", eventType],
    ["Preferred date", i.targetDate ? formatDate(i.targetDate) : null],
    ["Guests", i.guestCount ? String(i.guestCount) : null],
    ["Meeting preference", i.meetingPreference],
    ["Company / website", i.companyWebsite],
    ["Sent from", i.sourcePath],
  ];
  const filled = rows.filter((r): r is [string, string] => !!r[1]);
  const subject = oneLine(`New inquiry: ${i.fullName} · ${eventType}${i.targetDate ? ` · ${formatDate(i.targetDate)}` : ""}`).slice(0, 200);
  const text = [
    "A new inquiry arrived through the website.",
    "",
    ...filled.map(([k, v]) => `${k}: ${v}`),
    "",
    "Message:",
    i.message,
    "",
    "Reply to this email to answer the visitor directly. The inquiry is also in the Inquiries section of the studio.",
  ].join("\n");
  const html = `<!doctype html><html><body style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1e1b4b;line-height:1.5">
<p>A new inquiry arrived through the website.</p>
<table cellpadding="6" style="border-collapse:collapse">${filled
    .map(([k, v]) => `<tr><td style="color:#64748b;vertical-align:top">${esc(k)}</td><td>${esc(v)}</td></tr>`)
    .join("")}</table>
<p style="color:#64748b;margin-bottom:4px">Message</p>
<div style="white-space:pre-wrap;border-left:3px solid #6d28d9;padding-left:12px">${esc(i.message)}</div>
<p style="color:#64748b;font-size:13px;margin-top:24px">Reply to this email to answer the visitor directly. The inquiry is also in the Inquiries section of the studio.</p>
</body></html>`;
  return { subject, text, html };
}

async function eventTypeLabel(i: Inquiry) {
  if (!i.categoryId) return i.eventTypeOther ? `Other: ${i.eventTypeOther}` : "Not specified";
  const [c] = await db.select({ name: eventCategories.name }).from(eventCategories).where(eq(eventCategories.id, i.categoryId));
  return c?.name ?? "Not specified";
}

/** Sends (or re-sends) the notification for one inquiry and records the outcome. */
export async function notifyOwner(inquiryId: string): Promise<NotifyResult> {
  const [inquiry] = await db.select().from(inquiries).where(eq(inquiries.id, inquiryId));
  if (!inquiry) return { sent: false, error: "Inquiry not found." };

  const env = inquiryEmailEnv();
  let result: NotifyResult;
  if (!env.RESEND_API_KEY || !env.INQUIRY_EMAIL_TO) {
    result = { sent: false, error: "Email is not set up (RESEND_API_KEY / INQUIRY_EMAIL_TO)." };
  } else {
    const { subject, text, html } = buildNotification(inquiry, await eventTypeLabel(inquiry));
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
          // Resend ignores a repeat with the same key for 24 h: a retry never sends twice.
          "Idempotency-Key": `inquiry-${inquiry.id}-${inquiry.notifyError ? Date.now() : "first"}`,
        },
        body: JSON.stringify({ from: env.INQUIRY_EMAIL_FROM, to: [env.INQUIRY_EMAIL_TO], reply_to: inquiry.email, subject, text, html }),
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) result = { sent: true };
      else {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        result = { sent: false, error: `Resend ${res.status}: ${body?.message ?? res.statusText}` };
      }
    } catch (e) {
      result = { sent: false, error: e instanceof Error ? e.message : "Could not reach Resend." };
    }
  }

  await db
    .update(inquiries)
    .set(result.sent ? { notifiedAt: new Date(), notifyError: null } : { notifyError: result.error.slice(0, 500) })
    .where(eq(inquiries.id, inquiryId));
  return result;
}
