/**
 * Sends the Outbox right after the current response (Next.js `after`), so
 * nobody waits for Resend. Kept apart from outbox.ts because `after` exists
 * only in the App Router, and the preview page (Pages Router) imports
 * outbox.ts through the auth code. Does nothing outside a request (tests,
 * scripts) or when sending isn't set up; `after` is best-effort, so an email
 * it misses waits for the next request, an Owner's "Send now" or the
 * schedule (Sprint 7).
 */
import { after } from "next/server";
import type { Database } from "./db";
import { deliverOutbox, emailConfigured } from "./outbox";

export function deliverSoon(db: Database): void {
  if (!emailConfigured()) return;
  try {
    after(async () => {
      try {
        await deliverOutbox(db);
      } catch (e) {
        console.error("[outbox] delivery failed:", e instanceof Error ? e.message : e);
      }
    });
  } catch {
    // Not inside a request.
  }
}
