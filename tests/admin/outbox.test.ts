/**
 * Sprint 6: sending the Outbox through Resend. A local HTTP server stands in
 * for Resend's API (POST /emails), so nothing leaves this machine. Covers the
 * request Resend expects, retries after temporary failures, refusals, the
 * Idempotency-Key, expiry, two deliveries at once and "Send again".
 */
import { eq } from "drizzle-orm";
import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as s from "@/db/schema";
import { submitContact } from "@/server/contact/submit";
import { emailSettings, type EmailSettings } from "@/server/email";
import { ConfigError } from "@/server/env";
import { deliverOutbox, listOutbox, MAX_ATTEMPTS, queueEmail, requeue, stateOf } from "@/server/outbox";
import { adminDatabase, fakeCloud, fakeRefresher, ORIGIN, type TestDb } from "./harness";

let t: TestDb;

type Call = { path: string; headers: IncomingHttpHeaders; body: Record<string, unknown> };
type Answer = { status: number; body?: unknown; delayMs?: number };
const calls: Call[] = [];
let answer: (c: Call) => Answer = () => ({ status: 200 });
let server: Server;
let settings: EmailSettings;

beforeAll(async () => {
  t = await adminDatabase("admin_outbox");
  fakeRefresher();
  fakeCloud();
  let next = 0;
  server = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const call: Call = { path: req.url ?? "", headers: req.headers, body: raw ? JSON.parse(raw) : {} };
      calls.push(call);
      const a = answer(call);
      setTimeout(() => {
        res.writeHead(a.status, { "content-type": "application/json" });
        res.end(JSON.stringify(a.body ?? (a.status === 200 ? { id: `re-${++next}` } : { name: "application_error", message: "Something went wrong" })));
      }, a.delayMs ?? 0);
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as AddressInfo).port;
  settings = { apiKey: "re_test_0123456789", from: "Memorica <hello@memorica.events>", contactTo: "hello@memorica.events", apiBase: `http://127.0.0.1:${port}` };
});
afterAll(async () => {
  await new Promise((r) => server.close(r));
  await t.close();
});
beforeEach(async () => {
  calls.length = 0;
  answer = () => ({ status: 200 });
  await t.db.delete(s.emailOutbox);
  await t.db.delete(s.contactSubmissions);
});

const deliver = (o: { at?: number; cfg?: EmailSettings | null; limit?: number } = {}) =>
  deliverOutbox(t.db, { settings: o.cfg === undefined ? settings : o.cfg, now: o.at === undefined ? undefined : new Date(o.at), limit: o.limit });
const row = async (id: string) => (await t.db.select().from(s.emailOutbox).where(eq(s.emailOutbox.id, id)))[0];
const alert = (to = "owner@example.com") => queueEmail(t.db, { kind: "security_alert", to, subject: "Memorica admin: sign-in locked", body: "Someone tried." });
const minutes = (m: number) => m * 60_000;

let n = 0;
const request = (over: Record<string, unknown> = {}) => submitContact(t.db, {
  name: "Test Person", email: `visitor${++n}@example.com`, phone: "", eventType: "Other", date: "", guests: "", time: "",
  message: "Hello", sub: "", sourceUrl: `${ORIGIN}/contact.html`, _honey: "", ...over,
}, { ip: `198.51.100.${n}`, userAgent: "vitest" });

describe("sending (Resend's POST /emails)", () => {
  it("one call per email: the key, a User-Agent, the email's id as Idempotency-Key, reply-to and a tag", async () => {
    const out = await request({ email: "asha@example.com" });
    if (out.status !== 201) throw new Error("not stored");
    expect(await deliver()).toEqual({ configured: true, sent: 2, failed: 0, retrying: 0, expired: 0 });
    expect(calls).toHaveLength(2);
    const byKind = Object.fromEntries(calls.map((c) => [(c.body.tags as { value: string }[])[0].value, c]));
    const [noteId, thanksId] = out.emails;
    const note = byKind.contact_notification;
    expect(note.path).toBe("/emails");
    expect(note.headers).toMatchObject({
      authorization: "Bearer re_test_0123456789", "content-type": "application/json", "user-agent": "memorica-site/1.0", "idempotency-key": `memorica-outbox/${noteId}`,
    });
    expect(note.body).toMatchObject({
      from: "Memorica <hello@memorica.events>", to: ["hello@memorica.events"], subject: "New booking request — Other — Test Person",
      reply_to: "asha@example.com", tags: [{ name: "kind", value: "contact_notification" }],
    });
    expect(note.body.text).toContain("Name: Test Person");
    expect(note.body.html).toContain("<th");
    const thanks = byKind.contact_confirmation;
    expect(thanks.headers["idempotency-key"]).toBe(`memorica-outbox/${thanksId}`);
    expect(thanks.body).toMatchObject({ to: ["asha@example.com"], subject: "Thank you for contacting Memorica", reply_to: "hello@memorica.events" });

    // Stored as sent, with Resend's id; the request records that the team was told.
    const sent = await row(noteId);
    expect(sent.sentAt).toBeInstanceOf(Date);
    expect(sent.providerId).toMatch(/^re-\d+$/);
    expect(sent.attempts).toBe(1);
    const [req] = await t.db.select().from(s.contactSubmissions).where(eq(s.contactSubmissions.id, out.id));
    expect(req.notifiedAt).toBeInstanceOf(Date);
    expect((await listOutbox(t.db)).map((e) => e.state)).toEqual(["sent", "sent"]);

    // Nothing is sent twice.
    expect(await deliver()).toMatchObject({ sent: 0 });
    expect(calls).toHaveLength(2);
  });

  it("the HTML version escapes what the visitor typed", async () => {
    await request({ name: "<img src=x onerror=alert(1)>", message: "<script>alert(1)</script> & more" });
    await deliver();
    const html = String(calls.find((c) => (c.body.tags as { value: string }[])[0].value === "contact_notification")!.body.html);
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt; &amp; more");
  });

  it("emails from before Sprint 6 (plain text) are sent as they are", async () => {
    const id = await alert();
    // Sprint 5 stored the text itself (no envelope): rewrite the row that way.
    const { seal } = await import("@/server/crypto");
    await t.db.update(s.emailOutbox).set({ bodyEnc: seal("outbox", "Plain text from Sprint 5") }).where(eq(s.emailOutbox.id, id));
    await deliver();
    expect(calls[0].body.text).toBe("Plain text from Sprint 5");
    expect(calls[0].body.html).toBeUndefined();
  });
});

describe("when Resend can't take it", () => {
  it("temporary failures (5xx, 429, no answer) are tried again after 1, 5, 15, 60 and 180 minutes, then given up", async () => {
    const id = await alert();
    const t0 = Date.now();
    answer = () => ({ status: 500 });
    expect(await deliver({ at: t0 })).toMatchObject({ retrying: 1, sent: 0 });
    let r = await row(id);
    expect(r).toMatchObject({ attempts: 1, sentAt: null });
    expect(r.error).toBe("Resend 500 application_error: Something went wrong");
    expect(r.nextAttemptAt!.getTime() - t0).toBe(minutes(1));
    expect(stateOf(r, true)).toBe("retrying");
    expect((await listOutbox(t.db))[0].state).toBe("not_configured"); // this test's settings aren't the site's: it has no key

    // Not due yet: nothing is sent.
    expect(await deliver({ at: t0 + minutes(1) - 1000 })).toMatchObject({ sent: 0, retrying: 0 });
    expect(calls).toHaveLength(1);

    answer = () => ({ status: 429, body: { name: "rate_limit_exceeded", message: "Too many requests" } });
    let at = t0;
    for (const [i, wait] of [1, 5, 15, 60, 180].entries()) {
      at += minutes(wait);
      expect(await deliver({ at }), `try ${i + 2}`).toMatchObject({ retrying: 1 });
      r = await row(id);
      expect(r.attempts).toBe(i + 2);
    }
    expect(r.attempts).toBe(MAX_ATTEMPTS);
    expect(stateOf(r, true)).toBe("failed");
    expect((await listOutbox(t.db))[0].state).toBe("failed");
    // Given up: a day later it isn't tried again.
    expect(await deliver({ at: at + minutes(24 * 60) })).toMatchObject({ sent: 0, retrying: 0 });
    expect(calls).toHaveLength(MAX_ATTEMPTS);
  });

  it("no answer at all (Resend unreachable) counts as temporary", async () => {
    const id = await alert();
    expect(await deliver({ cfg: { ...settings, apiBase: "http://127.0.0.1:9" } })).toMatchObject({ retrying: 1 });
    expect(await row(id)).toMatchObject({ attempts: 1, error: "Couldn't reach Resend", sentAt: null });
  });

  it("a refusal (bad address, unverified domain) isn't retried; Send again queues it once, with a new Idempotency-Key", async () => {
    const id = await alert("owner@unverified.example");
    answer = () => ({ status: 403, body: { name: "validation_error", message: "The unverified.example domain is not verified." } });
    expect(await deliver()).toMatchObject({ failed: 1, retrying: 0 });
    expect(await row(id)).toMatchObject({ attempts: MAX_ATTEMPTS, sentAt: null, error: "Resend 403 validation_error: The unverified.example domain is not verified." });
    expect(await deliver({ at: Date.now() + minutes(600) })).toMatchObject({ sent: 0, failed: 0 });
    expect(calls).toHaveLength(1);

    const again = await requeue(t.db, id);
    expect(again).toMatch(/^[0-9a-f-]{36}$/);
    expect(await requeue(t.db, id)).toBeNull(); // a second click doesn't queue a second copy
    const list = await listOutbox(t.db);
    expect(list.map((e) => [e.id, e.superseded])).toEqual([[again, false], [id, true]]);

    answer = () => ({ status: 200 });
    expect(await deliver()).toMatchObject({ sent: 1 });
    expect(calls[1].headers["idempotency-key"]).toBe(`memorica-outbox/${again}`);
    expect(calls[1].body).toMatchObject({ to: ["owner@unverified.example"], subject: "Memorica admin: sign-in locked", text: "Someone tried." });
    expect(await requeue(t.db, again!)).toBeNull(); // sent: nothing to send again
  });

  it("two copies of the same request at once: Resend's 409 'concurrent' answer is temporary, 'invalid' is not", async () => {
    const a = await alert("a@example.com");
    const b = await alert("b@example.com");
    answer = (c) => c.body.to && (c.body.to as string[])[0] === "a@example.com"
      ? { status: 409, body: { name: "concurrent_idempotent_requests", message: "Same idempotency key used while original request is still in progress." } }
      : { status: 409, body: { name: "invalid_idempotent_request", message: "Same idempotency key used with a different request payload." } };
    expect(await deliver()).toMatchObject({ retrying: 1, failed: 1 });
    expect((await row(a)).attempts).toBe(1);
    expect((await row(b)).attempts).toBe(MAX_ATTEMPTS);
  });

  it("the API key never ends up in a stored error", async () => {
    const id = await alert();
    answer = () => ({ status: 401, body: { name: "invalid_api_key", message: `API key re_test_0123456789 is invalid` } });
    await deliver();
    const r = await row(id);
    expect(r.error).toBe("Resend 401 invalid_api_key: API key [key] is invalid");
  });

  it("a reset link that expired while waiting is never sent", async () => {
    const id = await queueEmail(t.db, { kind: "password_reset", to: "owner@example.com", subject: "Reset", body: "Link", expiresAt: new Date(Date.now() - 1000) });
    expect(await deliver()).toMatchObject({ expired: 1, sent: 0 });
    expect(calls).toHaveLength(0);
    expect(await row(id)).toMatchObject({ attempts: MAX_ATTEMPTS, error: "Expired before it could be sent.", sentAt: null });
    expect(await requeue(t.db, id)).toBeNull();
  });
});

describe("safety", () => {
  it("two deliveries at the same time send each email exactly once", async () => {
    const ids = [];
    for (let i = 0; i < 6; i++) ids.push(await alert(`owner${i}@example.com`));
    answer = () => ({ status: 200, delayMs: 50 });
    const [x, y] = await Promise.all([deliver(), deliver()]);
    expect(x.sent + y.sent).toBe(6);
    expect(calls).toHaveLength(6);
    expect(new Set(calls.map((c) => c.headers["idempotency-key"])).size).toBe(6);
    for (const id of ids) expect((await row(id)).attempts).toBe(1);
  });

  it("without RESEND_API_KEY nothing is sent: emails wait in the Outbox, as in Sprint 5", async () => {
    expect(process.env.RESEND_API_KEY).toBeUndefined();
    expect(emailSettings()).toBeNull();
    await alert();
    expect(await deliverOutbox(t.db)).toEqual({ configured: false, sent: 0, failed: 0, retrying: 0, expired: 0 });
    expect(calls).toHaveLength(0);
    expect((await listOutbox(t.db))[0]).toMatchObject({ state: "not_configured", body: "Someone tried." });
  });

  it("settings: sender and team address are checked; the API address must be https (or this machine, for tests)", () => {
    expect(emailSettings({})).toBeNull();
    expect(emailSettings({ RESEND_API_KEY: "  " })).toBeNull();
    expect(emailSettings({ RESEND_API_KEY: "k" })).toEqual({ apiKey: "k", from: "Memorica <hello@memorica.events>", contactTo: "hello@memorica.events", apiBase: "https://api.resend.com" });
    expect(emailSettings({ RESEND_API_KEY: "k", EMAIL_FROM: "bookings@memorica.events", CONTACT_TO_EMAIL: "team@memorica.events" }))
      .toMatchObject({ from: "bookings@memorica.events", contactTo: "team@memorica.events" });
    expect(emailSettings({ RESEND_API_KEY: "k", RESEND_API_URL: "http://127.0.0.1:1234/" })!.apiBase).toBe("http://127.0.0.1:1234");
    for (const bad of [{ EMAIL_FROM: "Memorica <not an address>" }, { EMAIL_FROM: "a@b.com, c@d.com" }, { CONTACT_TO_EMAIL: "a@b.com, c@d.com" }, { RESEND_API_URL: "http://api.example.com" }]) {
      expect(() => emailSettings({ RESEND_API_KEY: "k", ...bad }), JSON.stringify(bad)).toThrow(ConfigError);
    }
  });
});
