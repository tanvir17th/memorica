/**
 * Preview link tokens, "<uuid>_<HMAC of the uuid>" (FR-131, SEC-119). No
 * database here, so the proxy can turn away forged links before anything
 * is looked up; whether a genuine link is still valid is the row's business
 * (src/server/content/preview.ts).
 */
import { hmac, safeEqual } from "./crypto";

export const signPreview = (id: string) => hmac("preview", `preview|${id}`);

/** The token's id when the signature is genuine, else null. */
export function previewTokenId(value: string): string | null {
  const m = /^([0-9a-f-]{36})_([A-Za-z0-9_-]{20,100})$/.exec(value);
  if (!m) return null;
  try {
    return safeEqual(m[2], signPreview(m[1])) ? m[1] : null;
  } catch {
    return null; // AUTH_SECRET missing: no link is genuine
  }
}
