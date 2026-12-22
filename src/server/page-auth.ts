/**
 * Session checks for admin pages (server components). Unsigned visitors are
 * sent to the sign-in form and see no data (SEC-108); each page checks again,
 * and every API call checks on its own, so no layout is relied upon.
 */
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { readSession, sessionCookieName, type Session } from "./auth/session";
import type { RequestInfo } from "./audit";
import { csrfToken } from "./csrf";
import { adminBase } from "./env";
import { can, type Permission } from "./rbac";

export async function pageSession(): Promise<Session | null> {
  const jar = await cookies();
  const token = jar.get(sessionCookieName())?.value ?? null;
  return token && /^[A-Za-z0-9_-]{20,100}$/.test(token) ? readSession(db, token) : null;
}

export type PageAuth = { session: Session; base: string; csrf: string; allowed: boolean };

/** The signed-in admin, or a redirect to sign-in. `allowed` says whether their role has `permission`. */
export async function requirePage(permission: Permission = "account.self", next?: string): Promise<PageAuth> {
  const base = adminBase();
  const session = await pageSession();
  if (!session) redirect(`${base}/login${next ? `?next=${encodeURIComponent(base + next)}` : ""}`);
  return { session, base, csrf: csrfToken(session.tokenHash), allowed: can(session.user.role, permission) };
}

/** Who is asking, for audit entries made while rendering a page (as requestInfo in http.ts). */
export async function pageRequestInfo(): Promise<RequestInfo> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return { ip: (h.get("x-real-ip")?.trim() || forwarded || "local").slice(0, 64), userAgent: (h.get("user-agent") ?? "").slice(0, 400) };
}
