import "server-only";

import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { adminEnv } from "@/lib/env";

/**
 * The visitor's IP is never stored, only an HMAC of it (D-16, D-17): enough to count
 * attempts from one address, useless for identifying anyone without IP_HASH_SECRET.
 * On Vercel, x-forwarded-for is set by the platform (client-supplied values are overwritten).
 */
export const hashIp = (ip: string) => createHmac("sha256", adminEnv().IP_HASH_SECRET).update(ip).digest("hex");

export async function requestMeta() {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  return { ipHash: hashIp(ip), userAgent: h.get("user-agent")?.slice(0, 512) ?? null };
}
