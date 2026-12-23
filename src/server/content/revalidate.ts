/**
 * Refreshing the public pages after a change (FR-130, BR-121). The pages are
 * built once and served from cache; after a publish the admin asks the site's
 * own /api/revalidate route (Pages Router, res.revalidate) to rebuild them
 * right away. If that fails, the change is still saved and the admin is told;
 * "Refresh the public site" on the overview page retries.
 */
import { PAGE_PATHS } from "@/admin/types";
import { hmac } from "../crypto";
import { requestOrigin } from "../csrf";

export type RefreshResult = { ok: boolean; refreshed: string[]; failed: string[] };

export const ALL_PATHS = Object.values(PAGE_PATHS);

/** Header value proving a refresh request comes from the admin: "<time>.<hmac>", valid for 2 minutes. */
export function revalidateToken(now = Date.now()): string {
  const ts = String(Math.floor(now / 1000));
  return `${ts}.${hmac("revalidate", ts)}`;
}

type Refresher = (origin: string, paths: string[]) => Promise<RefreshResult>;

/**
 * A Vercel preview behind Vercel Authentication refuses requests without a
 * login, including this one from the site to itself. With "Protection Bypass
 * for Automation" on, Vercel gives the deployment its secret as
 * VERCEL_AUTOMATION_BYPASS_SECRET; sent as `x-vercel-protection-bypass`, it
 * lets the request through, and Next passes it on to the page rebuilds that
 * res.revalidate() requests. Unset (production, locally): no header.
 */
export function protectionBypassHeader(): Record<string, string> {
  const secret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET?.trim();
  return secret ? { "x-vercel-protection-bypass": secret } : {};
}

const overHttp: Refresher = async (origin, paths) => {
  try {
    const res = await fetch(`${origin}/api/revalidate`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-revalidate-token": revalidateToken(), ...protectionBypassHeader() },
      body: JSON.stringify({ paths }),
      signal: AbortSignal.timeout(60_000),
    });
    const data = (await res.json().catch(() => null)) as RefreshResult | null;
    return data && res.ok ? data : { ok: false, refreshed: [], failed: paths };
  } catch {
    return { ok: false, refreshed: [], failed: paths };
  }
};

let refresher: Refresher = overHttp;

/** Tests replace the HTTP call. */
export function setRefresher(fn: Refresher | null) {
  refresher = fn ?? overHttp;
}

/** Rebuilds every public page (content is shared between pages, so all of them). */
export async function refreshSite(req: Request, paths = ALL_PATHS): Promise<RefreshResult> {
  return refresher(process.env.REVALIDATE_ORIGIN?.trim() || requestOrigin(req), paths);
}
