/**
 * Visual parity: screenshots of the legacy site and the Next.js build are
 * compared pixel by pixel at mobile (375), tablet (768) and desktop (1440).
 *
 * - "full page": prefers-reduced-motion, so site.js shows everything at once
 *   (the legacy site's own reduced-motion path); lazy images forced to load.
 * - "first screen": normal motion, after the preloader has finished, i.e. what
 *   a visitor sees on arrival.
 * Playwright's `animations: "disabled"` fast-forwards CSS transitions so both
 * sides are captured in their final state.
 *
 * Two retries: some captures land in a second rendering of small text (a fixed
 * alternative: e.g. the mobile journey full page is then always exactly 3630 px
 * apart; only text lines differ, never images). It happens with and without
 * Cloudinary and predates Sprint 4. How often depends on the machine: about once
 * in 30 runs when idle, but 2–5 captures per run of 48 when it is busy, and then
 * the same capture can flake twice in a row (seen on 2026-12-22 with both the
 * Cloudinary and the local-images build). A real difference fails every attempt;
 * a passed retry is reported as "flaky", so it stays visible.
 */
import { expect, test, type Browser, type BrowserContextOptions } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { routeMedia } from "./media";
import { PAGES, routeCdn, settle, url, VIEWPORTS } from "./sites";

test.describe.configure({ retries: 2 });

/** Allowed share of differing pixels (anti-aliasing noise only). */
const MAX_DIFF_RATIO = 0.0005;

async function shoot(browser: Browser, opts: BrowserContextOptions, target: "legacy" | "next", page: (typeof PAGES)[number], fullPage: boolean) {
  const context = await browser.newContext(opts);
  await routeCdn(context);
  await routeMedia(context);
  const p = await context.newPage();
  await p.goto(url(target, page), { waitUntil: "load" });
  await settle(p, { eagerImages: fullPage });
  if (!fullPage) await p.waitForTimeout(1200); // let the hero caption/reveals start, as a visitor would see
  // The hero slideshow advances every 6.5 s; both sides are captured on slide 1.
  const png = await p.screenshot({ fullPage, animations: "disabled", caret: "hide" });
  await context.close();
  return PNG.sync.read(png);
}

function compare(a: PNG, b: PNG, name: string) {
  expect(`${b.width}x${b.height}`, `${name}: screenshot size`).toBe(`${a.width}x${a.height}`);
  const diff = new PNG({ width: a.width, height: a.height });
  const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.1 });
  const ratio = n / (a.width * a.height);
  if (ratio > MAX_DIFF_RATIO) {
    mkdirSync("test-results/visual", { recursive: true });
    writeFileSync(`test-results/visual/${name}-legacy.png`, PNG.sync.write(a));
    writeFileSync(`test-results/visual/${name}-next.png`, PNG.sync.write(b));
    writeFileSync(`test-results/visual/${name}-diff.png`, PNG.sync.write(diff));
  }
  expect(ratio, `${name}: ${n} differing pixels (see test-results/visual)`).toBeLessThanOrEqual(MAX_DIFF_RATIO);
}

for (const [vp, opts] of Object.entries(VIEWPORTS)) {
  for (const page of PAGES) {
    test(`visual ${vp} full page (reduced motion): ${page.key}`, async ({ browser }) => {
      const o = { ...opts, reducedMotion: "reduce" as const };
      compare(await shoot(browser, o, "legacy", page, true), await shoot(browser, o, "next", page, true), `${vp}-full-${page.key}`);
    });
    test(`visual ${vp} first screen (motion): ${page.key}`, async ({ browser }) => {
      compare(await shoot(browser, opts, "legacy", page, false), await shoot(browser, opts, "next", page, false), `${vp}-first-${page.key}`);
    });
  }
}
