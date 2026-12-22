/**
 * Sprint 6: contact requests in the admin (Requests), through the real
 * request handler: listing, search, opening, state changes, "Send again" and
 * deleting, with roles and audit entries. Fresh local test database; nothing
 * is sent (no RESEND_API_KEY in tests).
 */
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as s from "@/db/schema";
import { listRequests } from "@/server/contact/inbox";
import { submitContact } from "@/server/contact/submit";
import { MAX_ATTEMPTS } from "@/server/outbox";
import { adminDatabase, fakeCloud, fakeRefresher, ORIGIN, signedIn, type AdminClient, type TestDb } from "./harness";

let t: TestDb;
let owner: AdminClient;
let editor: AdminClient;
beforeAll(async () => {
  t = await adminDatabase("admin_requests");
  fakeRefresher();
  fakeCloud();
  owner = (await signedIn(t.db, "owner", "owner@requests.test")).client;
  editor = (await signedIn(t.db, "editor", "editor@requests.test")).client;
});
afterAll(() => t.close());
// The audit log is append-only (even here), so checks look at one request's entries.
beforeEach(async () => {
  await t.db.delete(s.emailOutbox);
  await t.db.delete(s.contactSubmissions);
});

let n = 0;
async function newRequest(over: Record<string, unknown> = {}, at?: Date): Promise<string> {
  const out = await submitContact(t.db, {
    name: `Visitor ${++n}`, email: `visitor${n}@example.com`, phone: "+880 1700-000000", eventType: "Other", date: "", guests: "", time: "",
    message: `Message number ${n}`, sub: "", sourceUrl: `${ORIGIN}/contact.html`, _honey: "", ...over,
  }, { ip: `198.51.100.${n % 250}`, userAgent: "vitest" }, at);
  if (out.status !== 201) throw new Error(`not stored: ${out.status}`);
  return out.id;
}
const audits = (action: string, id: string) => t.db.select().from(s.auditLog)
  .where(and(eq(s.auditLog.action, action), eq(s.auditLog.targetType, "contact_request"), eq(s.auditLog.targetId, id))).orderBy(s.auditLog.id);
type List = { view: string; items: { id: string; name: string; status: string }[]; more: boolean; counts: Record<string, number> };
type Detail = { request: { id: string; status: string; name: string; emails: { kind: string; state: string }[] } };

describe("the list (Owners and Editors)", () => {
  it("newest first; Inbox is new and read; other views; counts", async () => {
    const t0 = Date.now() - 60 * 60_000;
    const a = await newRequest({}, new Date(t0));
    const b = await newRequest({}, new Date(t0 + 60_000));
    const c = await newRequest({ _honey: "bot" }, new Date(t0 + 120_000));
    for (const who of [owner, editor]) {
      const inbox = await who.call<List>("GET", "requests");
      expect(inbox.status).toBe(200);
      expect(inbox.headers.get("cache-control")).toBe("no-store");
      expect(inbox.body.view).toBe("inbox");
      expect(inbox.body.items.map((r) => r.id)).toEqual([b, a]);
      expect(inbox.body.counts).toEqual({ new: 2, read: 0, archived: 0, spam: 1 });
    }
    expect((await editor.call<List>("GET", "requests?view=spam")).body.items.map((r) => r.id)).toEqual([c]);
    expect((await editor.call<List>("GET", "requests?view=all")).body.items.map((r) => r.id)).toEqual([c, b, a]);
    expect((await editor.call<List>("GET", "requests?view=nonsense")).body.view).toBe("inbox");
  });

  it("search looks in name, email, phone, event type and message; % and _ are plain characters", async () => {
    const a = await newRequest({ message: "We need 100% coverage of the haldi" });
    const b = await newRequest({ name: "Rahima Khatun", email: "rahima@example.com" });
    await newRequest();
    const find = async (q: string) => (await editor.call<List>("GET", `requests?q=${encodeURIComponent(q)}`)).body.items.map((r) => r.id);
    expect(await find("HALDI")).toEqual([a]);
    expect(await find("100%")).toEqual([a]);
    expect(await find("%")).toEqual([a]);
    expect(await find("_")).toEqual([]);
    expect(await find("rahima@")).toEqual([b]);
    expect(await find("khatun")).toEqual([b]);
  });

  it("Older: the next page starts exactly after the last one shown", async () => {
    const t0 = Date.now() - 60 * 60_000;
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) ids.push(await newRequest({}, new Date(t0 + i * 1000)));
    const first = await listRequests(t.db, { limit: 2 });
    expect(first.items.map((r) => r.id)).toEqual([ids[4], ids[3]]);
    expect(first.more).toBe(true);
    const second = await listRequests(t.db, { limit: 2, before: ids[3] });
    expect(second.items.map((r) => r.id)).toEqual([ids[2], ids[1]]);
    const third = await listRequests(t.db, { limit: 2, before: ids[1] });
    expect(third).toMatchObject({ more: false });
    expect(third.items.map((r) => r.id)).toEqual([ids[0]]);
    expect((await listRequests(t.db, { before: "not-an-id" })).items).toHaveLength(5);
  });
});

describe("one request", () => {
  it("opening a new one marks it read, once, with an audit entry that holds none of the visitor's details", async () => {
    const id = await newRequest({ name: "Private Person", email: "private@example.com", message: "Private message" });
    const open = await editor.call<Detail>("GET", `requests/${id}`);
    expect(open.status).toBe(200);
    expect(open.body.request).toMatchObject({ id, status: "read", name: "Private Person" });
    expect(open.body.request.emails.map((e) => [e.kind, e.state])).toEqual([["contact_notification", "not_configured"], ["contact_confirmation", "not_configured"]]);
    await owner.call("GET", `requests/${id}`);
    const entries = await audits("contact.read", id);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ actorEmail: "editor@requests.test", targetId: id });
    expect(JSON.stringify(entries)).not.toMatch(/Private|private@example/);
  });

  it("unknown or malformed ids: 404", async () => {
    expect((await editor.call("GET", "requests/00000000-0000-4000-8000-000000000001")).status).toBe(404);
    expect((await editor.call("GET", "requests/not-a-uuid")).status).toBe(404);
  });

  it("states: archive, back to the inbox, spam and not spam; each change audited with from and to", async () => {
    const id = await newRequest();
    const set = (status: string) => editor.call<Detail>("POST", `requests/${id}/status`, { status });
    expect((await set("archived")).body.request.status).toBe("archived");
    expect((await set("read")).body.request.status).toBe("read");
    expect((await set("spam")).body.request.status).toBe("spam");
    expect((await set("spam")).status).toBe(200); // no change, no entry
    expect((await set("new")).body.request.status).toBe("new");
    expect((await set("deleted")).status).toBe(422);
    expect((await audits("contact.status", id)).map((e) => e.details)).toEqual([
      { from: "new", to: "archived" }, { from: "archived", to: "read" }, { from: "read", to: "spam" }, { from: "spam", to: "new" },
    ]);
  });

  it("only Owners delete, only with DELETE typed; the request and its emails go, the audit entry keeps no personal details", async () => {
    const id = await newRequest({ name: "Gone Person", email: "gone@example.com" });
    expect((await editor.call("POST", `requests/${id}/delete`, { confirm: "DELETE" })).status).toBe(403);
    const wrong = await owner.call<{ fields: Record<string, string> }>("POST", `requests/${id}/delete`, { confirm: "delete" });
    expect(wrong.status).toBe(422);
    expect(wrong.body.fields).toEqual({ confirm: "Type DELETE to confirm." });
    expect(await t.db.select().from(s.contactSubmissions).where(eq(s.contactSubmissions.id, id))).toHaveLength(1);

    expect((await owner.call("POST", `requests/${id}/delete`, { confirm: "DELETE" })).status).toBe(200);
    expect(await t.db.select().from(s.contactSubmissions).where(eq(s.contactSubmissions.id, id))).toHaveLength(0);
    expect(await t.db.select().from(s.emailOutbox).where(eq(s.emailOutbox.submissionId, id))).toHaveLength(0);
    const [entry] = await audits("contact.delete", id);
    expect(entry).toMatchObject({ actorEmail: "owner@requests.test", targetId: id, details: { status: "new", eventType: "Other" } });
    expect(JSON.stringify(entry)).not.toMatch(/Gone Person|gone@example/);
    expect((await owner.call("GET", `requests/${id}`)).status).toBe(404);
  });

  it("Send again: a refused email is queued anew; one waiting for a retry is tried now; sent ones are left alone", async () => {
    const id = await newRequest();
    const [note, thanks] = await t.db.select().from(s.emailOutbox).where(eq(s.emailOutbox.submissionId, id)).orderBy(s.emailOutbox.kind);
    expect([note.kind, thanks.kind]).toEqual(["contact_confirmation", "contact_notification"].sort());
    // One refused, one waiting for its next try.
    await t.db.update(s.emailOutbox).set({ attempts: MAX_ATTEMPTS, error: "Resend 403 validation_error: no" }).where(eq(s.emailOutbox.id, note.id));
    await t.db.update(s.emailOutbox).set({ attempts: 1, nextAttemptAt: new Date(Date.now() + 3600_000), error: "Resend 500" }).where(eq(s.emailOutbox.id, thanks.id));

    const again = await editor.call<{ queued: number; request: Detail["request"] }>("POST", `requests/${id}/send-again`);
    expect(again.status).toBe(200);
    expect(again.body.queued).toBe(2);
    const rows = await t.db.select().from(s.emailOutbox).where(eq(s.emailOutbox.submissionId, id));
    expect(rows).toHaveLength(3);
    expect(rows.find((r) => r.id === thanks.id)!.nextAttemptAt).toBeNull();
    expect(rows.filter((r) => r.kind === note.kind)).toHaveLength(2);
    expect((await audits("contact.resend", id))[0].details).toEqual({ emails: 2 });

    // Once both are sent there's nothing to send again.
    await t.db.update(s.emailOutbox).set({ sentAt: new Date() }).where(eq(s.emailOutbox.submissionId, id));
    expect((await editor.call<{ queued: number }>("POST", `requests/${id}/send-again`)).body.queued).toBe(0);
    expect(await audits("contact.resend", id)).toHaveLength(1);
  });
});

describe("the Outbox's buttons (Owners)", () => {
  it("Send now reports that sending isn't set up (no key in tests); Editors can't use either button", async () => {
    await newRequest();
    const send = await owner.call<{ report: { configured: boolean; sent: number }; emails: unknown[] }>("POST", "outbox/send");
    expect(send.status).toBe(200);
    expect(send.body.report).toMatchObject({ configured: false, sent: 0 });
    expect(send.body.emails).toHaveLength(2);
    expect((await editor.call("POST", "outbox/send")).status).toBe(403);
    const [one] = await t.db.select().from(s.emailOutbox).limit(1);
    expect((await editor.call("POST", `outbox/${one.id}/send-again`)).status).toBe(403);
    expect((await owner.call("POST", `outbox/${one.id}/send-again`)).status).toBe(409); // waiting, not refused
    expect((await owner.call("POST", "outbox/not-an-id/send-again")).status).toBe(404);
  });
});
