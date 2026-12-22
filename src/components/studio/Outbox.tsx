"use client";
/** The Outbox (Owners): every email the site sends, what happened to it, and sending by hand. */
import { useState } from "react";
import { dateTime } from "@/admin/time";
import { api } from "./api";

export type OutboxEntry = {
  id: string; kind: string; to: string; subject: string; body: string | null; expired: boolean; createdAt: string; sentAt: string | null;
  state: string; attempts: number; error: string | null; nextAttemptAt: string | null; superseded: boolean;
};

const KIND: Record<string, string> = {
  password_reset: "Password reset", invite: "Invitation", security_alert: "Security alert",
  contact_notification: "Booking request (to the team)", contact_confirmation: "Booking confirmation (to the visitor)",
};
const STATE: Record<string, string> = {
  sent: "Sent", waiting: "Waiting", retrying: "Will try again", failed: "Not sent", expired: "Expired", not_configured: "Not sent",
};
const BADGE: Record<string, string> = { sent: "ready", waiting: "pending", retrying: "processing", failed: "failed", expired: "unpublished", not_configured: "unpublished" };

type Report = { configured: boolean; sent: number; failed: number; retrying: number; expired: number };

export function OutboxList({ base, csrf, initial, emailOn }: { base: string; csrf: string; initial: OutboxEntry[]; emailOn: boolean }) {
  const [emails, setEmails] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function sendNow() {
    setBusy(true);
    const r = await api<{ report: Report; emails: OutboxEntry[] }>(base, csrf, "POST", "outbox/send");
    setBusy(false);
    if (!r.ok) return setMessage({ ok: false, text: r.error.title });
    setEmails(r.data.emails);
    const { sent, retrying, failed, expired } = r.data.report;
    const parts = [sent ? `${sent} sent` : "", retrying ? `${retrying} will be tried again` : "", failed ? `${failed} refused` : "", expired ? `${expired} expired` : ""].filter(Boolean);
    setMessage({ ok: !failed, text: parts.length ? `${parts.join(", ")}.` : "Nothing was waiting to be sent." });
  }

  async function sendAgain(id: string) {
    setBusy(true);
    const r = await api<{ id: string; emails: OutboxEntry[] }>(base, csrf, "POST", `outbox/${id}/send-again`);
    setBusy(false);
    if (!r.ok) return setMessage({ ok: false, text: r.error.title });
    setEmails(r.data.emails);
    setMessage({ ok: true, text: "Queued again; it’s at the top of the list. Use Send now, or refresh in a minute, to see how it went." });
  }

  return (
    <>
      {emailOn ? (
        <div className="row" style={{ marginBottom: 18 }}>
          <button className="btn" disabled={busy} onClick={() => void sendNow()}>{busy ? "Sending…" : "Send now"}</button>
          <span className="small muted">Sends everything that’s waiting, including emails waiting for their next try.</span>
        </div>
      ) : null}
      {message ? <div className={`notice ${message.ok ? "ok" : "error"}`} role={message.ok ? "status" : "alert"}>{message.text}</div> : null}
      {emails.length ? emails.map((m) => (
        <div className="card" key={m.id}>
          <div className="row" style={{ marginBottom: 6 }}>
            <span className={`badge ${BADGE[m.state] ?? ""}`}>{STATE[m.state] ?? m.state}</span>
            <span className="small muted">{KIND[m.kind] ?? m.kind} · to {m.to} · {dateTime(m.createdAt)}{m.sentAt ? ` · sent ${dateTime(m.sentAt)}` : ""}</span>
          </div>
          <h3>{m.subject}</h3>
          {!m.sentAt && m.error ? <p className="small error-text">{m.error}{m.attempts > 1 ? ` (${m.attempts} tries)` : ""}</p> : null}
          {m.state === "retrying" && m.nextAttemptAt ? <p className="small muted">Next try after {dateTime(m.nextAttemptAt)}.</p> : null}
          {m.body ? <pre className="mail">{m.body}</pre> : <p className="small muted">{m.expired ? "Expired: the link in it no longer works." : "No text."}</p>}
          {emailOn && m.state === "failed" && !m.superseded && !m.expired ? (
            <button className="btn small" disabled={busy} onClick={() => void sendAgain(m.id)}>Send again</button>
          ) : null}
          {m.superseded && !m.sentAt ? <p className="small muted">Sent again: see the newer copy above.</p> : null}
        </div>
      )) : <p className="muted">No emails yet.</p>}
    </>
  );
}
