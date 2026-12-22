/** Contact form requests (Sprint 6) and sending the Outbox's emails. */
import { z } from "zod";
import { deleteRequest, listRequests, openRequest, REQUEST_STATES, sendRequestEmailsAgain, setRequestStatus } from "../contact/inbox";
import { HttpError, json, type Route } from "../http";
import { deliverOutbox, listOutbox, requeue } from "../outbox";

export const requestRoutes: Route[] = [
  {
    method: "GET", path: "requests", auth: "session", permission: "requests.read",
    async handler({ db, url }) {
      const q = url.searchParams;
      return json(await listRequests(db, { view: q.get("view"), q: q.get("q"), before: q.get("before") }));
    },
  },
  {
    method: "GET", path: "requests/:id", auth: "session", permission: "requests.read",
    async handler({ db, session, params, info }) {
      return json({ request: await openRequest(db, session, params.id, info) });
    },
  },
  {
    method: "POST", path: "requests/:id/status", auth: "session", permission: "requests.manage",
    async handler({ db, session, params, info, body }) {
      const { status } = z.object({ status: z.enum(REQUEST_STATES) }).parse(body);
      return json({ request: await setRequestStatus(db, session, params.id, status, info) });
    },
  },
  {
    method: "POST", path: "requests/:id/send-again", auth: "session", permission: "requests.manage",
    async handler({ db, session, params, info }) {
      // The emails go out right after the answer (the admin API's route sends the Outbox after every change).
      const out = await sendRequestEmailsAgain(db, session, params.id, info);
      return json({ queued: out.queued, request: out.detail });
    },
  },
  {
    method: "POST", path: "requests/:id/delete", auth: "session", permission: "requests.delete",
    async handler({ db, session, params, info, body }) {
      const { confirm } = z.object({ confirm: z.string().max(20) }).parse(body);
      await deleteRequest(db, session, params.id, confirm, info);
      return json({ ok: true });
    },
  },
  {
    method: "POST", path: "outbox/send", auth: "session", permission: "outbox.read",
    async handler({ db }) {
      const report = await deliverOutbox(db);
      return json({ report, emails: await listOutbox(db) });
    },
  },
  {
    method: "POST", path: "outbox/:id/send-again", auth: "session", permission: "outbox.read",
    async handler({ db, params }) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(params.id)) throw new HttpError(404, "This email doesn't exist.");
      const id = await requeue(db, params.id);
      if (!id) throw new HttpError(409, "Only an email that wasn't sent (and wasn't already sent again) can be sent again.");
      return json({ id, emails: await listOutbox(db) });
    },
  },
];
