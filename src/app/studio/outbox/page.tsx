import { NotAllowed, Shell } from "@/components/studio/Shell";
import { db } from "@/db/client";
import { listOutbox } from "@/server/outbox";
import { requirePage } from "@/server/page-auth";

export const metadata = { title: "Outbox" };

const KIND: Record<string, string> = { password_reset: "Password reset", invite: "Invitation", security_alert: "Security alert" };

export default async function OutboxPage() {
  const { session, base, csrf, allowed } = await requirePage("outbox.read", "/outbox");
  if (!allowed) return <Shell session={session} base={base} csrf={csrf} active="outbox"><h1>Outbox</h1><NotAllowed /></Shell>;
  const emails = await listOutbox(db);
  return (
    <Shell session={session} base={base} csrf={csrf} active="outbox">
      <h1>Outbox</h1>
      <div className="notice">Emails aren’t sent yet: sending is set up in Sprint 6. Until then, invitation and reset links wait here; copy one and send it to the person yourself. Links stop working when they expire, and their text is then hidden.</div>
      {emails.length ? emails.map((m) => (
        <div className="card" key={m.id}>
          <p className="small muted" style={{ marginBottom: 6 }}>{KIND[m.kind] ?? m.kind} · to {m.to} · {m.createdAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}{m.expired ? " · expired" : ""}</p>
          <h3>{m.subject}</h3>
          {m.body ? <pre className="mail">{m.body}</pre> : <p className="small muted">{m.expired ? "Expired: the link in it no longer works." : "No text."}</p>}
        </div>
      )) : <p className="muted">No emails yet.</p>}
    </Shell>
  );
}
