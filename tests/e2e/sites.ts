import type { BrowserContext, BrowserContextOptions, Page } from "@playwright/test";
import path from "node:path";

export const LEGACY = "http://127.0.0.1:4401";
export const NEXT = "http://127.0.0.1:4402";
export const TARGETS = [
  { name: "legacy", base: LEGACY },
  { name: "next", base: NEXT },
] as const;

/** Legacy path -> path on the Next.js site (D-1: same URLs, / for the home page). */
export const PAGES = [
  { key: "index", legacy: "/index.html", next: "/" },
  { key: "events", legacy: "/events.html", next: "/events.html" },
  { key: "services", legacy: "/services.html", next: "/services.html" },
  { key: "gallery", legacy: "/gallery.html", next: "/gallery.html" },
  { key: "journey", legacy: "/journey.html", next: "/journey.html" },
  { key: "about", legacy: "/about.html", next: "/about.html" },
  { key: "contact", legacy: "/contact.html", next: "/contact.html" },
  { key: "404", legacy: "/no-such-page", next: "/no-such-page" },
] as const;

export const url = (target: "legacy" | "next", page: (typeof PAGES)[number]) =>
  target === "legacy" ? LEGACY + page.legacy : NEXT + page.next;

export const VIEWPORTS: Record<string, BrowserContextOptions> = {
  mobile: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  tablet: { viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};

/** The CDN files legacy loads, served locally (byte-identical, verified in Sprint 2) so both sites get the same bytes offline. */
const CDN: Record<string, string> = {
  "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js": "node_modules/gsap/dist/gsap.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js": "node_modules/gsap/dist/ScrollTrigger.min.js",
  "https://cdn.jsdelivr.net/npm/lenis@1.1.13/dist/lenis.min.js": "node_modules/lenis/dist/lenis.min.js",
};
export const VENDOR_EQUIVALENT: Record<string, string> = {
  "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js": "assets/vendor/gsap.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js": "assets/vendor/ScrollTrigger.min.js",
  "https://cdn.jsdelivr.net/npm/lenis@1.1.13/dist/lenis.min.js": "assets/vendor/lenis.min.js",
};

export async function routeCdn(context: BrowserContext) {
  for (const [u, file] of Object.entries(CDN)) {
    await context.route(u, (r) => r.fulfill({ path: path.resolve(file), contentType: "application/javascript" }));
  }
}

/** Waits until the page has fonts, every image decoded, and site.js has fired "ready". */
export async function settle(page: Page, { eagerImages = true } = {}) {
  await page.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 15_000 });
  if (eagerImages) {
    await page.evaluate(() => document.querySelectorAll("img[loading=lazy]").forEach((i) => i.setAttribute("loading", "eager")));
  }
  await page.evaluate(async () => {
    await document.fonts.ready;
    // lazy images outside the viewport never start loading, so only wait for eager ones
    const eager = [...document.images].filter((i) => i.getAttribute("loading") !== "lazy");
    await Promise.all(eager.map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; }))));
  });
}
