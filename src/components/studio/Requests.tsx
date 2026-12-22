"use client";
/**
 * One contact form request in the admin (Sprint 6): the visitor's details,
 * its state (new, read, archived, spam), its two emails and what happened to
 * them, a reply link, and (Owners) deleting it for good.
 */
import { useState, type FormEvent } from "react";
import { REQUEST_STATE_LABEL } from "@/admin/requests";
import { dateTime } from "@/admin/time";
import type { RequestDetail, RequestState } from "@/server/contact/inbox";
import { api } from "./api";
import { Dialog } from "./Dialog";

const EMAIL_KIND: Record<string, string> = {
  contact_notification: "Notification to the team",
  contact_confirmation: "Confirmation to the visitor",
};

const EMAIL_STATE: Record<string, string> = {
  sent: "Sent", waiting: "Waiting to be sent", retrying: "Not sent yet; will try again", failed: "Not sent",
  expired: "Expired", not_configured: "Not sent: email sending isn’t set up yet",
};
const EMAIL_BADGE: Record<string, string> = { sent: "ready", waiting: "pending", retrying: "processing", failed: "failed", expired: "failed", not_configured: "unpublished" };

/** A mailto: link that can't add headers (an address may hold "?" or "&"). */
function mailto(address: string, subject: string): string | null {
  const at = address.lastIndexOf("@");
  if (at < 1) return null;
  return `mailto:${encodeURIComponent(address.slice(0, at))}@${encodeURIComponent(address.slice(at + 1))}?subject=${encodeURIComponent(subject)}`;
}

export function RequestDetailView({ base, csrf, initial, canManage, canDelete, emailOn }: {
  base: string; csrf: string; initial: RequestDetail; canManage: boolean; canDelete: boolean; emailOn: boolean;
}) {
  const [r, setR] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function setStatus(status: RequestState, done: string) {
    setBusy(true);
    const res = await api<{ request: RequestDetail }>(base, csrf, "POST", `requests/${r.id}/status`, { status });
    setBusy(false);
    if (res.ok) setR(res.data.request);
    setMessage(res.ok ? { ok: true, text: done } : { ok: false, text: res.error.title });
  }

  async function sendAgain() {
    setBusy(true);
    const res = await api<{ queued: number; request: RequestDetail }>(base, csrf, "POST", `requests/${r.id}/send-again`);
    setBusy(false);
    if (res.ok) setR(res.data.request);
    setMessage(res.ok
      ? { ok: true, text: res.data.queued ? "Sending again. Refresh this page in a minute to see the result." : "There was nothing left to send." }
      : { ok: false, text: res.error.title });
  }

  // The latest email of each kind is the one that counts (an earlier refused one may have been sent again).
  const latest = new Map(r.emails.map((e) => [e.kind, e]));
  const unsent = [...latest.values()].some((e) => !e.sentAt && ["failed", "retrying", "waiting"].includes(e.state));
  const reply = mailto(r.email, `Re: your request for ${r.eventType}`);

  const rows: [string, string | null][] = [
    ["Received", dateTime(r.receivedAt)],
    ["Phone", r.phone],
    ["Event type", r.eventType],
    ["Interested in", r.subEvent],
    ["Preferred date", r.preferredDate],
    ["Estimated guests", r.guests === null ? null : String(r.guests)],
    ["Best time to call", r.bestTime],
  ];

  return (
    <>
      {message ? <div className={`notice ${message.ok ? "ok" : "error"}`} role={message.ok ? "status" : "alert"}>{message.text}</div> : null}
      <div className="editor">
        <div>
          <div className="card">
            <p style={{ marginBottom: 14 }}>
              <span className={`badge ${r.status}`}>{REQUEST_STATE_LABEL[r.status]}</span>{" "}
              <span className="small muted">from <span className="mono">{r.email}</span></span>
            </p>
            <table className="table">
              <tbody>
                {rows.filter((x): x is [string, string] => !!x[1]).map(([label, value]) => (
                  <tr key={label}><th scope="row" style={{ width: 190 }}>{label}</th><td>{label === "Phone" ? <a href={`tel:${value.replace(/[^\d+]/g, "")}`}>{value}</a> : value}</td></tr>
                ))}
              </tbody>
            </table>
            <h2 style={{ marginTop: 22 }}>Message</h2>
            <pre className="mail">{r.message}</pre>
            {r.sourceUrl ? <p className="small muted" style={{ marginTop: 10 }}>Sent from <span className="mono">{r.sourceUrl}</span></p> : null}
          </div>

          <div className="card">
            <h2>Emails</h2>
            {r.emails.length ? (
              <ul className="revisions" style={{ maxHeight: "none" }}>
                {r.emails.map((e) => (
                  <li key={e.id}>
                    <div className="row">
                      <strong style={{ fontWeight: 500 }}>{EMAIL_KIND[e.kind] ?? e.kind}</strong>
                      <span className={`badge ${EMAIL_BADGE[e.state] ?? ""}`}>{EMAIL_STATE[e.state] ?? e.state}</span>
                    </div>
                    <div className="small muted">
                      to <span className="mono">{e.to}</span>
                      {e.sentAt ? ` · sent ${dateTime(e.sentAt)}` : ""}
                      {!e.sentAt && e.attempts ? ` · ${e.attempts} attempt${e.attempts === 1 ? "" : "s"}` : ""}
                    </div>
                    {!e.sentAt && e.error ? <div className="small error-text">{e.error}</div> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="small muted">{r.status === "spam" ? "None: requests caught as spam send no emails." : "None."}</p>
            )}
            {canManage && emailOn && unsent ? (
              <p style={{ marginTop: 12 }}><button className="btn small" disabled={busy} onClick={() => void sendAgain()}>Send again</button></p>
            ) : null}
          </div>
        </div>

        <aside>
          <div className="card actions">
            {reply ? <a className="btn primary" href={reply}>Reply by email</a> : null}
            {canManage ? (
              <>
                {r.status === "read" ? <button className="btn" disabled={busy} onClick={() => void setStatus("new", "Marked as new.")}>Mark as new</button> : null}
                {r.status === "new" || r.status === "read" ? <button className="btn" disabled={busy} onClick={() => void setStatus("archived", "Archived. It’s under Archived now.")}>Archive</button> : null}
                {r.status === "archived" ? <button className="btn" disabled={busy} onClick={() => void setStatus("read", "Moved back to the inbox.")}>Move to inbox</button> : null}
                {r.status !== "spam" ? <button className="btn" disabled={busy} onClick={() => void setStatus("spam", "Marked as spam.")}>Mark as spam</button> : null}
                {r.status === "spam" ? <button className="btn" disabled={busy} onClick={() => void setStatus("read", "Moved to the inbox.")}>Not spam</button> : null}
              </>
            ) : null}
            {canDelete ? <button className="btn danger" disabled={busy} onClick={() => setDeleting(true)}>Delete for good…</button> : null}
          </div>
          <p className="small muted" style={{ marginTop: 10 }}>Replies go to the visitor from your own mailbox. The team’s notification email has the visitor as its reply-to address too.</p>
        </aside>
      </div>
      {deleting ? <DeleteRequest base={base} csrf={csrf} id={r.id} onClose={() => setDeleting(false)} /> : null}
    </>
  );
}

function DeleteRequest({ base, csrf, id, onClose }: { base: string; csrf: string; id: string; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const res = await api(base, csrf, "POST", `requests/${id}/delete`, { confirm: String(new FormData(e.currentTarget).get("confirm") ?? "") });
    if (res.ok) {
      window.location.assign(`${base}/requests?deleted=1`);
      return;
    }
    setBusy(false);
    setError((res.error.fields as Record<string, string> | undefined)?.confirm ?? res.error.title);
  }
  return (
    <Dialog title="Delete this request for good?" onClose={onClose} narrow>
      <form onSubmit={submit} noValidate>
        <p>The request and its emails are removed and can’t be brought back. The audit log keeps a note that it existed, without the visitor’s details.</p>
        <div className="field">
          <label htmlFor="confirm-delete">Type DELETE to confirm</label>
          <input id="confirm-delete" name="confirm" type="text" autoComplete="off" aria-invalid={error ? true : undefined} aria-describedby={error ? "confirm-error" : undefined} />
          {error ? <div className="error-text" id="confirm-error">{error}</div> : null}
        </div>
        <div className="row end">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn danger" disabled={busy}>{busy ? "Deleting…" : "Delete for good"}</button>
        </div>
      </form>
    </Dialog>
  );
}
