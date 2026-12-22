/**
 * Rebuilds public pages on request from the admin (see
 * src/server/content/revalidate.ts). Only requests carrying a fresh HMAC made
 * with AUTH_SECRET are served; anyone else gets 404, as if it didn't exist.
 */
import type { NextApiRequest, NextApiResponse } from "next";
import { PAGE_PATHS } from "@/admin/types";
import { hmac, safeEqual } from "@/server/crypto";

const ALLOWED = new Set(Object.values(PAGE_PATHS));

function validToken(value: string | string[] | undefined): boolean {
  if (typeof value !== "string") return false;
  const [ts, mac] = value.split(".");
  if (!ts || !mac || !/^\d{9,11}$/.test(ts)) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 120) return false;
  try {
    return safeEqual(mac, hmac("revalidate", ts));
  } catch {
    return false;
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  if (req.method !== "POST" || !validToken(req.headers["x-revalidate-token"])) {
    res.status(404).end();
    return;
  }
  const requested = Array.isArray(req.body?.paths) ? (req.body.paths as unknown[]) : [];
  const paths = requested.filter((p): p is string => typeof p === "string" && ALLOWED.has(p));
  const results = await Promise.allSettled(paths.map((p) => res.revalidate(p)));
  const refreshed = paths.filter((_, i) => results[i].status === "fulfilled");
  const failed = paths.filter((_, i) => results[i].status === "rejected");
  for (const [i, r] of results.entries()) if (r.status === "rejected") console.error(`[revalidate] ${paths[i]}:`, r.reason instanceof Error ? r.reason.message : r.reason);
  res.status(failed.length ? 500 : 200).json({ ok: failed.length === 0, refreshed, failed });
}
