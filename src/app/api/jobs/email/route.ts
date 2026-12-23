import { handleSchedule } from "@vercel/schedules";
import { db } from "@/db/client";
import { emailJob } from "@/server/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Vercel Schedule "email" (vercel.json), every 15 minutes: sends waiting emails
 * and retries. Private: only Vercel's scheduler calls it; anyone else asking
 * for /api/jobs/… gets the site's 404 from proxy.ts.
 */
export const POST = handleSchedule(async (meta) => {
  const out = await emailJob(db);
  console.log(`[jobs] ${meta.name} ${meta.executionId}: ${JSON.stringify(out)}`);
});
