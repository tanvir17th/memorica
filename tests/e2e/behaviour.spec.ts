/**
 * Behaviour parity: every check runs against the legacy site AND the Next.js
 * build with identical assertions, so "works the same" means the same code
 * paths in site.js fire on both.
 */
import { expect, test, type Page } from "@playwright/test";
import { routeMedia } from "./media";
import { routeCdn, TARGETS, VIEWPORTS } from "./sites";

const ready = (p: Page) => p.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 15_000 });
/** Wait until Lenis has finished easing (scrollY stable for 300 ms). */
const settleScroll = (p: Page) =>
  p.waitForFunction(() => new Promise<boolean>((res) => {
    const y = window.scrollY;
    setTimeout(() => res(window.scrollY === y), 300);
  }), null, { timeout: 10_000 });
const home = (base: string) => (base.endsWith("4401") ? `${base}/index.html` : `${base}/`);

for (const t of TARGETS) {
  test.describe(`${t.name}`, () => {
    test.use(VIEWPORTS.desktop);
    test.beforeEach(async ({ context }) => { await routeCdn(context); await routeMedia(context); });

    test("first visit: preloader holds ≥ 2.3 s, then lifts and marks the visit", async ({ page }) => {
      const t0 = Date.now();
      await page.goto(home(t.base));
      await expect(page.locator(".preloader")).toBeVisible();
      await expect(page.locator(".preloader")).toHaveClass(/is-done/, { timeout: 8_000 });
      await ready(page);
      expect(Date.now() - t0).toBeGreaterThanOrEqual(2300);
      expect(await page.evaluate(() => sessionStorage.getItem("mm-visited"))).toBe("1");
    });

    test("libraries load and smooth scrolling starts", async ({ page }) => {
      await page.goto(home(t.base));
      await ready(page);
      expect(await page.evaluate(() => [typeof window.gsap, typeof window.ScrollTrigger, typeof window.Lenis])).toEqual(["object", "function", "function"]);
      await expect(page.locator("html")).toHaveClass(/lenis/);
      expect(await page.locator("[data-split].split .w").count()).toBeGreaterThan(10);
    });

    test("return visit: no preloader, curtain lifts; nav link covers and navigates", async ({ page }) => {
      await page.goto(home(t.base));
      await ready(page);
      await page.goto(`${t.base}/about.html`);
      await expect(page.locator("html")).toHaveClass(/visited/);
      await ready(page);
      await expect(page.locator(".page-curtain")).toHaveClass(/is-idle/, { timeout: 3_000 });
      await page.locator('.nav a[data-nav="events"]').click();
      await expect(page.locator(".page-curtain")).toHaveClass(/is-covering/);
      await page.waitForURL(/events\.html$/);
      await expect(page.locator('.nav a[aria-current="page"]')).toHaveAttribute("data-nav", "events");
    });

    test("header hides on scroll down and shows on scroll up", async ({ page }) => {
      await page.goto(`${t.base}/services.html`);
      await ready(page);
      await page.mouse.wheel(0, 1600);
      await expect(page.locator("[data-header]")).toHaveClass(/is-hidden/);
      await settleScroll(page);
      await page.mouse.wheel(0, -400);
      await expect(page.locator("[data-header]")).not.toHaveClass(/is-hidden/);
    });

    test("home: counters count up, reviews slider advances", async ({ page }) => {
      await page.goto(home(t.base));
      await ready(page);
      await expect(page.locator(".stats .stat-num").first()).toHaveText("25+", { timeout: 6_000 });
      await page.locator("#reviews").scrollIntoViewIfNeeded();
      await page.locator("[data-review-next]").click();
      await expect(page.locator("[data-review-num]")).toHaveText("02");
      await expect(page.locator("article.review").nth(1)).toHaveClass(/is-active/);
    });

    test("events: sub-event chip opens the drawer with its details and booking link", async ({ page }) => {
      await page.goto(`${t.base}/events.html`);
      await ready(page);
      await page.locator('[data-sub="wedding|Mehendi"]').click();
      const drawer = page.locator("[data-drawer]");
      await expect(drawer).toHaveClass(/is-open/);
      await expect(drawer.locator("[data-d-title]")).toHaveText("Mehendi");
      await expect(drawer.locator("[data-d-kicker]")).toHaveText("Chapter 01 · Wedding");
      await expect(drawer.locator("[data-d-points] li")).toHaveCount(4);
      await expect(drawer.locator("[data-d-cta]")).toHaveAttribute("href", "contact.html?event=Wedding&sub=Mehendi");
      await page.keyboard.press("Escape");
      await expect(drawer).not.toHaveClass(/is-open/);
    });

    test("services: accordion row opens", async ({ page }) => {
      await page.goto(`${t.base}/services.html`);
      await ready(page);
      const row = page.locator("#social .svc-row").first();
      await row.locator("[data-acc-head]").click();
      await expect(row).toHaveClass(/is-open/);
      await expect(row.locator("[data-acc-head]")).toHaveAttribute("aria-expanded", "true");
    });

    test("gallery: filter, tabs, image lightbox and video player", async ({ page }) => {
      await page.goto(`${t.base}/gallery.html`);
      await ready(page);
      await page.locator('[data-filter="holud"]').click();
      const visible = await page.locator(".m-item:not(.is-hidden)").evaluateAll((els) => els.map((e) => e.getAttribute("data-cat")));
      expect(visible.length).toBeGreaterThan(0);
      expect(visible.every((c) => c?.split(" ").includes("holud"))).toBe(true);

      await page.locator(".m-item:not(.is-hidden)").first().click();
      await expect(page.locator("[data-modal]")).toBeVisible();
      await expect(page.locator("[data-modal-stage] img")).toHaveCount(1);
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("Escape");
      await expect(page.locator("[data-modal]")).toBeHidden();

      await page.locator('[data-tab="reels"]').click();
      await expect(page.locator('[data-panel="reels"]')).toBeVisible();
      await page.route("https://drive.google.com/**", (r) => r.fulfill({ body: "<html></html>", contentType: "text/html" }));
      await page.locator(".reel").first().click();
      // Sprint 4: the same lightbox iframe; legacy plays Drive, the new site Cloudinary's player
      const player = t.name === "legacy" ? /^https:\/\/drive\.google\.com\/file\/d\/.+\/preview$/ : /^https:\/\/player\.cloudinary\.com\/embed\/\?cloud_name=/;
      await expect(page.locator("[data-modal-stage] iframe")).toHaveAttribute("src", player);
      await expect(page.locator("[data-modal-stage] iframe")).toHaveAttribute("allow", "autoplay; fullscreen");
      await expect(page.locator("[data-modal-stage] iframe")).toHaveClass(/vertical/);
    });

    test("contact: prefill from link, validation, success", async ({ page }) => {
      // Legacy posts to FormSubmit (stubbed here); since Sprint 6 the new site posts to its own
      // backend, which really stores the request in the test database (no email is sent in tests).
      let payload: Record<string, string> | null = null;
      if (t.name === "legacy") {
        await page.route("https://formsubmit.co/**", async (r) => {
          payload = r.request().postDataJSON();
          await r.fulfill({ json: { success: "true" } });
        });
      }
      const answered = t.name === "next" ? page.waitForResponse((r) => r.url() === `${t.base}/api/contact` && r.request().method() === "POST") : null;
      await page.goto(`${t.base}/contact.html?event=Wedding&sub=Mehendi`);
      await ready(page);
      await expect(page.locator("#f-type")).toHaveValue("Wedding");
      await expect(page.locator("#f-msg")).toHaveValue(/I’m interested in: Mehendi/);

      await page.locator("#f-msg").fill("");
      await page.locator('[data-contact-form] button[type="submit"]').click();
      await expect(page.locator(".field .err").first()).toHaveText("This field is required.");

      await page.locator("#f-name").fill("Test Person");
      await page.locator("#f-email").fill("test@example.com");
      await page.locator("#f-msg").fill("Hello");
      await page.locator('[data-contact-form] button[type="submit"]').click();
      await expect(page.locator(".form-card")).toHaveClass(/is-sent/);
      if (t.name === "legacy") {
        expect(payload!["Event type"]).toBe("Wedding");
        expect(payload!.Email).toBe("test@example.com");
      } else {
        const res = await answered!;
        expect(res.status()).toBe(200);
        expect(await res.json()).toEqual({ success: true });
        const sent = res.request().postDataJSON();
        expect(Object.keys(sent).sort()).toEqual(["_honey", "date", "email", "eventType", "guests", "message", "name", "phone", "sourceUrl", "sub", "time"]);
        expect(sent).toMatchObject({ name: "Test Person", email: "test@example.com", eventType: "Wedding", message: "Hello", sub: "Mehendi", _honey: "" });
        expect(sent.sourceUrl).toBe(`${t.base}/contact.html?event=Wedding&sub=Mehendi`);
      }
    });

    test("contact: delivery failure shows the email fallback", async ({ page }) => {
      if (t.name === "legacy") await page.route("https://formsubmit.co/**", (r) => r.fulfill({ status: 500, json: { success: "false" } }));
      else await page.route(`${t.base}/api/contact`, (r) => r.fulfill({ status: 503, json: { success: false, error: "unavailable" } }));
      await page.goto(`${t.base}/contact.html`);
      await ready(page);
      await page.locator("#f-name").fill("Test Person");
      await page.locator("#f-email").fill("test@example.com");
      await page.locator("#f-type").selectOption("Other");
      await page.locator("#f-msg").fill("Hello");
      await page.locator('[data-contact-form] button[type="submit"]').click();
      await expect(page.locator("[data-form-error]")).toBeVisible();
      await expect(page.locator("[data-form-error] a")).toHaveAttribute("href", /^mailto:hello@memorica\.events/);
    });

    test("unknown URL: 404 status and the legacy not-found page", async ({ page }) => {
      const r = await page.goto(`${t.base}/some/missing/page`);
      expect(r?.status()).toBe(404);
      await expect(page.locator("body")).toHaveClass(/(^| )page-404( |$)/);
      await ready(page);
      await expect(page.locator(".preloader-logo")).toHaveJSProperty("complete", true);
    });
  });

  test.describe(`${t.name} mobile`, () => {
    test.use(VIEWPORTS.mobile);
    test.beforeEach(async ({ context }) => { await routeCdn(context); await routeMedia(context); });

    test("menu opens and closes", async ({ page }) => {
      await page.goto(home(t.base));
      await ready(page);
      await page.locator("[data-menu-toggle]").click();
      await expect(page.locator("body")).toHaveClass(/menu-open/);
      await expect(page.locator("[data-menu-toggle]")).toHaveAttribute("aria-expanded", "true");
      await page.locator("[data-menu-toggle]").click();
      await expect(page.locator("body")).not.toHaveClass(/menu-open/);
    });

    test("highlights fall back to native horizontal scroll on touch", async ({ page }) => {
      await page.goto(home(t.base));
      await ready(page);
      await expect(page.locator("[data-hscroll]")).toHaveClass(/native/);
    });
  });
}

test("/index.html redirects permanently to /", async ({ request }) => {
  const r = await request.get("http://127.0.0.1:4402/index.html", { maxRedirects: 0 });
  expect(r.status()).toBe(301);
  expect(r.headers().location).toBe("/");
});

declare global {
  interface Window { gsap: unknown; ScrollTrigger: unknown; Lenis: unknown }
}
