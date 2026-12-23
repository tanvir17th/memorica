import { handleSchedule } from "@vercel/schedules";
import { db } from "@/db/client";
import { dailyJob } from "@/server/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Vercel Schedule "daily" (vercel.json), 03:15 in Dhaka: housekeeping and the
 * site check (FR-127), whose report the admin overview shows. Private: only
 * Vercel's scheduler calls it; anyone else gets the site's 404 from proxy.ts.
 */
export const POST = handleSchedule(async (meta) => {
  const out = await dailyJob(db);
  console.log(`[jobs] ${meta.name} ${meta.executionId}: ${JSON.stringify(out)}`);
});
