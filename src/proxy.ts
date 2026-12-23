/**
 * The hidden admin address (FR-101, SEC-101, SEC-107, SEC-108, SEC-111).
 *
 * The admin is built as /studio/… (App Router) and is reachable only as
 * /<ADMIN_PATH>/…, which this proxy rewrites; preview links are
 * /preview/<signed token>. Asking for /studio… or /studio-preview… directly
 * gives the site's normal 404, so the internal names reveal nothing. Every
 * admin and preview response gets:
 * - X-Robots-Tag: noindex, nofollow and Cache-Control: no-store;
 * - a Content-Security-Policy with a fresh nonce (Next adds it to its own
 *   scripts), frame-ancestors 'none', nosniff and a strict referrer policy.
 *
 * Unknown addresses: since the App Router exists, Next's own 404 handling
 * would show its built-in page, so every address that isn't a page, an asset
 * or the admin is rewritten to the site's 404 page (src/pages/not-found.tsx)
 * with status 404, as before.
 *
 * The matcher leaves out "/", the public pages, /assets/, /robots.txt,
 * /sitemap.xml (Sprint 7) and Next's files: they never pass through here, so
 * they are served at no extra cost. Any other public address added later must
 * be added to the matcher's exceptions too.
 */
import { NextResponse, type NextRequest } from "next/server";
import { isAdminRoute } from "@/admin/routes";
import { previewTokenId } from "@/server/preview-token";
import { publicHeaders } from "@/server/public-headers";

export const config = {
  matcher: ["/((?!_next/|_vercel/|__nextjs|assets/|(?:about|services|events|gallery|journey|contact)\\.html$|(?:robots\\.txt|sitemap\\.xml)$).+)"],
};

const ADMIN_PATH_RE = /^[a-z0-9][a-z0-9-]{10,62}[a-z0-9]$/;
/** The only API addresses outside the admin. */
const PUBLIC_API = new Set(["/api/revalidate", "/api/contact"]);

/** The public pages' security headers (SEC-111), for the 404 page; next.config.ts sends them for the rest. */
const PUBLIC_HEADERS = publicHeaders(process.env.NODE_ENV === "production");

/** The site's own 404 page, with status 404. */
function notFound(request: NextRequest) {
  const response = NextResponse.rewrite(new URL("/not-found", request.url), { status: 404 });
  for (const h of PUBLIC_HEADERS) response.headers.set(h.key, h.value);
  return response;
}

function origin(value: string | undefined, fallback: string): string {
  try {
    return value ? new URL(value).origin : fallback;
  } catch {
    return fallback;
  }
}

function csp(nonce: string, dev: boolean): string {
  const upload = origin(process.env.CLOUDINARY_UPLOAD_URL, "https://api.cloudinary.com");
  const delivery = origin(process.env.CLOUDINARY_DELIVERY_URL, "https://res.cloudinary.com");
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    `img-src 'self' data: blob: ${delivery} https://i.ytimg.com`,
    "font-src 'self' https://fonts.gstatic.com",
    `connect-src 'self' ${upload}`,
    `media-src 'self' blob: ${delivery}`,
    "frame-src https://player.cloudinary.com https://www.youtube-nocookie.com https://drive.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

function harden(response: NextResponse, policy: string, referrer: string) {
  response.headers.set("content-security-policy", policy);
  response.headers.set("x-robots-tag", "noindex, nofollow");
  response.headers.set("cache-control", "no-store, max-age=0");
  response.headers.set("x-content-type-options", "nosniff");
  response.headers.set("referrer-policy", referrer);
  response.headers.set("x-frame-options", "DENY");
  response.headers.set("permissions-policy", "camera=(), microphone=(), geolocation=()");
  if (process.env.NODE_ENV === "production") response.headers.set("strict-transport-security", "max-age=63072000");
  return response;
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const first = pathname.split("/")[1] ?? "";

  // Preview links (FR-131, SEC-119) are public, signed and expiring, and sit
  // outside the admin address so sharing one doesn't reveal it. Forged ones
  // are turned away here, before anything is looked up.
  if (first === "preview") {
    const token = /^\/preview\/([A-Za-z0-9_-]{20,200})$/.exec(pathname);
    if (!token || !previewTokenId(token[1])) return notFound(request);
    const response = NextResponse.rewrite(new URL(`/studio-preview/${token[1]}${search}`, request.url));
    return harden(response, "frame-ancestors 'none'", "no-referrer");
  }

  const adminPath = process.env.ADMIN_PATH?.trim() ?? "";
  if (!ADMIN_PATH_RE.test(adminPath) || first !== adminPath) {
    // The page refresh endpoint (called by the admin) and the contact form's backend
    // (Sprint 6); everything else here is unknown, including /studio…,
    // /studio-preview… and /not-found itself.
    return PUBLIC_API.has(pathname) ? NextResponse.next() : notFound(request);
  }

  const rest = pathname.slice(adminPath.length + 1); // "" or "/…"
  if (!isAdminRoute(rest)) return notFound(request);

  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64");
  const policy = csp(nonce, process.env.NODE_ENV === "development");
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", policy);
  return harden(NextResponse.rewrite(new URL(`/studio${rest}${search}`, request.url), { request: { headers } }), policy, "same-origin");
}
