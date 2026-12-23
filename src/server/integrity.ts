/**
 * The daily site check (FR-127, Sprint 7). It reports, and never changes or
 * deletes anything:
 * - files nothing uses, not even an item's history (candidates for clean-up);
 * - content that points at a file which is missing, in Trash, failed or still
 *   processing (a published one keeps its page from being refreshed);
 * - uploads that failed, or have been "processing" for over 2 hours;
 * - files Cloudinary no longer has, e.g. deleted by hand in its console: the
 *   pages would show a broken picture (AC1: reported within 24 hours);
 * - YouTube and Google Drive films that visitors can no longer play;
 * - items and files in Trash for over 30 days. BR-106's automatic purge is
 *   left to the Owners' decision, so they are only counted here.
 * The report goes into the audit log ("system.integrity_check"), where the
 * admin overview reads the latest one.
 */
import { and, desc, eq, isNotNull, lt, sql } from "drizzle-orm";
import * as s from "@/db/schema";
import { audit } from "./audit";
import type { Database, Db } from "./db";
import { cloud, SITE_ROOT, type Cloud } from "./media/cloud";
import { displayName, STALE_UPLOAD_MS } from "./media/library";
import { REFS_CTE } from "./media/usages";

type Asset = typeof s.mediaAssets.$inferSelect;

export const INTEGRITY_ACTION = "system.integrity_check";
export const TRASH_REPORT_DAYS = 30;
const DAY = 24 * 60 * 60_000;
const LIST_MAX = 100;

/** Content tables with a Trash (publishable rows). */
const CONTENT_TABLES = [
  "categories", "events", "gallery_items", "home_items", "services", "journey_entries",
  "testimonials", "faqs", "team_members", "content_items", "media_slots",
] as const;

export type Finding = { id: string; name: string; detail: string };
export type BrokenUse = { type: string; id: string; mediaId: string; state: string; problem: string };
export type IntegrityReport = {
  at: string;
  /** Files checked (everything not in Trash). */
  files: number;
  unused: Finding[];
  broken: BrokenUse[];
  failed: Finding[];
  missing: Finding[];
  deadVideos: Finding[];
  oldTrash: { items: number; files: number };
  /** Full counts (the lists keep at most 100 entries each). */
  totals: { unused: number; broken: number; failed: number; missing: number; deadVideos: number };
  /** Checks that could not run, and why. */
  skipped: string[];
};

/** Things that need someone's attention (unused files and old Trash are only housekeeping). */
export const problemCount = (r: IntegrityReport) => r.totals.broken + r.totals.failed + r.totals.missing + r.totals.deadVideos;

export type IntegrityDeps = { now?: Date; cloud?: () => Cloud; fetch?: typeof fetch };

type VideoVerdict = "ok" | "removed or private" | "removed" | "not shared" | "unknown";

/** Whether a YouTube or Google Drive film still plays for visitors. Network trouble gives "unknown", never a false alarm. */
export async function videoStatus(provider: string, id: string, doFetch: typeof fetch = fetch): Promise<VideoVerdict> {
  try {
    if (provider === "youtube") {
      const base = process.env.YOUTUBE_OEMBED_URL?.trim() || "https://www.youtube.com/oembed";
      const q = new URLSearchParams({ url: `https://www.youtube.com/watch?v=${id}`, format: "json" });
      const res = await doFetch(`${base}?${q}`, { signal: AbortSignal.timeout(10_000) });
      if (res.ok) return "ok";
      return [401, 403, 404].includes(res.status) ? "removed or private" : "unknown";
    }
    if (provider === "gdrive") {
      const res = await doFetch(`https://drive.google.com/file/d/${encodeURIComponent(id)}/preview`, { redirect: "manual", signal: AbortSignal.timeout(10_000) });
      if (res.status === 200) return "ok";
      if (res.status === 404) return "removed";
      const toSignIn = res.status >= 300 && res.status < 400 && /accounts\.google\.com/.test(res.headers.get("location") ?? "");
      return [401, 403].includes(res.status) || toSignIn ? "not shared" : "unknown";
    }
  } catch {
    return "unknown";
  }
  return "unknown";
}

export async function checkIntegrity(db: Database, deps: IntegrityDeps = {}): Promise<IntegrityReport> {
  const now = deps.now ?? new Date();
  const doFetch = deps.fetch ?? fetch;
  const all = await db.select().from(s.mediaAssets);
  const live = all.filter((a) => !a.deletedAt && a.status !== "trashed");
  const finding = (a: Asset, detail: string): Finding => ({ id: a.id, name: displayName(a), detail });
  const skipped: string[] = [];

  // Used by nothing at all (current content, drafts, Trash, history, video thumbnails).
  const usedRows = (await db.execute(sql`with ${REFS_CTE} select distinct media_id from refs where media_id is not null`)).rows as { media_id: string }[];
  const used = new Set(usedRows.map((r) => r.media_id));
  const unused = live.filter((a) => a.status === "ready" && !used.has(a.id)).map((a) => finding(a, a.kind === "image" ? "picture" : "video"));

  // Current content (published, draft, unpublished, or an edit waiting) pointing at a file that isn't ready.
  const broken = ((await db.execute(sql`with ${REFS_CTE}
    select r.entity_type as type, r.entity_id as id, r.media_id as "mediaId", r.state,
      case when a.id is null then 'missing'
           when a.deleted_at is not null or a.status = 'trashed' then 'in Trash'
           when a.status = 'failed' then 'failed'
           else 'still processing' end as problem
    from refs r left join media_assets a on a.id::text = r.media_id
    where r.state in ('published', 'draft', 'unpublished', 'pending')
      and (a.id is null or a.deleted_at is not null or a.status <> 'ready')
    order by r.entity_type, r.entity_id, r.media_id`)).rows as BrokenUse[]);

  // Uploads that failed or never finished.
  const stale = now.getTime() - STALE_UPLOAD_MS;
  const failed = live
    .filter((a) => a.status === "failed" || (a.status === "processing" && a.createdAt.getTime() < stale))
    .map((a) => finding(a, a.status === "failed" ? (a.failureReason ?? "processing failed") : "still processing after 2 hours"));

  // Files Cloudinary no longer has: one listing per file type, then a single look-up for anything outside the site's folder.
  const missing: Finding[] = [];
  const onCloud = live.filter((a) => a.status === "ready" && a.provider === "cloudinary" && a.publicId);
  if (onCloud.length) {
    try {
      const c = (deps.cloud ?? cloud)();
      const stored = { image: new Set(await c.list("image", SITE_ROOT)), video: new Set(await c.list("video", SITE_ROOT)) };
      for (const a of onCloud) {
        const type = a.kind === "video" ? "video" : "image";
        const files = [a.publicId!, ...Object.values(a.variants ?? {}).map((v) => v.publicId)];
        let gone = 0;
        for (const id of files) {
          if (stored[type].has(id)) continue;
          if (!id.startsWith(SITE_ROOT) && (await c.resource(type, id))) continue;
          gone++;
        }
        if (gone) missing.push(finding(a, gone === files.length ? "file missing on Cloudinary" : `${gone} of ${files.length} sizes missing on Cloudinary`));
      }
    } catch (e) {
      skipped.push(`Cloudinary files: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // Films on YouTube or Google Drive.
  const deadVideos: Finding[] = [];
  for (const a of live.filter((x) => x.status === "ready" && x.kind === "external_video" && x.publicId)) {
    const verdict = await videoStatus(a.provider, a.publicId!, doFetch);
    if (verdict === "unknown") skipped.push(`${displayName(a)}: couldn't be checked`);
    else if (verdict !== "ok") deadVideos.push(finding(a, verdict));
  }

  // In Trash for over 30 days.
  const cutoff = new Date(now.getTime() - TRASH_REPORT_DAYS * DAY);
  // One query (a transaction has a single connection, which takes one query at a time).
  const perTable = CONTENT_TABLES.map((t) => sql`(select count(*) from ${sql.raw(`"${t}"`)} where status = 'trashed' and deleted_at < ${cutoff})`);
  const oldItems = ((await db.execute(sql`select (${sql.join(perTable, sql` + `)})::int as n`)).rows[0] as { n: number }).n;
  const oldFiles = all.filter((a) => a.deletedAt && a.deletedAt < cutoff).length;

  const cap = <T>(list: T[]) => list.slice(0, LIST_MAX);
  return {
    at: now.toISOString(),
    files: live.length,
    unused: cap(unused), broken: cap(broken), failed: cap(failed), missing: cap(missing), deadVideos: cap(deadVideos),
    oldTrash: { items: oldItems, files: oldFiles },
    totals: { unused: unused.length, broken: broken.length, failed: failed.length, missing: missing.length, deadVideos: deadVideos.length },
    skipped,
  };
}

export async function recordIntegrity(db: Db, report: IntegrityReport): Promise<void> {
  await audit(db, { actor: null, req: null, action: INTEGRITY_ACTION, targetType: "site", targetId: "site", details: report });
}

/** The latest report, for the admin overview. */
export async function latestIntegrity(db: Db): Promise<IntegrityReport | null> {
  const [row] = await db.select({ details: s.auditLog.details }).from(s.auditLog)
    .where(and(eq(s.auditLog.action, INTEGRITY_ACTION), isNotNull(s.auditLog.details)))
    .orderBy(desc(s.auditLog.at), desc(s.auditLog.id)).limit(1);
  return (row?.details as IntegrityReport | undefined) ?? null;
}

/** Housekeeping before the check: expired preview links (useless after expiry) older than a day. */
export async function deleteExpiredPreviewLinks(db: Db, now = new Date()): Promise<number> {
  const rows = await db.delete(s.previewTokens).where(lt(s.previewTokens.expiresAt, new Date(now.getTime() - DAY))).returning({ id: s.previewTokens.id });
  return rows.length;
}
