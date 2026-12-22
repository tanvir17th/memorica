import { RequestDetailView } from "@/components/studio/Requests";
import { NotAllowed, Shell } from "@/components/studio/Shell";
import { db } from "@/db/client";
import { openRequest } from "@/server/contact/inbox";
import { HttpError } from "@/server/http";
import { emailConfigured } from "@/server/outbox";
import { pageRequestInfo, requirePage } from "@/server/page-auth";
import { can } from "@/server/rbac";

export const metadata = { title: "Request" };

type Props = { params: Promise<{ id: string }> };

export default async function RequestPage({ params }: Props) {
  const { id } = await params;
  const { session, base, csrf, allowed } = await requirePage("requests.read", `/requests/${id}`);
  if (!allowed) return <Shell session={session} base={base} csrf={csrf} active="requests"><h1>Requests</h1><NotAllowed /></Shell>;
  let request;
  try {
    request = await openRequest(db, session, id, await pageRequestInfo());
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) {
      return (
        <Shell session={session} base={base} csrf={csrf} active="requests">
          <p className="small"><a href={`${base}/requests`}>← Requests</a></p>
          <h1>Not found</h1><p>This request doesn’t exist any more.</p>
        </Shell>
      );
    }
    throw e;
  }
  const role = session.user.role;
  return (
    <Shell session={session} base={base} csrf={csrf} active="requests">
      <p className="small"><a href={`${base}/requests`}>← Requests</a></p>
      <h1 style={{ overflowWrap: "anywhere" }}>{request.name}</h1>
      <RequestDetailView base={base} csrf={csrf} initial={request} emailOn={emailConfigured()}
        canManage={can(role, "requests.manage")} canDelete={can(role, "requests.delete")} />
    </Shell>
  );
}
