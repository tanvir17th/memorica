import { OutboxList, type OutboxEntry } from "@/components/studio/Outbox";
import { NotAllowed, Shell } from "@/components/studio/Shell";
import { db } from "@/db/client";
import { deliverSoon } from "@/server/deliver-soon";
import { emailConfigured, listOutbox } from "@/server/outbox";
import { requirePage } from "@/server/page-auth";

export const metadata = { title: "Outbox" };

export default async function OutboxPage() {
  const { session, base, csrf, allowed } = await requirePage("outbox.read", "/outbox");
  if (!allowed) return <Shell session={session} base={base} csrf={csrf} active="outbox"><h1>Outbox</h1><NotAllowed /></Shell>;
  const emailOn = emailConfigured();
  const emails: OutboxEntry[] = (await listOutbox(db)).map((m) => ({
    ...m, createdAt: m.createdAt.toISOString(), sentAt: m.sentAt?.toISOString() ?? null, nextAttemptAt: m.nextAttemptAt?.toISOString() ?? null,
  }));
  deliverSoon(db);
  return (
    <Shell session={session} base={base} csrf={csrf} active="outbox">
      <h1>Outbox</h1>
      {emailOn ? (
        <p className="muted small">Every email the site sends: booking requests and their confirmations, invitations, password resets and security alerts. They go out through Resend straight away. If Resend is busy or can’t be reached, an email is tried again after 1, 5, 15, 60 and 180 minutes; if Resend refuses one (a wrong address, say), it can be sent again from here.</p>
      ) : (
        <div className="notice">Email sending isn’t set up yet (it needs a Resend API key), so emails wait here. Booking requests are still saved under Requests. Invitation and reset links can be copied from here and sent by hand; they stop working when they expire, and their text is then hidden.</div>
      )}
      <OutboxList base={base} csrf={csrf} initial={emails} emailOn={emailOn} />
    </Shell>
  );
}
