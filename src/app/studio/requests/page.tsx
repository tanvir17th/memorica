import { REQUEST_STATE_LABEL } from "@/admin/requests";
import { dateTime } from "@/admin/time";
import { NotAllowed, Shell } from "@/components/studio/Shell";
import { db } from "@/db/client";
import { listRequests, REQUEST_VIEWS, type RequestView } from "@/server/contact/inbox";
import { deliverSoon } from "@/server/deliver-soon";
import { requirePage } from "@/server/page-auth";

export const metadata = { title: "Requests" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const VIEW_LABEL: Record<RequestView, string> = { inbox: "Inbox", new: "New", archived: "Archived", spam: "Spam", all: "All" };
const EMPTY: Record<RequestView, string> = {
  inbox: "No requests in the inbox.", new: "No new requests.", archived: "Nothing archived.", spam: "No spam.", all: "No requests yet.",
};

export default async function RequestsPage({ searchParams }: Props) {
  const { session, base, csrf, allowed } = await requirePage("requests.read", "/requests");
  if (!allowed) return <Shell session={session} base={base} csrf={csrf} active="requests"><h1>Requests</h1><NotAllowed /></Shell>;
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : null);
  const list = await listRequests(db, { view: one("view"), q: one("q"), before: one("before") });
  // Emails still waiting (a failed try, or sending set up later) go out now.
  deliverSoon(db);

  const q = one("q")?.trim().slice(0, 100) ?? "";
  const c = list.counts;
  const total: Record<RequestView, number> = { inbox: c.new + c.read, new: c.new, archived: c.archived, spam: c.spam, all: c.new + c.read + c.archived + c.spam };
  const href = (o: { view?: RequestView; q?: string; before?: string }) => {
    const p = new URLSearchParams();
    if (o.view && o.view !== "inbox") p.set("view", o.view);
    if (o.q) p.set("q", o.q);
    if (o.before) p.set("before", o.before);
    const s = p.toString();
    return `${base}/requests${s ? `?${s}` : ""}`;
  };
  const last = list.items.at(-1);

  return (
    <Shell session={session} base={base} csrf={csrf} active="requests">
      <h1>Requests</h1>
      <p className="muted small">Booking requests sent with the contact form, newest first. Opening one marks it read.</p>
      {one("deleted") ? <div className="notice ok" role="status">The request was deleted.</div> : null}
      <nav className="tabs" aria-label="Show">
        {REQUEST_VIEWS.map((v) => (
          <a key={v} href={href({ view: v, q })} aria-current={v === list.view ? "page" : undefined}>
            {VIEW_LABEL[v]} <span className="muted small">{total[v]}</span>
          </a>
        ))}
      </nav>
      <form method="get" action={`${base}/requests`} role="search" className="row" style={{ marginBottom: 18 }}>
        {list.view !== "inbox" ? <input type="hidden" name="view" value={list.view} /> : null}
        <label className="sr-only" htmlFor="request-search">Search requests</label>
        <input type="search" id="request-search" name="q" defaultValue={q} maxLength={100} placeholder="Name, email, phone, event or words in the message" style={{ maxWidth: 380 }} />
        <button className="btn" type="submit">Search</button>
        {q ? <a href={href({ view: list.view })}>Clear search</a> : null}
      </form>
      {list.items.length ? (
        <div className="card" style={{ overflowX: "auto" }}>
          <table className="table">
            <thead><tr><th scope="col">Received</th><th scope="col">From</th><th scope="col">Request</th><th scope="col">State</th></tr></thead>
            <tbody>
              {list.items.map((r) => (
                <tr key={r.id}>
                  <td className="small" style={{ whiteSpace: "nowrap" }}>{dateTime(r.receivedAt)}</td>
                  <td>
                    <a href={`${base}/requests/${r.id}`}>{r.status === "new" ? <strong>{r.name}</strong> : r.name}</a>
                    <div className="small muted">{r.email}</div>
                  </td>
                  <td>
                    {r.eventType}{r.preferredDate ? <span className="small muted"> · {r.preferredDate}</span> : null}
                    <div className="small muted" style={{ maxWidth: 520, overflowWrap: "anywhere" }}>{r.excerpt}</div>
                  </td>
                  <td><span className={`badge ${r.status}`}>{REQUEST_STATE_LABEL[r.status]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">{q ? "No requests match this search." : one("before") ? "No older requests." : EMPTY[list.view]}</p>
      )}
      {list.more && last ? <p style={{ marginTop: 18 }}><a className="btn" href={href({ view: list.view, q, before: last.id })}>Older requests</a></p> : null}
    </Shell>
  );
}
