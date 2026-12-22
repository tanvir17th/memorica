/**
 * Sprint 6: the contact form's backend (As-Is FR-016–FR-018, BR-120): what it
 * accepts, what it stores, spam, the limits, the two emails, and the
 * POST /api/contact handler. Runs on a fresh local test database; nothing is
 * sent (RESEND_API_KEY is unset in tests, see harness.ts).
 */
import { count, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { readFileSync } from "node:fs";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { BEST_TIMES, FIXED_EVENT_TYPES } from "@/admin/contact-form";
import { loadContent } from "@/data/load";
import { pages } from "@/data/pages";
import * as s from "@/db/schema";
import { contactPost } from "@/server/contact/http";
import { CONTACT_LIMITS, eventTypeOptions, ipHash, submitContact } from "@/server/contact/submit";
import type { Database } from "@/server/db";
import { listOutbox } from "@/server/outbox";
import { adminDatabase, fakeCloud, fakeRefresher, ORIGIN, type TestDb } from "./harness";

let t: TestDb;
beforeAll(async () => {
  t = await adminDatabase("admin_contact");
  fakeRefresher();
  fakeCloud();
});
afterAll(() => t.close());

// Each test starts with no requests and no emails (the seed has none).
beforeEach(async () => {
  await t.db.delete(s.emailOutbox);
  await t.db.delete(s.contactSubmissions);
});

let n = 0;
/** What the page's script sends (site.js), from a different visitor each time. */
const form = (over: Record<string, unknown> = {}) => ({
  name: "Test Person", email: `visitor${++n}@example.com`, phone: "+880 1700-000000", eventType: "Wedding",
  date: "2027-02-14", guests: "250", time: BEST_TIMES[1], message: "Hello,\nwe’d like a quote.", sub: "Mehendi",
  sourceUrl: `${ORIGIN}/contact.html?event=Wedding&sub=Mehendi`, _honey: "", ...over,
});
const visitor = (ip = `198.51.100.${(n % 200) + 1}`) => ({ ip, userAgent: "vitest" });
const requests = () => t.db.select().from(s.contactSubmissions);
const emails = () => t.db.select().from(s.emailOutbox);

/** The legacy form's FormSubmit settings, read from legacy/ (the as-is reference). */
const legacyJs = readFileSync("legacy/assets/js/site.js", "utf8");
const legacyAutoresponse = (eventType: string) => {
  const m = /_autoresponse: '([^']*)' \+ v\('eventType'\) \+ '([^']*)'/.exec(legacyJs)!;
  return `${m[1]}${eventType}${m[2]}`;
};

describe("a request is stored and both emails are queued (FR-016, FR-018)", () => {
  it("stores every field; the IP only as a keyed hash", async () => {
    const out = await submitContact(t.db, form({ email: "Asha@Example.com" }), visitor("203.0.113.7"));
    expect(out).toMatchObject({ status: 201, spam: false });
    const [row] = await requests();
    expect(row).toMatchObject({
      name: "Test Person", email: "Asha@Example.com", phone: "+880 1700-000000", eventType: "Wedding", subEvent: "Mehendi",
      preferredDate: "2027-02-14", guests: 250, bestTime: BEST_TIMES[1], message: "Hello,\nwe’d like a quote.",
      sourceUrl: `${ORIGIN}/contact.html?event=Wedding&sub=Mehendi`, status: "new", userAgent: "vitest", notifiedAt: null,
    });
    expect(row.ipHash).toBe(ipHash("203.0.113.7"));
    expect(row.ipHash).toMatch(/^[A-Za-z0-9_-]{20,}$/);
    expect(JSON.stringify(row)).not.toContain("203.0.113.7");
  });

  it("the team's notification: the legacy subject, every field, reply-to the visitor", async () => {
    const out = await submitContact(t.db, form({ email: "asha@example.com" }), visitor());
    if (out.status !== 201) throw new Error("not stored");
    const [note] = (await listOutbox(t.db)).filter((e) => e.kind === "contact_notification");
    // legacy: _subject: 'New booking request — ' + v('eventType') + ' — ' + v('name')
    expect(legacyJs).toContain("_subject: 'New booking request — ' + v('eventType') + ' — ' + v('name'),");
    expect(note).toMatchObject({ to: "hello@memorica.events", subject: "New booking request — Wedding — Test Person", submissionId: out.id, state: "not_configured" });
    for (const line of ["Name: Test Person", "Email: asha@example.com", "Phone: +880 1700-000000", "Event type: Wedding", "Interested in: Mehendi",
      "Preferred date: 2027-02-14", "Estimated guests: 250", `Best time to call: ${BEST_TIMES[1]}`, "Hello,\nwe’d like a quote."]) {
      expect(note.body).toContain(line);
    }
    const [raw] = await t.db.select().from(s.emailOutbox).where(eq(s.emailOutbox.id, note.id));
    expect(raw.replyTo).toBe("asha@example.com");
    // Encrypted at rest: the stored text doesn't show the visitor's details.
    expect(raw.bodyEnc).not.toContain("Test Person");
    expect(raw.bodyEnc).not.toContain("asha@example.com");
  });

  it("the visitor's confirmation is the legacy auto-response, word for word", async () => {
    await submitContact(t.db, form({ email: "asha@example.com", eventType: "Other" }), visitor());
    const [thanks] = (await listOutbox(t.db)).filter((e) => e.kind === "contact_confirmation");
    expect(thanks).toMatchObject({ to: "asha@example.com", subject: "Thank you for contacting Memorica" });
    expect(thanks.body).toBe(legacyAutoresponse("Other"));
    const [raw] = await t.db.select().from(s.emailOutbox).where(eq(s.emailOutbox.id, thanks.id));
    expect(raw.replyTo).toBe("hello@memorica.events");
  });
});

describe("the form's own rules (FR-017, BR-120)", () => {
  it("every Event Type the page offers is accepted, and nothing else", async () => {
    const pool = new Pool({ connectionString: t.url, max: 1 });
    try {
      const offered = pages.contact(await loadContent(drizzle(pool, { schema: s }))).eventTypes;
      expect(offered).toEqual(expect.arrayContaining([...FIXED_EVENT_TYPES]));
      expect(offered.length).toBeGreaterThan(FIXED_EVENT_TYPES.length);
      const accepted = await eventTypeOptions(t.db);
      for (const type of offered) expect(accepted.has(type), type).toBe(true);
      for (const type of offered) expect((await submitContact(t.db, form({ eventType: type }), visitor())).status, type).toBe(201);
    } finally {
      await pool.end();
    }
    const refused = await submitContact(t.db, form({ eventType: "Something else" }), visitor());
    expect(refused).toEqual({ status: 422, fields: { eventType: "Choose one of the options." } });
  });

  it("required fields and the email address: refused with the form's own messages; nothing stored", async () => {
    const cases: [Record<string, unknown>, Record<string, string>][] = [
      [{ name: "  " }, { name: "This field is required." }],
      [{ email: "" }, { email: "This field is required." }],
      [{ email: "not-an-email" }, { email: "Please enter a valid email." }],
      [{ email: "a@b.com, c@d.com" }, { email: "Please enter a valid email." }],
      [{ email: "Name <a@b.com>" }, { email: "Please enter a valid email." }],
      [{ eventType: "" }, { eventType: "This field is required." }],
      [{ message: " \n " }, { message: "This field is required." }],
      [{ name: "x".repeat(121) }, { name: "At most 120 characters." }],
      [{ message: "x".repeat(5001) }, { message: "At most 5,000 characters." }],
      [{ extra: "field" }, { _: "The request isn't in the expected form." }],
      [{ name: 42 }, { _: "The request isn't in the expected form." }],
    ];
    for (const [over, fields] of cases) {
      expect(await submitContact(t.db, form(over), visitor()), JSON.stringify(over)).toEqual({ status: 422, fields });
    }
    expect(await requests()).toHaveLength(0);
    expect(await emails()).toHaveLength(0);
  });

  it("optional fields that don't make sense are left out instead of refusing the request", async () => {
    const cases: [Record<string, unknown>, Partial<typeof s.contactSubmissions.$inferSelect>][] = [
      [{ date: "14/02/2027", guests: "lots", time: "Midnight", sourceUrl: "javascript:alert(1)" }, { preferredDate: null, guests: null, bestTime: null, sourceUrl: null }],
      [{ date: "2027-02-30", guests: "0", time: "", sourceUrl: "not a url" }, { preferredDate: null, guests: null, bestTime: null, sourceUrl: null }],
      [{ date: "", guests: "2.5", phone: "", sub: "" }, { preferredDate: null, guests: null, phone: null, subEvent: null }],
      [{ guests: 100_001, sourceUrl: `https://example.com/${"x".repeat(600)}` }, { guests: null, sourceUrl: null, preferredDate: "2027-02-14" }],
      [{ guests: 100_000, date: "2200-12-31" }, { guests: 100_000, preferredDate: "2200-12-31" }],
    ];
    for (const [over, expected] of cases) {
      const out = await submitContact(t.db, form(over), visitor());
      if (out.status !== 201) throw new Error(`refused: ${JSON.stringify(over)}`);
      const [row] = await t.db.select().from(s.contactSubmissions).where(eq(s.contactSubmissions.id, out.id));
      expect(row, JSON.stringify(over)).toMatchObject(expected);
    }
  });

  it("text is tidied: one-line fields lose line breaks and control characters; the message keeps its lines", async () => {
    await submitContact(t.db, form({ name: " Test\r\nPerson\u0000 ", message: "Line one\r\nLine two\u0007\r\n", phone: "+880\t1700" }), visitor());
    const [row] = await requests();
    expect(row).toMatchObject({ name: "Test Person", message: "Line one\nLine two", phone: "+880 1700" });
  });
});

describe("spam and limits (SEC-109)", () => {
  it("the hidden field filled in: the bot hears 'success', the request is kept as spam, nothing is emailed", async () => {
    const out = await submitContact(t.db, form({ _honey: "http://spam.example" }), visitor());
    expect(out).toMatchObject({ status: 201, spam: true, emails: [] });
    const [row] = await requests();
    expect(row.status).toBe("spam");
    expect(await emails()).toHaveLength(0);
  });

  it(`at most ${CONTACT_LIMITS.perIp10Min} requests in 10 minutes from one IP address`, async () => {
    const ip = "192.0.2.10";
    for (let i = 0; i < CONTACT_LIMITS.perIp10Min; i++) expect((await submitContact(t.db, form(), visitor(ip))).status).toBe(201);
    expect(await submitContact(t.db, form(), visitor(ip))).toEqual({ status: 429 });
    expect((await submitContact(t.db, form(), visitor("192.0.2.11"))).status).toBe(201);
    // Ten minutes later the address may send again.
    expect((await submitContact(t.db, form(), visitor(ip), new Date(Date.now() + 11 * 60_000))).status).toBe(201);
  });

  it(`at most ${CONTACT_LIMITS.perIpDay} a day from one IP address`, async () => {
    const ip = "192.0.2.20";
    const start = Date.now() - 23 * 60 * 60_000;
    for (let i = 0; i < CONTACT_LIMITS.perIpDay; i++) {
      expect((await submitContact(t.db, form(), visitor(ip), new Date(start + i * 30 * 60_000))).status).toBe(201);
    }
    expect(await submitContact(t.db, form(), visitor(ip))).toEqual({ status: 429 });
  });

  it(`at most ${CONTACT_LIMITS.perEmailHour} an hour from one email address, in any letter case`, async () => {
    for (const email of ["repeat@example.com", "Repeat@example.com", "REPEAT@EXAMPLE.COM"]) {
      expect((await submitContact(t.db, form({ email }), visitor())).status).toBe(201);
    }
    expect(await submitContact(t.db, form({ email: "repeat@Example.com" }), visitor())).toEqual({ status: 429 });
  });

  it(`a visitor's address gets at most ${CONTACT_LIMITS.confirmationsPerAddressDay} confirmations a day; the team hears about every request`, async () => {
    const start = Date.now() - 9 * 60 * 60_000;
    for (let i = 0; i < 4; i++) {
      expect((await submitContact(t.db, form({ email: "often@example.com" }), visitor(), new Date(start + i * 2 * 60 * 60_000))).status).toBe(201);
    }
    const ofKind = async (kind: "contact_notification" | "contact_confirmation") =>
      Number((await t.db.select({ n: count() }).from(s.emailOutbox).where(eq(s.emailOutbox.kind, kind)))[0].n);
    expect(await ofKind("contact_notification")).toBe(4);
    expect(await ofKind("contact_confirmation")).toBe(CONTACT_LIMITS.confirmationsPerAddressDay);
  });
});

describe("POST /api/contact", () => {
  const post = (body: unknown, headers: Record<string, string> = {}) => {
    const h = new Headers({ origin: ORIGIN, "content-type": "application/json", "x-real-ip": "203.0.113.50", "user-agent": "vitest", ...headers });
    for (const [k, v] of Object.entries(headers)) if (v === "") h.delete(k);
    return contactPost(new Request(`${ORIGIN}/api/contact`, { method: "POST", headers: h, body: typeof body === "string" ? body : JSON.stringify(body) }), t.db);
  };

  it("answers { success: true } once the request is stored, as FormSubmit did; never cached or indexed", async () => {
    const res = await post(form());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(await requests()).toHaveLength(1);
    expect(await emails()).toHaveLength(2);
  });

  it("only from the site's own pages: other origins, and requests with neither Origin nor Referer, get 403", async () => {
    expect((await post(form(), { origin: "https://evil.example" })).status).toBe(403);
    expect((await post(form(), { origin: "" })).status).toBe(403);
    expect((await post(form(), { origin: "", referer: "https://evil.example/contact.html" })).status).toBe(403);
    expect((await post(form(), { origin: "", referer: `${ORIGIN}/contact.html` })).status).toBe(200);
    expect(await requests()).toHaveLength(1);
  });

  it("JSON only, at most 32 KB, and it must parse", async () => {
    expect((await post(form(), { "content-type": "text/plain" })).status).toBe(415);
    expect((await post("name=x", { "content-type": "application/x-www-form-urlencoded" })).status).toBe(415);
    const big = form({ message: "x".repeat(CONTACT_LIMITS.maxBodyBytes) });
    expect((await post(big)).status).toBe(413);
    expect((await post(big, { "content-length": "999999" })).status).toBe(413);
    expect((await post("{not json")).status).toBe(400);
    const invalid = await post(form({ email: "nope" }));
    expect(invalid.status).toBe(422);
    expect(await invalid.json()).toEqual({ success: false, error: "invalid", fields: { email: "Please enter a valid email." } });
    expect(await requests()).toHaveLength(0);
  });

  it("over the limit: 429 with Retry-After, and the page shows its usual email fallback", async () => {
    for (let i = 0; i < CONTACT_LIMITS.perIp10Min; i++) expect((await post(form(), { "x-real-ip": "203.0.113.60" })).status).toBe(200);
    const res = await post(form(), { "x-real-ip": "203.0.113.60" });
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("600");
    expect(await res.json()).toEqual({ success: false, error: "too_many" });
  });

  it("if the database can't be reached: 503 (the page shows its email fallback), and the details aren't logged", async () => {
    const pool = new Pool({ connectionString: "postgresql://postgres@127.0.0.1:9/none", connectionTimeoutMillis: 2000 });
    const down = drizzle(pool, { schema: s }) as unknown as Database;
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await contactPost(new Request(`${ORIGIN}/api/contact`, {
        method: "POST", headers: { origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify(form({ name: "Private Name" })),
      }), down);
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ success: false, error: "unavailable" });
      expect(JSON.stringify(log.mock.calls)).not.toContain("Private Name");
    } finally {
      log.mockRestore();
      await pool.end();
    }
  });

  it("the honeypot through the handler: 'success', stored as spam", async () => {
    const res = await post(form({ _honey: "x" }));
    expect(await res.json()).toEqual({ success: true });
    expect(await t.db.select().from(s.contactSubmissions).where(eq(s.contactSubmissions.status, "spam"))).toHaveLength(1);
    expect(await emails()).toHaveLength(0);
  });
});
