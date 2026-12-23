/**
 * Security headers for the public site (SEC-111, Sprint 7). The admin and
 * preview pages get their own, stricter set in proxy.ts.
 *
 * The Content-Security-Policy allows exactly what the public pages load today:
 * - scripts: the site's own files, plus the one inline script in <head>
 *   (EARLY_SCRIPT), allowed by its SHA-256 hash; the JSON data blocks
 *   (JSON-LD, sub-events) are not run, so they need nothing;
 * - styles: the site's CSS, Google Fonts, and inline style attributes;
 * - pictures: the site, Cloudinary, and one data: image in site.css;
 * - frames: the Google Maps embed (contact) and the lightbox players
 *   (Google Drive, Cloudinary, YouTube without cookies);
 * - connections: the site itself only (the contact form posts to /api/contact).
 * Nobody may frame the site (frame-ancestors 'none', X-Frame-Options DENY).
 *
 * In `next dev` the pages also run Next's development scripts (which need
 * eval), so the policy is only sent by production builds.
 *
 * No path aliases here: next.config.ts imports this file directly.
 */
import { createHash } from "node:crypto";

/** Same as legacy: mark JS and returning visitors before first paint (drives the preloader/curtain CSS). */
export const EARLY_SCRIPT =
  "document.documentElement.classList.add('js');try{if(sessionStorage.getItem('mm-visited'))document.documentElement.classList.add('visited')}catch(e){}";

const hash = (text: string) => `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;

function origin(value: string | undefined, fallback: string): string {
  try {
    return value ? new URL(value).origin : fallback;
  } catch {
    return fallback;
  }
}

export function publicCsp(env: Record<string, string | undefined> = process.env): string {
  // CLOUDINARY_DELIVERY_URL points pictures elsewhere in the admin e2e tests only.
  const media = origin(env.CLOUDINARY_DELIVERY_URL, "https://res.cloudinary.com");
  return [
    "default-src 'self'",
    `script-src 'self' ${hash(EARLY_SCRIPT)}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    `img-src 'self' data: ${media}`,
    "font-src 'self' https://fonts.gstatic.com",
    "connect-src 'self'",
    `media-src 'self' ${media}`,
    "frame-src https://www.google.com https://drive.google.com https://player.cloudinary.com https://www.youtube-nocookie.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}

/** Headers for every public response; the CSP and HSTS only in production builds. */
export function publicHeaders(production: boolean, env: Record<string, string | undefined> = process.env): { key: string; value: string }[] {
  return [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Permissions-Policy", value: "camera=(), microphone=()" },
    ...(production
      ? [
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
          { key: "Content-Security-Policy", value: publicCsp(env) },
        ]
      : []),
  ];
}
