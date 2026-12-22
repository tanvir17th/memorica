/**
 * Media in the parity suite (Sprint 4).
 *
 * The Next.js build serves its images from Cloudinary and plays videos in
 * Cloudinary's or YouTube's player. To keep the suite hermetic and free, the
 * browser's requests to Cloudinary are answered from the legacy files they
 * were uploaded from (`npm run media:verify` proves Cloudinary serves exactly
 * those bytes), and the players are stubbed. E2E_LIVE_MEDIA=1 loads the real
 * files from Cloudinary instead.
 *
 * Before the first upload (no src/seed/media-manifest.json) a manifest with
 * made-up versions is used, so the Cloudinary code path is tested anyway.
 *
 * The URLs are built here independently of src/data/media.ts, as a spec: if
 * the site built them differently, images would 404 and DOM parity would fail.
 */
import type { BrowserContext } from "@playwright/test";
import path from "node:path";
import { LEGACY_SCRIPTS } from "../../src/components/site/assets";
import { readManifest } from "../../src/seed/media-manifest";
import { fakeManifest } from "../db/fake-manifest";

const real = readManifest();
export const MANIFEST = real ?? fakeManifest();
export const LIVE = process.env.E2E_LIVE_MEDIA === "1";
if (LIVE && !real) throw new Error("E2E_LIVE_MEDIA=1 needs src/seed/media-manifest.json (run npm run media:upload)");

/** Cloudinary image URL used by the pages -> the legacy path it replaces. */
const IMAGE_URLS: Record<string, string> = Object.fromEntries(Object.entries(MANIFEST.images).map(([p, e]) =>
  [`https://res.cloudinary.com/${MANIFEST.cloudName}/image/upload/v${e.version}/${e.publicId}.${e.format}`, p]));

/** Everything DOM parity needs to map the Next.js page back to legacy values (passed into the browser). */
export const MEDIA_EQUIVALENT = {
  cloud: MANIFEST.cloudName,
  images: IMAGE_URLS,
  /** Cloudinary public id -> the Drive id legacy had in data-video */
  players: Object.fromEntries(Object.entries(MANIFEST.videos).map(([drive, v]) => [v.publicId, drive])),
  /** YouTube id -> Drive id */
  youtube: Object.fromEntries(Object.entries(MANIFEST.youtube).map(([drive, yt]) => [yt, drive])),
};
export type MediaEquivalent = typeof MEDIA_EQUIVALENT;

/** site.js has a new cache-busting token (one line changed, see tests/db/assets.test.ts). */
export const SITE_JS_EQUIVALENT: Record<string, string> = {
  [LEGACY_SCRIPTS.find((s) => s.startsWith("assets/js/site.js?v="))!]: "assets/js/site.js?v=e05e963f",
};

export async function routeMedia(context: BrowserContext) {
  if (LIVE) return;
  await context.route("https://res.cloudinary.com/**", (r) => {
    const legacy = IMAGE_URLS[r.request().url()];
    return legacy
      ? r.fulfill({ path: path.resolve("legacy", legacy), contentType: `image/${path.extname(legacy).slice(1)}` })
      : r.fulfill({ status: 404, body: "not in the media manifest" });
  });
  const stub = { body: "<!doctype html><title>player</title>", contentType: "text/html" };
  await context.route("https://player.cloudinary.com/**", (r) => r.fulfill(stub));
  await context.route("https://www.youtube-nocookie.com/**", (r) => r.fulfill(stub));
}
