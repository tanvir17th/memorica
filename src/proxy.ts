import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_INTERNAL_SEGMENT, SESSION_COOKIE } from "@/lib/admin/paths";
import { adminEnv } from "@/lib/env";
import { CONTENT_SECURITY_POLICY } from "@/lib/security-headers";

/**
 * Hidden admin portal (FR-10, D-16).
 *  - /<ADMIN_PATH>/...  → rewritten to the internal admin route, with no-index / no-cache /
 *    no-referrer headers so the path never reaches crawlers, caches or third-party Referer logs.
 *  - No session cookie at all → a real 307 to the sign-in page. This is only a fast, optimistic
 *    check: every admin page and Server Function still validates the session itself.
 *  - /admin-internal/... requested directly → 404, as if it did not exist.
 * If ADMIN_PATH is missing or invalid, the portal is simply unreachable (fails closed).
 */
const INTERNAL = `/${ADMIN_INTERNAL_SEGMENT}`;

function secretPath(): string | null {
  try {
    return `/${adminEnv().ADMIN_PATH}`;
  } catch {
    return null;
  }
}

const within = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

function privateHeaders(res: NextResponse) {
  res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Content-Security-Policy", CONTENT_SECURITY_POLICY);
  return res;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (within(pathname, INTERNAL)) {
    // Any path with no route renders the site's normal 404.
    return privateHeaders(NextResponse.rewrite(new URL("/__not-found", request.url)));
  }

  const base = secretPath();
  if (base && within(pathname, base)) {
    const signIn = `${base}/login`;
    if (pathname !== signIn && !request.cookies.has(SESSION_COOKIE) && request.method === "GET") {
      return privateHeaders(NextResponse.redirect(new URL(signIn, request.url)));
    }
    const url = request.nextUrl.clone();
    url.pathname = INTERNAL + pathname.slice(base.length);
    return privateHeaders(NextResponse.rewrite(url));
  }

  return NextResponse.next();
}

export const config = {
  // Everything except build assets, image optimisation and files with an extension (public/, icons).
  matcher: ["/((?!_next/static|_next/image|.*\\.[a-zA-Z0-9]+$).*)"],
};
