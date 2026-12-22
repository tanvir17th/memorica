/**
 * POST /api/contact: the contact form's backend (Sprint 6, see submit.ts).
 * Same-origin JSON only, at most 32 KB. Answers { success: true } as
 * FormSubmit did, so the page's script (site.js) only changed the address it
 * posts to. Any other answer makes the page show its usual "couldn't be
 * sent" box with the email link. The route (src/app/api/contact/route.ts)
 * passes the shared database; tests pass their own.
 */
import { sameOrigin } from "../csrf";
import type { Database } from "../db";
import { requestInfo } from "../http";
import { deliverSoon } from "../deliver-soon";
import { CONTACT_LIMITS, submitContact } from "./submit";

const HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" };
const reply = (status: number, body: Record<string, unknown>, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...HEADERS, ...extra } });

/** The body as text, or null when it is larger than `max` bytes (stops reading there). */
async function readCapped(req: Request, max: number): Promise<string | null> {
  if (Number(req.headers.get("content-length") ?? 0) > max) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function contactPost(req: Request, db: Database): Promise<Response> {
  if (!sameOrigin(req)) return reply(403, { success: false, error: "forbidden" });
  if (!/^application\/json\b/i.test(req.headers.get("content-type") ?? "")) return reply(415, { success: false, error: "send_json" });
  const text = await readCapped(req, CONTACT_LIMITS.maxBodyBytes);
  if (text === null) return reply(413, { success: false, error: "too_large" });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return reply(400, { success: false, error: "not_json" });
  }
  try {
    const out = await submitContact(db, body, requestInfo(req));
    if (out.status === 422) return reply(422, { success: false, error: "invalid", fields: out.fields });
    if (out.status === 429) return reply(429, { success: false, error: "too_many" }, { "retry-after": "600" });
    if (!out.spam) deliverSoon(db);
    return reply(200, { success: true });
  } catch (e) {
    console.error("[contact] could not store a request:", e instanceof Error ? e.message : e);
    return reply(503, { success: false, error: "unavailable" });
  }
}
