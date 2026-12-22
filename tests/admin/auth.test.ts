/**
 * Sprint 5: admin sign-in and access control, through the real request
 * handler on a fresh test database. SRS TC-003 to TC-007 plus sessions,
 * invitations, password reset, backup codes and the last-Owner rule.
 */
import { and, count, eq, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@/db/schema";
import { MSG } from "@/server/auth/flow";
import { csrfToken } from "@/server/csrf";
import { ROUTES } from "@/server/routes";
import { AdminClient, adminDatabase, fakeCloud, fakeRefresher, makeUser, signedIn, testPassword, type TestDb } from "./harness";

let t: TestDb;
beforeAll(async () => {
  t = await adminDatabase("admin_auth");
  fakeRefresher();
  fakeCloud();
});
afterAll(() => t.close());

const outbox = (kind: string, to?: string) =>
  t.db.select().from(s.emailOutbox).where(to ? and(eq(s.emailOutbox.kind, kind as never), eq(s.emailOutbox.toEmail, to)) : eq(s.emailOutbox.kind, kind as never));
const auditCount = async (action: string) => Number((await t.db.select({ n: count() }).from(s.auditLog).where(eq(s.auditLog.action, action)))[0].n);

/** Fills a route pattern with values its parameters accept. */
const samplePath = (pattern: string) => pattern
  .replace(":type", "faqs").replace(":rev", "1").replace(":id", "00000000-0000-4000-8000-000000000001");

describe("TC-003: without a session every admin endpoint answers 401 with no data", () => {
  const routes = ROUTES.filter((r) => r.auth === "session");
  it(`covers all ${routes.length} signed-in endpoints`, async () => {
    expect(routes.length).toBeGreaterThan(40);
    const anon = new AdminClient(t.db);
    anon.csrf = csrfToken("anon");
    for (const r of routes) {
      const res = await anon.call(r.method, samplePath(r.path), r.method === "GET" ? undefined : {});
      expect.soft(res.status, `${r.method} ${r.path}`).toBe(401);
      expect.soft(Object.keys(res.body ?? {}).sort(), `${r.method} ${r.path}`).toEqual(["status", "title", "type"]);
      expect.soft(res.headers.get("cache-control")).toBe("no-store");
      expect.soft(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    }
  });

  it("unknown endpoints are 404, known ones with another method 405", async () => {
    const anon = new AdminClient(t.db);
    expect((await anon.call("GET", "nope/nothing")).status).toBe(404);
    expect((await anon.call("DELETE", "auth/login")).status).toBe(405);
  });
});

describe("sign-in", () => {
  it("first sign-in sets up the authenticator and shows 10 backup codes once", async () => {
    const u = await makeUser(t.db, "editor", "first@example.com");
    const c = await new AdminClient(t.db).signIn(u.email, u.password);
    expect(c.backupCodes).toHaveLength(10);
    const [user] = await t.db.select().from(s.admin_users).where(eq(s.admin_users.id, u.id));
    expect(user.twoFactorEnabled).toBe(true);
    expect(user.lastLoginAt).not.toBeNull();
    const me = await c.call<{ user: { email: string; role: string } }>("GET", "auth/session");
    expect(me.body.user).toEqual({ name: expect.any(String), email: u.email, role: "editor" });
  });

  it("session and code-step cookies are HttpOnly, SameSite=Strict and scoped to the admin path", async () => {
    const u = await makeUser(t.db, "editor", "cookies@example.com");
    const c = new AdminClient(t.db);
    c.csrf = csrfToken("anon");
    const req = c.request("POST", "auth/login", { email: u.email, password: u.password });
    const { dispatch } = await import("@/server/http");
    const res = await dispatch(req, "auth/login", ROUTES, t.db);
    const set = res.headers.getSetCookie().join("\n");
    expect(set).toMatch(/^mm_m=[A-Za-z0-9_-]{20,}; Path=\/studio-test-path-x7; HttpOnly; SameSite=Strict; Max-Age=600$/m);
  });

  it("wrong password and unknown email give the same generic answer", async () => {
    const u = await makeUser(t.db, "editor", "generic@example.com");
    const c = new AdminClient(t.db);
    c.csrf = csrfToken("anon");
    const wrong = await c.call("POST", "auth/login", { email: u.email, password: "not-the-password-123" });
    const unknown = await c.call("POST", "auth/login", { email: "nobody@example.com", password: "not-the-password-123" });
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.body.title).toBe(MSG.invalidPassword);
    expect(unknown.body.title).toBe(MSG.invalidPassword);
  });

  it("a wrong authenticator code is refused with its own message, and five end the attempt", async () => {
    const u = await makeUser(t.db, "editor", "badcode@example.com");
    const c = new AdminClient(t.db);
    c.csrf = csrfToken("anon");
    await c.call("POST", "auth/login", { email: u.email, password: u.password });
    for (let i = 0; i < 4; i++) {
      const r = await c.call("POST", "auth/code", { code: "000000" });
      expect(r.status).toBe(401);
      expect(r.body.title).toBe(MSG.invalidCode);
    }
    const last = await c.call("POST", "auth/code", { code: "000000" });
    expect(last.body.restart).toBe(true);
    expect(c.cookies.has("mm_m")).toBe(false);
  });

  it("a backup code works once", async () => {
    const u = await makeUser(t.db, "editor", "backup@example.com");
    const first = await new AdminClient(t.db).signIn(u.email, u.password);
    const code = first.backupCodes![0];
    const c = new AdminClient(t.db);
    c.csrf = csrfToken("anon");
    await c.call("POST", "auth/login", { email: u.email, password: u.password });
    expect((await c.call("POST", "auth/code", { code })).status).toBe(200);
    const again = new AdminClient(t.db);
    again.csrf = csrfToken("anon");
    await again.call("POST", "auth/login", { email: u.email, password: u.password });
    expect((await again.call("POST", "auth/code", { code })).status).toBe(401);
  });
});

describe("TC-005: login throttling (BR-119)", () => {
  it("the 6th wrong password within 15 minutes is throttled, Owners are alerted, the text stays generic", async () => {
    await makeUser(t.db, "owner", "alerted-owner@example.com");
    const u = await makeUser(t.db, "editor", "target@example.com");
    const c = new AdminClient(t.db, "10.9.9.9");
    c.csrf = csrfToken("anon");
    const statuses: number[] = [];
    const titles = new Set<string>();
    for (let i = 0; i < 6; i++) {
      const r = await c.call("POST", "auth/login", { email: u.email, password: `wrong-password-${i}-xx` });
      statuses.push(r.status);
      titles.add(String(r.body.title));
    }
    expect(statuses.slice(0, 4)).toEqual([401, 401, 401, 401]);
    expect(statuses[5]).toBe(429);
    expect([...titles].sort()).toEqual([MSG.invalidPassword, MSG.throttled].sort());
    // Even the right password is refused while locked.
    expect((await c.call("POST", "auth/login", { email: u.email, password: u.password })).status).toBe(429);
    const alerts = await outbox("security_alert", "alerted-owner@example.com");
    expect(alerts.length).toBeGreaterThanOrEqual(1);
    expect(await auditCount("auth.lockout")).toBeGreaterThanOrEqual(1);
  }, 30_000);
});

describe("TC-006: signing out ends the session for good", () => {
  it("replaying the old cookie after sign-out gets 401", async () => {
    const { client } = await signedIn(t.db, "editor", "replay@example.com");
    const cookie = client.cookies.get("mm_s")!;
    expect((await client.call("POST", "auth/logout")).status).toBe(200);
    const replay = new AdminClient(t.db);
    replay.cookies.set("mm_s", cookie);
    expect((await replay.call("GET", "content")).status).toBe(401);
  });

  it("30 idle minutes end a session (BR-118)", async () => {
    const { client, id } = await signedIn(t.db, "editor", "idle@example.com");
    expect((await client.call("GET", "content")).status).toBe(200);
    await t.db.update(s.admin_sessions).set({ updatedAt: new Date(Date.now() - 31 * 60_000) }).where(eq(s.admin_sessions.userId, id));
    expect((await client.call("GET", "content")).status).toBe(401);
  });

  it("disabling an admin ends their sessions at once", async () => {
    const owner = await signedIn(t.db, "owner", "disabler@example.com");
    const ed = await signedIn(t.db, "editor", "disabled@example.com");
    expect((await owner.client.call("POST", `users/${ed.id}/disable`)).status).toBe(200);
    expect((await ed.client.call("GET", "content")).status).toBe(401);
  });
});

describe("TC-007: CSRF", () => {
  it("a change without, or with a wrong, CSRF token, or from another origin, is refused and changes nothing", async () => {
    const { client } = await signedIn(t.db, "editor", "csrf@example.com");
    const before = Number((await t.db.select({ n: count() }).from(s.faqs))[0].n);
    const form = { question: "Is this forged?", answer: "It should not be saved." };
    const good = client.csrf;
    client.csrf = null;
    expect((await client.call("POST", "content/faqs", { form })).status).toBe(403);
    client.csrf = `${good!.split(".")[0]}.forged`;
    expect((await client.call("POST", "content/faqs", { form })).status).toBe(403);
    client.csrf = csrfToken("some-other-session");
    expect((await client.call("POST", "content/faqs", { form })).status).toBe(403);
    client.csrf = good;
    expect((await client.call("POST", "content/faqs", { form }, { origin: "https://evil.example" })).status).toBe(403);
    expect(Number((await t.db.select({ n: count() }).from(s.faqs))[0].n)).toBe(before);
    expect((await client.call("POST", "content/faqs", { form })).status).toBe(201);
  });

  it("only JSON bodies are accepted", async () => {
    const { client } = await signedIn(t.db, "editor", "json@example.com");
    const r = await client.call("POST", "content/faqs", undefined, { "content-type": "text/plain" });
    expect([400, 415, 422]).toContain(r.status);
  });
});

describe("TC-004: role checks (SEC-105)", () => {
  it("an Editor gets 403 from admin users, purge, audit log and outbox, and each refusal is recorded", async () => {
    const { client } = await signedIn(t.db, "editor", "editor-rbac@example.com");
    const before = await auditCount("authz.denied");
    const calls: [string, string, unknown?][] = [
      ["GET", "users"], ["POST", "users", { name: "X", email: "x@example.com", role: "owner" }],
      ["POST", "users/abc/role", { role: "owner" }], ["POST", "users/abc/disable"], ["POST", "users/abc/reset-2fa"],
      ["DELETE", "content/faqs/1", { confirm: "x" }], ["DELETE", "media/00000000-0000-4000-8000-000000000001", { confirm: "x" }],
      ["GET", "audit"], ["GET", "audit/export"], ["GET", "outbox"],
      ["GET", "content/chapters"], ["PATCH", "content/settings/contact", { form: {} }],
    ];
    for (const [method, path, body] of calls) {
      const r = await client.call(method, path, body);
      expect.soft(r.status, `${method} ${path}`).toBe(403);
    }
    expect(await auditCount("authz.denied")).toBe(before + calls.length);
  });

  it("an Owner may do all of these", async () => {
    const { client } = await signedIn(t.db, "owner", "owner-rbac@example.com");
    for (const path of ["users", "audit", "outbox", "content/chapters"]) expect((await client.call("GET", path)).status, path).toBe(200);
    const csv = await client.call("GET", "audit/export");
    expect(csv.headers.get("content-type")).toMatch(/text\/csv/);
    expect(csv.text.split("\r\n")[0]).toBe("id,at,actor_email,actor_user_id,ip,action,target_type,target_id,details,user_agent");
  });
});

describe("invitations, password reset and the last Owner", () => {
  it("an invited admin sets a strong password from the link, then signs in with an authenticator", async () => {
    const owner = await signedIn(t.db, "owner", "inviter@example.com");
    const r = await owner.client.call<{ id: string }>("POST", "users", { name: "New Editor", email: "New.Editor@Example.com", role: "editor" });
    expect(r.status).toBe(201);
    const [mail] = await outbox("invite", "new.editor@example.com");
    const { listOutbox } = await import("@/server/outbox");
    const body = (await listOutbox(t.db)).find((m) => m.id === mail.id)!.body!;
    const token = /\/invite\/([A-Za-z0-9_-]+)/.exec(body)![1];
    expect(body).toContain("http://localhost:4403/studio-test-path-x7/invite/");
    const anon = new AdminClient(t.db);
    anon.csrf = csrfToken("anon");
    const weak = await anon.call("POST", "auth/invite/accept", { token, password: "aaaaaaaaaaaaaaaa" });
    expect(weak.status).toBe(422);
    const pw = testPassword();
    expect((await anon.call("POST", "auth/invite/accept", { token, password: pw })).status).toBe(200);
    expect((await anon.call("POST", "auth/invite/accept", { token, password: pw })).status).toBe(400);
    const c = await new AdminClient(t.db).signIn("new.editor@example.com", pw);
    expect(c.backupCodes).toHaveLength(10);
  });

  it("password reset answers the same for unknown emails, and a reset ends every session", async () => {
    const u = await signedIn(t.db, "editor", "forgetful@example.com");
    const anon = new AdminClient(t.db);
    anon.csrf = csrfToken("anon");
    const a = await anon.call("POST", "auth/reset", { email: "forgetful@example.com" });
    const b = await anon.call("POST", "auth/reset", { email: "stranger@example.com" });
    expect([a.status, b.status]).toEqual([202, 202]);
    expect(a.text).toBe(b.text);
    expect(await outbox("password_reset", "stranger@example.com")).toHaveLength(0);
    const { listOutbox } = await import("@/server/outbox");
    const mail = (await listOutbox(t.db)).find((m) => m.kind === "password_reset" && m.to === "forgetful@example.com")!;
    const token = /\/reset\/([A-Za-z0-9_-]+)/.exec(mail.body!)![1];
    expect((await anon.call("POST", "auth/reset/confirm", { token, password: testPassword() })).status).toBe(200);
    expect((await u.client.call("GET", "content")).status).toBe(401);
  });

  it("the last active Owner can't be demoted or disabled", async () => {
    await t.db.delete(s.admin_users).where(and(eq(s.admin_users.role, "owner"), like(s.admin_users.email, "%@example.com")));
    const only = await signedIn(t.db, "owner", "only-owner@example.com");
    const r1 = await only.client.call("POST", `users/${only.id}/role`, { role: "editor" });
    expect(r1.status).toBe(409);
    const r2 = await only.client.call("POST", `users/${only.id}/disable`);
    expect(r2.status).toBe(409);
    const second = await makeUser(t.db, "owner", "second-owner@example.com");
    expect((await only.client.call("POST", `users/${second.id}/role`, { role: "editor" })).status).toBe(200);
  });

  it("changing your password keeps this session and ends the others", async () => {
    const u = await makeUser(t.db, "editor", "changer@example.com");
    const a = await new AdminClient(t.db).signIn(u.email, u.password);
    const b = await new AdminClient(t.db).signIn(u.email, u.password);
    const next = testPassword();
    expect((await a.call("POST", "auth/password", { current: u.password, next })).status).toBe(200);
    expect((await a.call("GET", "content")).status).toBe(200);
    expect((await b.call("GET", "content")).status).toBe(401);
  });
});
