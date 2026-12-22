/**
 * The admin API's request handling. Every endpoint is declared in one table
 * (src/server/routes.ts) and goes through `dispatch`, which applies, in order:
 * - unknown path → 404, known path with another method → 405;
 * - for changes (POST/PUT/PATCH/DELETE): same-origin check, JSON body only
 *   (at most 1 MB), and a valid `x-csrf-token` (SEC-104) → otherwise 403;
 * - session check → 401 with no data (SEC-108);
 * - role check from the route's permission → 403, recorded in the audit log;
 * errors come back as RFC 7807 problem+json and are never cached.
 */
import { ZodError } from "zod";
import { audit, type RequestInfo } from "./audit";
import { readCookie, readSession, sessionCookieName, type Session } from "./auth/session";
import { UserError } from "./auth/users";
import { sameOrigin, verifyCsrfToken } from "./csrf";
import type { Database } from "./db";
import { can, type Permission } from "./rbac";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

const NO_STORE = { "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" };

export function json(data: unknown, init: { status?: number; headers?: Record<string, string> | [string, string][] } = {}): Response {
  const headers = new Headers({ "content-type": "application/json; charset=utf-8", ...NO_STORE });
  for (const [k, v] of Array.isArray(init.headers) ? init.headers : Object.entries(init.headers ?? {})) headers.append(k, v);
  return new Response(JSON.stringify(data), { status: init.status ?? 200, headers });
}

export function problem(status: number, title: string, extra: Record<string, unknown> = {}, headers?: [string, string][]): Response {
  const h = new Headers({ "content-type": "application/problem+json; charset=utf-8", ...NO_STORE });
  for (const [k, v] of headers ?? []) h.append(k, v);
  return new Response(JSON.stringify({ type: "about:blank", title, status, ...extra }), { status, headers: h });
}

/** Field errors as { "path.to.field": "message" } (TC-011). */
export function zodFields(e: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of e.issues) {
    const key = issue.path.join(".") || "_";
    out[key] ??= issue.message;
  }
  return out;
}

export function requestInfo(req: Request): RequestInfo {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = (req.headers.get("x-real-ip")?.trim() || forwarded || "local").slice(0, 64);
  return { ip, userAgent: (req.headers.get("user-agent") ?? "").slice(0, 400) };
}

export type Ctx = {
  req: Request;
  url: URL;
  db: Database;
  info: RequestInfo;
  params: Record<string, string>;
  session: Session | null;
  body: unknown;
};
export type SessionCtx = Ctx & { session: Session };

export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type Route =
  | { method: Method; path: string; auth: "public"; handler: (ctx: Ctx) => Promise<Response> }
  | {
      method: Method; path: string; auth: "session";
      /** Required permission; may depend on the path parameters (e.g. the content type). */
      permission: Permission | ((params: Record<string, string>) => Permission);
      handler: (ctx: SessionCtx) => Promise<Response>;
    };

const MAX_BODY = 1_000_000;

function match(pattern: string, path: string): Record<string, string> | null {
  const p = pattern.split("/").filter(Boolean);
  const a = path.split("/").filter(Boolean);
  if (p.length !== a.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(":")) {
      let v: string;
      try {
        v = decodeURIComponent(a[i]);
      } catch {
        return null;
      }
      if (!/^[A-Za-z0-9._~-]{1,120}$/.test(v)) return null;
      params[p[i].slice(1)] = v.replace(/~/g, ".");
    } else if (p[i] !== a[i]) return null;
  }
  return params;
}

async function readBody(req: Request): Promise<unknown> {
  const type = req.headers.get("content-type") ?? "";
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY) throw new HttpError(413, "The request is too large.");
  const text = await req.text();
  if (!text) return undefined;
  if (!/^application\/json\b/i.test(type)) throw new HttpError(415, "Send JSON.");
  if (text.length > MAX_BODY) throw new HttpError(413, "The request is too large.");
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "The request body is not valid JSON.");
  }
}

/**
 * Handles one admin API request. `path` is the part after /api/ (e.g.
 * "content/faqs/3/publish").
 */
export async function dispatch(req: Request, path: string, routes: Route[], db: Database): Promise<Response> {
  const method = req.method.toUpperCase() as Method;
  const url = new URL(req.url);
  const info = requestInfo(req);
  let candidates = 0;
  let route: Route | null = null;
  let params: Record<string, string> = {};
  for (const r of routes) {
    const m = match(r.path, path);
    if (!m) continue;
    candidates++;
    if (r.method === method) {
      route = r;
      params = m;
      break;
    }
  }
  if (!route) return candidates ? problem(405, "Method not allowed.") : problem(404, "Not found.");

  try {
    const changes = method !== "GET";
    const session = route.auth === "session" ? await readSession(db, readCookie(req.headers.get("cookie"), sessionCookieName())) : null;
    if (route.auth === "session" && !session) return problem(401, "Sign in to continue.");
    if (changes) {
      if (!sameOrigin(req)) return problem(403, "This request did not come from the admin.");
      if (!verifyCsrfToken(req.headers.get("x-csrf-token"), session ? session.tokenHash : "anon")) {
        return problem(403, "Your page is out of date. Reload it and try again.", { code: "csrf" });
      }
    }
    if (route.auth === "session") {
      const permission = typeof route.permission === "function" ? route.permission(params) : route.permission;
      if (!can(session!.user.role, permission)) {
        await audit(db, {
          actor: { id: session!.user.id, email: session!.user.email }, req: info, action: "authz.denied",
          details: { method, path: route.path, params, permission },
        });
        return problem(403, "Your role doesn't allow this.");
      }
    }
    const body = changes ? await readBody(req) : undefined;
    const ctx: Ctx = { req, url, db, info, params, session, body };
    return route.auth === "session" ? await route.handler(ctx as SessionCtx) : await route.handler(ctx);
  } catch (e) {
    if (e instanceof HttpError) return problem(e.status, e.message, e.extra);
    if (e instanceof UserError) return problem(e.status, e.message, e.fields ? { fields: e.fields } : {});
    if (e instanceof ZodError) return problem(422, "Some fields need attention.", { fields: zodFields(e) });
    console.error(`[admin] ${method} ${route.path} failed:`, e instanceof Error ? e.message : e);
    return problem(500, "Something went wrong on the server. Try again in a moment.");
  }
}
