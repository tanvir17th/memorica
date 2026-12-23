/**
 * Sprint 7 (SEC-111): the public site's security headers, and its
 * Content-Security-Policy in a real browser. Every page must run without a
 * single CSP violation while the things that load extra content are used:
 * lazy pictures, the photo lightbox, a reel and a film (player frames), an
 * event drawer (Cloudinary pictures set by site.js) and the contact map. The
 * contact form's request is covered by behaviour.spec.ts (it waits for the
 * response). Next.js production build only: the static site sends none of this.
 */
import { expect, test, type Page } from "@playwright/test";
import { routeMedia } from "./media";
import { NEXT, PAGES, routeCdn } from "./sites";

const EXPECTED: Record<string, string> = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "DENY",
  "permissions-policy": "camera=(), microphone=()",
  "strict-transport-security": "max-age=63072000",
};

test("public pages, files and the 404 page send the security headers, with one CSP", async ({ request }) => {
  const paths = [...PAGES.map((p) => p.next), "/robots.txt", "/sitemap.xml", "/assets/css/site.css?v=e05e963f", "/assets/brand/logo.png"];
  for (const path of paths) {
    const r = await request.get(`${NEXT}${path}`);
    expect(r.status(), path).toBe(path === "/no-such-page" ? 404 : 200);
    const h = r.headers();
    for (const [k, v] of Object.entries(EXPECTED)) expect(h[k], `${path}: ${k}`).toBe(v);
    expect(r.headersArray().filter((x) => x.name.toLowerCase() === "content-security-policy"), `${path}: one CSP`).toHaveLength(1);
    const csp = h["content-security-policy"];
    expect(csp, path).toContain("default-src 'self'; script-src 'self' 'sha256-");
    expect(csp, path).toMatch(/script-src 'self' 'sha256-[A-Za-z0-9+/]{43}=';/);
    expect(csp, path).toContain("connect-src 'self';");
    expect(csp, path).toContain("frame-ancestors 'none'");
    expect(csp, path).not.toMatch(/unsafe-eval|\*/);
  }
});

test("the admin keeps its own CSP (with a nonce), not the public one", async ({ request }) => {
  const r = await request.get(`${NEXT}/studio-test-path-x7/login`);
  expect(r.status()).toBe(200);
  const csps = r.headersArray().filter((x) => x.name.toLowerCase() === "content-security-policy");
  expect(csps).toHaveLength(1);
  expect(csps[0].value).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
});

/** Records every CSP violation the page's document reports. */
async function recordViolations(page: Page) {
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __csp: string[] }).__csp = seen;
    document.addEventListener("securitypolicyviolation", (e) => seen.push(`${e.effectiveDirective} ${e.blockedURI}`));
  });
}

test("the recorder does catch a violation (so the checks below can fail)", async ({ page }) => {
  await recordViolations(page);
  await page.goto(`${NEXT}/no-such-page`);
  await page.evaluate(() => {
    const img = document.createElement("img");
    img.src = "https://example.org/not-allowed.png";
    document.body.append(img);
  });
  await expect.poll(() => page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual(["img-src https://example.org/not-allowed.png"]);
});

for (const p of PAGES) {
  test(`no CSP violations: ${p.key}`, async ({ page, context }) => {
    await routeCdn(context);
    await routeMedia(context);
    // Frames from Google (map, Drive films) are answered locally: the browser checks the CSP before asking.
    for (const host of ["https://www.google.com/**", "https://drive.google.com/**"]) {
      await context.route(host, (r) => r.fulfill({ body: "<html></html>", contentType: "text/html" }));
    }
    await recordViolations(page);
    const r = await page.goto(`${NEXT}${p.next}`);
    expect(r?.status()).toBe(p.key === "404" ? 404 : 200);
    await page.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 15_000 });
    // Every lazy picture and frame starts loading now.
    await page.evaluate(() => document.querySelectorAll("[loading=lazy]").forEach((e) => e.setAttribute("loading", "eager")));

    if (p.key === "gallery") {
      await page.locator(".m-item").first().click();
      await expect(page.locator("[data-modal-stage] img")).toHaveCount(1);
      await page.keyboard.press("Escape");
      await page.locator('[data-tab="reels"]').click();
      await page.locator(".reel").first().click();
      await expect(page.locator("[data-modal-stage] iframe")).toHaveCount(1);
      await page.keyboard.press("Escape");
      await page.locator('[data-tab="videos"]').click();
      await page.locator(".video-card").first().click();
      await expect(page.locator("[data-modal-stage] iframe")).toHaveCount(1);
      await page.keyboard.press("Escape");
    }
    if (p.key === "events") {
      await page.locator('[data-sub="wedding|Mehendi"]').click();
      await expect(page.locator("[data-drawer]")).toHaveClass(/is-open/);
      await page.evaluate(() => Promise.all([...document.querySelectorAll<HTMLImageElement>("[data-drawer] img")].map((i) => (i.complete ? null : new Promise((ok) => { i.onload = i.onerror = ok; })))));
    }
    if (p.key === "contact") {
      const map = page.locator("iframe");
      await expect(map).toHaveCount(1);
      await map.scrollIntoViewIfNeeded();
      await expect.poll(() => page.frames().some((f) => f.url().startsWith("https://www.google.com/maps"))).toBe(true);
    }
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual([]);
  });
}
