/**
 * The admin in a real browser against a production build (Sprint 5):
 * TC-001 (HTTP crawl), TC-002, TC-006, TC-008, TC-010-style publishing of a
 * question, TC-013 (keyboard reorder), TC-030 (preview link) and the CSP
 * nonce; Sprint 6: a contact request in Requests and the Outbox. One
 * Owner's working session, test by test, in order.
 */
import { expect, test, type APIRequestContext, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { base32Decode, stepAt, totpCode } from "../../src/server/auth/totp";
import { ADMIN, ADMIN_PATH, ORIGIN, OWNER, PUBLIC_PAGES } from "./fixtures";

test.describe.configure({ mode: "serial" });

let context: BrowserContext;
let page: Page;

test.beforeAll(async ({ browser }) => {
  context = await browser.newContext();
  page = await context.newPage();
});
test.afterAll(async () => {
  await context?.close();
});

const QUESTION = "Do you cover destination weddings in Sylhet?";
const QUESTION_2 = "Do you also cover destination weddings in Sylhet and Cox’s Bazar?";
const ANSWER = "Yes. We travel anywhere in Bangladesh; travel and stay are quoted separately.";
const ANSWER_PREVIEW = "Yes, and the travel is included for weddings booked before March.";

async function publicHome(request: APIRequestContext) {
  const r = await request.get(`${ORIGIN}/`, { headers: { "cache-control": "no-cache" } });
  expect(r.status()).toBe(200);
  return r.text();
}

/** The questions on the public home page, in order (without the "01", "02"… the page puts before each). */
async function publicQuestions(browser: Browser) {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const p = await ctx.newPage();
  await p.goto(`${ORIGIN}/`);
  const list = (await p.locator(".faq-q").allTextContents()).map((t) => t.replace(/\s+/g, " ").trim().replace(/^\d{2}/, ""));
  await ctx.close();
  return list;
}

test("TC-001: no public page, nor the 404 page, names the admin or signing in", async ({ request }) => {
  for (const path of [...PUBLIC_PAGES, "/no-such-page.html"]) {
    const r = await request.get(`${ORIGIN}${path}`);
    expect(r.status(), path).toBe(path.startsWith("/no-such") ? 404 : 200);
    const html = await r.text();
    expect(html.includes(ADMIN_PATH), path).toBe(false);
    expect(/\b(admin|login|log in|sign in)\b/i.exec(html)?.[0] ?? null, path).toBeNull();
    expect(html, path).not.toContain("/_next/static");
  }
  for (const path of ["/robots.txt", "/sitemap.xml"]) expect((await request.get(`${ORIGIN}${path}`)).status(), `${path} arrives in Sprint 7`).toBe(404);
});

test("TC-002 / TC-008: without a session the admin shows only the sign-in form, never cached or indexed", async ({ request }) => {
  const redirect = await request.get(`${ADMIN}/content/faqs`, { maxRedirects: 0 });
  expect(redirect.status()).toBe(307);
  expect(redirect.headers()["location"]).toBe(`/${ADMIN_PATH}/login?next=%2F${ADMIN_PATH}%2Fcontent%2Ffaqs`);

  const login = await page.goto(`${ADMIN}/content/faqs`);
  expect(page.url()).toContain(`/${ADMIN_PATH}/login?next=`);
  expect(login?.status()).toBe(200);
  const headers = login!.headers();
  expect(headers["x-robots-tag"]).toBe("noindex, nofollow");
  expect(headers["cache-control"]).toContain("no-store");
  expect(headers["x-frame-options"]).toBe("DENY");
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
  const source = await page.content();
  for (const secret of [OWNER.email, "Frequently", "editor@example.com"]) expect(source, secret).not.toContain(secret);

  const api = await request.get(`${ADMIN}/api/content`);
  expect(api.status()).toBe(401);
  expect(Object.keys(await api.json()).sort()).toEqual(["status", "title", "type"]);
});

test("every admin script carries the request's CSP nonce", async ({ request }) => {
  const r = await request.get(`${ADMIN}/login`);
  const nonce = /'nonce-([^']+)'/.exec(r.headers()["content-security-policy"])![1];
  const html = await r.text();
  const scripts = html.match(/<script\b[^>]*>/g) ?? [];
  expect(scripts.length).toBeGreaterThan(0);
  for (const s of scripts) expect(s).toContain(`nonce="${nonce}"`);
});

test("first sign-in: password, authenticator set-up, backup codes, then the overview", async () => {
  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel("Password").fill("not the password at all");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password." })).toBeVisible();

  await page.getByLabel("Password").fill(OWNER.password);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL(/\/login\/code/);
  await expect(page.getByRole("img", { name: "QR code for your authenticator app" })).toBeVisible();
  const secret = (await page.locator("[data-totp-secret]").textContent())!.replace(/\s/g, "");
  expect(secret).toMatch(/^[A-Z2-7]{32}$/);

  await page.getByLabel("Code from the app").fill("000000");
  await page.getByRole("button", { name: "Turn on and sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "That code didn't work." })).toBeVisible();

  await page.getByLabel("Code from the app").fill(totpCode(base32Decode(secret), stepAt(Date.now())));
  await page.getByRole("button", { name: "Turn on and sign in" }).click();
  await expect(page.getByRole("heading", { name: "Save your backup codes" })).toBeVisible();
  await expect(page.locator("[data-backup-codes] > div")).toHaveCount(10);
  await page.getByRole("link", { name: "I saved them, continue" }).click();
  await page.waitForURL(`${ADMIN}/content/faqs`);
  await expect(page.getByRole("heading", { name: "Questions (FAQ)" })).toBeVisible();

  const cookies = await context.cookies();
  const session = cookies.find((c) => c.name === "__Secure-mm_s");
  expect(session).toMatchObject({ httpOnly: true, secure: true, sameSite: "Strict", path: `/${ADMIN_PATH}` });
});

test("TC-010 for a question: a draft stays off the site until published; edits wait until published", async ({ request }) => {
  await page.getByRole("link", { name: "Add question" }).click();
  await page.getByRole("textbox", { name: "Question", exact: true }).fill(QUESTION);
  await page.getByRole("textbox", { name: "Answer", exact: true }).fill(ANSWER);
  await page.getByRole("button", { name: "Create question" }).click();
  await page.waitForURL(/\/content\/faqs\/\d+\?created=1$/);
  await expect(page.getByRole("status").filter({ hasText: "Created as a draft." })).toBeVisible();
  expect(await publicHome(request)).not.toContain(QUESTION);

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Published. The site shows it now." })).toBeVisible();
  expect(await publicHome(request)).toContain(QUESTION);

  await page.getByRole("textbox", { name: "Question", exact: true }).fill(QUESTION_2);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator(".status-line")).toContainText("with changes not yet published");
  let home = await publicHome(request);
  expect(home).toContain(QUESTION);
  expect(home).not.toContain("Cox’s Bazar");

  await page.getByRole("button", { name: "Publish changes" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Published. The site shows it now." })).toBeVisible();
  home = await publicHome(request);
  expect(home).toContain("Cox’s Bazar");
});

test("TC-030: a preview link shows the saved draft to anyone holding it, never indexed or cached; tampered links 404", async ({ browser, request }) => {
  await page.getByRole("textbox", { name: "Answer", exact: true }).fill(ANSWER_PREVIEW);
  await page.getByRole("button", { name: "Preview link" }).click();
  const href = await page.getByRole("link", { name: "Open" }).getAttribute("href");
  expect(href).toMatch(new RegExp(`^${ORIGIN}/preview/[0-9a-f-]{36}_[A-Za-z0-9_-]{40,}$`));
  expect(href).not.toContain(ADMIN_PATH);

  const outsider = await browser.newContext();
  const p = await outsider.newPage();
  const shown = await p.goto(href!);
  expect(shown?.status()).toBe(200);
  expect(shown?.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  expect(shown?.headers()["cache-control"]).toContain("no-store");
  expect(shown?.headers()["referrer-policy"]).toBe("no-referrer");
  expect(await p.content()).toContain(ANSWER_PREVIEW);
  await expect(p.locator("[data-preview-bar]")).toContainText("Preview, not live");
  expect(await publicHome(request)).not.toContain(ANSWER_PREVIEW);

  const tampered = href!.slice(0, -1) + (href!.endsWith("A") ? "B" : "A");
  const gone = await p.goto(tampered);
  expect(gone?.status()).toBe(404);
  await expect(p.locator("body")).toHaveClass(/page-404/);
  await outsider.close();
});

test("TC-013: reordering questions with the keyboard only; the public order follows", async ({ browser }) => {
  await page.goto(`${ADMIN}/content/faqs`);
  const before = await publicQuestions(browser);
  const at = before.findIndex((q) => q.includes("Cox’s Bazar"));
  expect(at).toBe(before.length - 1);

  await page.getByRole("button", { name: `Move “${QUESTION_2}” up` }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: `moved to position ${before.length - 1} of` })).toBeVisible();
  await page.getByRole("button", { name: "Save order" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Order saved. The site shows it now." })).toBeVisible();

  const after = await publicQuestions(browser);
  expect(after.findIndex((q) => q.includes("Cox’s Bazar"))).toBe(before.length - 2);
  expect([...after].sort()).toEqual([...before].sort());
});

test("Trash takes the question off the site", async ({ request }) => {
  await page.getByRole("link", { name: QUESTION_2 }).click();
  await page.getByRole("button", { name: "Move to Trash" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Moved to Trash." })).toBeVisible();
  expect(await publicHome(request)).not.toContain("Cox’s Bazar");
});

test("Sprint 6: a contact request arrives under Requests; opening marks it read; archive, Outbox, delete", async ({ request }) => {
  const VISITOR = "Nadia Visitor";
  const sent = await request.post(`${ORIGIN}/api/contact`, {
    headers: { origin: ORIGIN, "content-type": "application/json" },
    data: {
      name: VISITOR, email: "nadia@example.com", phone: "+880 1711-000000", eventType: "Other", date: "2027-03-20", guests: "120",
      time: "Flexible", message: "We’d like photos for a gaye holud in March.", sub: "", sourceUrl: `${ORIGIN}/contact.html`, _honey: "",
    },
  });
  expect(sent.status()).toBe(200);
  expect(await sent.json()).toEqual({ success: true });

  await page.goto(`${ADMIN}/requests`);
  await expect(page.getByRole("heading", { name: "Requests", exact: true })).toBeVisible();
  // The count is its own box, so it is read as "Requests 1 new".
  await expect(page.getByRole("link", { name: "Requests 1 new" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("link", { name: VISITOR }).click();
  await page.waitForURL(/\/requests\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: VISITOR })).toBeVisible();
  await expect(page.locator(".badge.read")).toHaveText("Read");
  await expect(page.getByRole("link", { name: "Requests", exact: true })).toBeVisible(); // nothing new any more
  await expect(page.locator("pre.mail")).toHaveText("We’d like photos for a gaye holud in March.");
  await expect(page.getByRole("row", { name: "Estimated guests 120" })).toBeVisible();
  await expect(page.getByText("Not sent: email sending isn’t set up yet")).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Reply by email" })).toHaveAttribute("href", /^mailto:nadia@example\.com\?subject=/);

  await page.getByRole("button", { name: "Archive" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Archived." })).toBeVisible();
  await expect(page.locator(".badge.archived")).toHaveText("Archived");
  await page.goto(`${ADMIN}/requests`);
  await expect(page.getByText("No requests in the inbox.")).toBeVisible();
  await page.getByRole("link", { name: /^Archived/ }).click();
  await expect(page.getByRole("link", { name: VISITOR })).toBeVisible();

  await page.goto(`${ADMIN}/outbox`);
  await expect(page.getByText("Email sending isn’t set up yet")).toBeVisible();
  await expect(page.getByRole("heading", { name: `New booking request — Other — ${VISITOR}` })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Thank you for contacting Memorica" })).toBeVisible();

  await page.goto(`${ADMIN}/requests?view=archived`);
  await page.getByRole("link", { name: VISITOR }).click();
  await page.getByRole("button", { name: "Delete for good…" }).click();
  await page.getByLabel("Type DELETE to confirm").fill("delete");
  await page.getByRole("button", { name: "Delete for good", exact: true }).click();
  await expect(page.getByText("Type DELETE to confirm.")).toBeVisible();
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await page.getByRole("button", { name: "Delete for good", exact: true }).click();
  await page.waitForURL(`${ADMIN}/requests?deleted=1`);
  await expect(page.getByRole("status").filter({ hasText: "The request was deleted." })).toBeVisible();
});

test("TC-006: after signing out, the old session cookie is refused", async ({ request }) => {
  const cookie = (await context.cookies()).filter((c) => c.name.startsWith("__Secure-mm_")).map((c) => `${c.name}=${c.value}`).join("; ");
  expect((await request.get(`${ADMIN}/api/auth/session`, { headers: { cookie } })).status()).toBe(200);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(`${ADMIN}/login`);
  expect((await request.get(`${ADMIN}/api/auth/session`, { headers: { cookie } })).status()).toBe(401);
  expect((await request.get(`${ADMIN}/api/content`, { headers: { cookie } })).status()).toBe(401);
});
