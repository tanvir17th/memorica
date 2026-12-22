/**
 * The contact form's two emails (Sprint 6), in the words the legacy form
 * used with FormSubmit:
 * - to the team: subject "New booking request — <type> — <name>", every
 *   field, reply-to the visitor;
 * - to the visitor: the legacy auto-response text, signed with the contact
 *   email and first phone number from the site settings.
 * Plain text plus a simple HTML version; every value is escaped.
 */
import type { SettingValue } from "@/db/content";

export type Request = {
  name: string; email: string; phone: string | null; eventType: string; subEvent: string | null;
  preferredDate: string | null; guests: number | null; bestTime: string | null; message: string; sourceUrl: string | null;
  receivedAt: Date;
};

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const dhaka = (d: Date) => d.toLocaleString("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" }) + " (Dhaka)";

export function notificationEmail(r: Request) {
  const rows: [string, string][] = [
    ["Name", r.name],
    ["Email", r.email],
    ["Phone", r.phone || "—"],
    ["Event type", r.eventType],
    ...(r.subEvent ? [["Interested in", r.subEvent] as [string, string]] : []),
    ["Preferred date", r.preferredDate || "—"],
    ["Estimated guests", r.guests ? String(r.guests) : "—"],
    ["Best time to call", r.bestTime || "—"],
  ];
  const subject = `New booking request — ${r.eventType} — ${r.name}`;
  const text = [
    "A new booking request came in through the website.",
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    "Message:",
    r.message,
    "",
    `Sent from: ${r.sourceUrl ?? "—"}`,
    `Received: ${dhaka(r.receivedAt)}`,
    "",
    `Reply to this email to answer ${r.name} directly. The request is also in the admin under Requests.`,
  ].join("\n");
  const cell = "padding:8px 12px;border:1px solid #e3d9c9;vertical-align:top;text-align:left";
  const html = `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;color:#1d1812;line-height:1.5">
<p>A new booking request came in through the website.</p>
<table style="border-collapse:collapse;min-width:320px">${rows.map(([k, v]) => `<tr><th style="${cell};background:#f7f1e8">${esc(k)}</th><td style="${cell}">${esc(v)}</td></tr>`).join("")}</table>
<p style="margin-top:16px"><strong>Message</strong></p>
<p style="white-space:pre-wrap">${esc(r.message)}</p>
<p style="color:#6b6257;font-size:13px">Sent from: ${esc(r.sourceUrl ?? "—")}<br>Received: ${esc(dhaka(r.receivedAt))}</p>
<p style="color:#6b6257;font-size:13px">Reply to this email to answer ${esc(r.name)} directly. The request is also in the admin under Requests.</p>
</body></html>`;
  return { subject, text, html };
}

/** The legacy `_autoresponse` text, word for word. */
export function confirmationEmail(r: Pick<Request, "eventType">, contact: Pick<SettingValue<"contact">, "email" | "phones">) {
  const phone = contact.phones[0]?.display;
  const signature = ["— Team Memorica", contact.email, phone].filter(Boolean).join(" · ");
  const text = `Thank you for contacting Memorica! We’ve received your request for “${r.eventType}” and a member of our team will get back to you within 24 hours. ${signature}`;
  const html = `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;color:#1d1812;line-height:1.6"><p>${esc(text)}</p></body></html>`;
  return { subject: "Thank you for contacting Memorica", text, html };
}
