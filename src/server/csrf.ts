/**
 * CSRF protection for admin requests that change something (SEC-104), on top
 * of SameSite=Strict cookies:
 * - the request must come from the admin's own origin (Origin header, or
 *   Referer when a browser omits Origin);
 * - it must carry an `x-csrf-token` header: an HMAC tied to the session (or,
 *   before sign-in, to the sign-in pages) with a timestamp. A cross-site page
 *   can't read it and can't send custom headers without a CORS preflight,
 *   which the admin never allows.
 */
import { hmac, safeEqual } from "./crypto";

const SIGNED_IN_MAX_AGE_MS = 12 * 60 * 60_000;
const SIGNED_OUT_MAX_AGE_MS = 2 * 60 * 60_000;

/** `bind` is the session's token hash, or "anon" for the sign-in pages. */
export function csrfToken(bind: string, now = Date.now()): string {
  const ts = now.toString(36);
  return `${ts}.${hmac("csrf", `${bind}|${ts}`)}`;
}

export function verifyCsrfToken(token: string | null, bind: string, now = Date.now()): boolean {
  if (!token || token.length > 200) return false;
  const [ts, mac] = token.split(".");
  if (!ts || !mac) return false;
  const issued = parseInt(ts, 36);
  const maxAge = bind === "anon" ? SIGNED_OUT_MAX_AGE_MS : SIGNED_IN_MAX_AGE_MS;
  if (!Number.isFinite(issued) || issued > now + 60_000 || now - issued > maxAge) return false;
  return safeEqual(mac, hmac("csrf", `${bind}|${ts}`));
}

/** The origin the browser used to reach us, from the Host (or proxy) headers. */
export function requestOrigin(req: Request): string {
  const url = new URL(req.url);
  const host = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || req.headers.get("host") || url.host;
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || url.protocol.replace(":", "");
  return `${proto}://${host}`;
}

export function sameOrigin(req: Request): boolean {
  const expected = requestOrigin(req);
  const origin = req.headers.get("origin");
  if (origin) return origin === expected;
  const referer = req.headers.get("referer");
  if (!referer) return false;
  try {
    return new URL(referer).origin === expected;
  } catch {
    return false;
  }
}
