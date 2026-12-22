/**
 * The media library (FR-122 to FR-125, BR-105 to BR-109): listing with
 * filters, a file's details and uses, alt text and captions, Trash, purge,
 * and replacing a file while keeping its id.
 *
 * Files have no draft state: alt text and captions are live as soon as they
 * are saved, and every page using the file is refreshed.
 */
import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import * as s from "@/db/schema";
import { cloudinaryUrl, isUploaded, thumbUrl, toImg, youtubePlayerUrl } from "@/data/media";
import { audit, type RequestInfo } from "../audit";
import type { Session } from "../auth/session";
import { checkSite } from "../content/validate";
import type { Database, Db } from "../db";
import { HttpError } from "../http";
import { cloud, SITE_ROOT, type ResourceType } from "./cloud";
import { blocksTrash, REFS_CTE, usagesOf, type Usage } from "./usages";

export type Asset = typeof s.mediaAssets.$inferSelect;

export const PAGE_SIZE = 50;
/** Uploads not confirmed within this time are marked failed. */
export const STALE_UPLOAD_MS = 2 * 60 * 60_000;

const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const plain = (max: number, label: string) => z.string().max(max, `${label}: at most ${max} characters.`)
  .refine((v) => !CONTROL.test(v) && !/[\r\n]/.test(v), `${label}: use a single line of plain text.`);

const actorOf = (session: Session) => ({ id: session.user.id, email: session.user.email });

export function displayName(a: Asset): string {
  if (a.originalName) return a.originalName;
  if (a.legacyPath) return a.legacyPath.split("/").pop()!;
  if (a.kind === "external_video") return `${a.provider === "youtube" ? "YouTube" : a.provider === "gdrive" ? "Google Drive" : a.provider} video ${a.publicId ?? ""}`.trim();
  return a.publicId?.split("/").pop() ?? a.id;
}

/** Where the file itself can be opened (admin only). */
function viewUrl(a: Asset): string | null {
  try {
    if (a.kind === "image") return toImg(a, null).src;
    if (a.kind === "video" && a.provider === "cloudinary" && a.publicId) return cloudinaryUrl("video", a.publicId, a.providerVersion, a.format);
    if (a.kind === "external_video" && a.provider === "youtube" && a.publicId) return `https://www.youtube.com/watch?v=${encodeURIComponent(a.publicId)}`;
    if (a.kind === "external_video" && a.provider === "gdrive" && a.publicId) return `https://drive.google.com/file/d/${encodeURIComponent(a.publicId)}/view`;
  } catch {
    return null;
  }
  return null;
}

function embedUrl(a: Asset): string | null {
  if (a.kind === "external_video" && a.provider === "youtube" && a.publicId) return youtubePlayerUrl(a.publicId);
  return null;
}

export type MediaView = {
  id: string; kind: Asset["kind"]; status: Asset["status"]; provider: Asset["provider"]; name: string;
  thumb: string | null; url: string | null; embed: string | null;
  width: number | null; height: number | null; bytes: number | null; durationS: number | null; format: string | null;
  orientation: Asset["orientation"]; altText: string; isDecorative: boolean; caption: string | null; credit: string | null;
  showsMinor: boolean; consentNote: string | null; consentRecordedAt: string | null;
  uses: number; fileVersion: number;
  previousFiles: { fileVersion: number; name: string | null; replacedAt: string; format: string | null; width: number | null; height: number | null; bytes: number | null }[];
  uploaded: boolean; failureReason: string | null; createdAt: string; updatedAt: string; deletedAt: string | null;
};

const safeThumb = (a: Asset) => {
  try {
    return thumbUrl(a);
  } catch {
    return null;
  }
};

export function view(a: Asset, uses: number): MediaView {
  return {
    id: a.id, kind: a.kind, status: a.status, provider: a.provider, name: displayName(a),
    thumb: a.status === "ready" || a.status === "trashed" ? safeThumb(a) : null,
    url: a.status === "ready" || a.status === "trashed" ? viewUrl(a) : null, embed: embedUrl(a),
    width: a.width, height: a.height, bytes: a.bytes, durationS: a.durationS, format: a.format, orientation: a.orientation,
    altText: a.altText, isDecorative: a.isDecorative, caption: a.caption, credit: a.credit,
    showsMinor: a.showsMinor, consentNote: a.consentNote, consentRecordedAt: a.consentRecordedAt?.toISOString() ?? null,
    uses, fileVersion: a.fileVersion,
    previousFiles: (a.previousFiles ?? []).map((p) => ({
      fileVersion: p.fileVersion, name: p.originalName ?? p.legacyPath?.split("/").pop() ?? null,
      replacedAt: p.replacedAt, format: p.format, width: p.width, height: p.height, bytes: p.bytes,
    })),
    uploaded: a.provider === "cloudinary" ? isUploaded(a) : false, failureReason: a.failureReason,
    createdAt: a.createdAt.toISOString(), updatedAt: a.updatedAt.toISOString(), deletedAt: a.deletedAt?.toISOString() ?? null,
  };
}

/* ------------------------------------------------------------------ list */

export const listQuery = z.object({
  kind: z.enum(["image", "video", "external_video", "clip"]).optional(),
  state: z.enum(["ready", "processing", "failed", "trashed", "all"]).optional(),
  filter: z.enum(["orphaned", "missing_alt", "in_use", "uploaded"]).optional(),
  q: z.string().max(100).optional(),
  since: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  sort: z.enum(["new", "old", "name", "size"]).optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
});
export type ListQuery = z.infer<typeof listQuery>;

/** Uploads started but never confirmed (the browser was closed…) are marked failed. */
async function expireStaleUploads(db: Db) {
  await db.update(s.mediaAssets).set({ status: "failed", failureReason: "The upload didn't finish.", updatedAt: new Date() })
    .where(and(eq(s.mediaAssets.status, "processing"), sql`${s.mediaAssets.createdAt} < now() - make_interval(secs => ${STALE_UPLOAD_MS / 1000})`));
}

export async function listMedia(db: Db, q: ListQuery) {
  await expireStaleUploads(db);
  const where: SQL[] = [];
  const state = q.state ?? "ready";
  if (state === "trashed") where.push(sql`m.deleted_at is not null`);
  else {
    where.push(sql`m.deleted_at is null`);
    if (state !== "all") where.push(sql`m.status = ${state}`);
  }
  if (q.kind === "clip") where.push(sql`m.kind in ('video', 'external_video')`);
  else if (q.kind) where.push(sql`m.kind = ${q.kind}`);
  if (q.filter === "orphaned") where.push(sql`coalesce(u.n, 0) = 0`);
  if (q.filter === "in_use") where.push(sql`coalesce(u.n, 0) > 0`);
  if (q.filter === "missing_alt") where.push(sql`m.kind = 'image' and not m.is_decorative and btrim(m.alt_text) = ''`);
  if (q.filter === "uploaded") where.push(sql`m.legacy_path is null and m.provider = 'cloudinary' and m.variants is null`);
  if (q.since) where.push(sql`m.created_at >= ${q.since}::date`);
  const text = q.q?.trim();
  if (text) {
    const like = `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    where.push(sql`(m.original_name ilike ${like} or m.alt_text ilike ${like} or m.caption ilike ${like} or m.credit ilike ${like}
      or m.legacy_path ilike ${like} or m.public_id ilike ${like})`);
  }
  const order = {
    new: sql`m.created_at desc, m.id`, old: sql`m.created_at asc, m.id`,
    name: sql`coalesce(m.original_name, m.legacy_path, m.public_id) asc, m.id`, size: sql`m.bytes desc nulls last, m.id`,
  }[q.sort ?? "new"];
  const page = q.page ?? 1;
  const r = await db.execute(sql`with ${REFS_CTE},
    uses as (select media_id, count(distinct entity_type || ':' || entity_id) filter (where state in ('published', 'draft', 'unpublished', 'pending'))::int as n from refs group by media_id)
    select m.id, coalesce(u.n, 0)::int as uses, count(*) over ()::int as total
    from media_assets m left join uses u on u.media_id = m.id::text
    where ${sql.join(where, sql` and `)}
    order by ${order} limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`);
  const rows = r.rows as { id: string; uses: number; total: number }[];
  const assets = rows.length ? await db.select().from(s.mediaAssets).where(inArray(s.mediaAssets.id, rows.map((x) => x.id))) : [];
  const byId = new Map(assets.map((a) => [a.id, a]));
  const counts = await db.execute(sql`select
    count(*) filter (where deleted_at is null and status = 'ready')::int as ready,
    count(*) filter (where deleted_at is null and status = 'processing')::int as processing,
    count(*) filter (where deleted_at is null and status = 'failed')::int as failed,
    count(*) filter (where deleted_at is not null)::int as trashed
    from media_assets`);
  return {
    page, pageSize: PAGE_SIZE, total: rows[0]?.total ?? 0,
    counts: counts.rows[0] as { ready: number; processing: number; failed: number; trashed: number },
    items: rows.map((x) => byId.get(x.id)).filter((a): a is Asset => !!a).map((a) => view(a, rows.find((x) => x.id === a.id)!.uses)),
  };
}

/* ------------------------------------------------------------------ item */

export async function loadAsset(db: Db, id: string, lock = false): Promise<Asset> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "Not found.");
  const q = db.select().from(s.mediaAssets).where(eq(s.mediaAssets.id, id));
  const [a] = lock ? await q.for("update") : await q;
  if (!a) throw new HttpError(404, "This file is no longer in the media library.");
  return a;
}

const currentUses = (usages: Usage[]) => usages.filter(blocksTrash).length;

export async function getMedia(db: Db, id: string) {
  const a = await loadAsset(db, id);
  const usages = await usagesOf(db, id);
  return { item: view(a, currentUses(usages)), usages };
}

/** Several files at once (the media picker shows the chosen ones). */
export async function mediaByIds(db: Db, ids: string[]) {
  const clean = [...new Set(ids.filter((x) => /^[0-9a-f-]{36}$/i.test(x)))].slice(0, 200);
  if (!clean.length) return [];
  const rows = await db.select().from(s.mediaAssets).where(inArray(s.mediaAssets.id, clean));
  return rows.map((a) => view(a, 0));
}

export const updateInput = z.strictObject({
  altText: plain(150, "Alt text"),
  isDecorative: z.boolean(),
  caption: plain(300, "Caption").nullable(),
  credit: plain(200, "Credit").nullable(),
  orientation: z.enum(["landscape", "portrait", "square"]).nullable().optional(),
  showsMinor: z.boolean(),
  consentNote: plain(300, "Consent note").nullable(),
});

/** Alt text, caption, credit, orientation and consent (FR-124, SEC-118). Live at once. */
export async function updateMedia(db: Database, session: Session, id: string, input: unknown, req: RequestInfo) {
  const v = updateInput.parse(input);
  const clean = (x: string | null) => (x == null || x.trim() === "" ? null : x.trim());
  return db.transaction(async (tx) => {
    const a = await loadAsset(tx, id, true);
    if (a.deletedAt) throw new HttpError(409, "This file is in Trash. Restore it before editing.");
    const usages = await usagesOf(tx, id);
    const live = usages.filter((u) => u.states.includes("published"));
    if (a.kind === "image" && !v.isDecorative && !v.altText.trim() && live.length) {
      throw new HttpError(422, "This picture is on the live site, so it needs alt text (or mark it decorative).", { fields: { altText: "Required while the picture is published." } });
    }
    if (v.showsMinor && !clean(v.consentNote)) {
      throw new HttpError(422, "Some fields need attention.", { fields: { consentNote: "Note how consent was given (SEC-118)." } });
    }
    const consentNote = clean(v.consentNote);
    await tx.update(s.mediaAssets).set({
      altText: v.altText.trim(), isDecorative: v.isDecorative, caption: clean(v.caption), credit: clean(v.credit),
      ...(a.kind !== "image" && v.orientation !== undefined ? { orientation: v.orientation } : {}),
      showsMinor: v.showsMinor, consentNote,
      consentRecordedAt: consentNote ? (consentNote === a.consentNote ? a.consentRecordedAt : new Date()) : null,
      updatedAt: new Date(),
    }).where(eq(s.mediaAssets.id, id));
    if (live.length) await checkSite(tx);
    await audit(tx, { actor: actorOf(session), req, action: "media.update", targetType: "media", targetId: id, details: { name: displayName(a) } });
    const [after] = await tx.select().from(s.mediaAssets).where(eq(s.mediaAssets.id, id));
    return { item: view(after, currentUses(usages)), liveChanged: live.length > 0 };
  });
}

/* --------------------------------------------------------- trash & purge */

export async function trashMedia(db: Database, session: Session, id: string, req: RequestInfo) {
  return db.transaction(async (tx) => {
    const a = await loadAsset(tx, id, true);
    if (a.deletedAt) throw new HttpError(409, "Already in Trash.");
    const usages = await usagesOf(tx, id);
    const blocking = usages.filter(blocksTrash);
    if (blocking.length) {
      throw new HttpError(409, `This file is still used in ${blocking.length} place(s). Remove it from them first.`, { code: "in_use", usages: blocking });
    }
    await tx.update(s.mediaAssets).set({ deletedAt: new Date(), updatedAt: new Date() }).where(eq(s.mediaAssets.id, id));
    await audit(tx, { actor: actorOf(session), req, action: "media.trash", targetType: "media", targetId: id, details: { name: displayName(a) } });
    return { ok: true };
  });
}

export async function restoreMedia(db: Database, session: Session, id: string, req: RequestInfo) {
  return db.transaction(async (tx) => {
    const a = await loadAsset(tx, id, true);
    if (!a.deletedAt) throw new HttpError(409, "This file is not in Trash.");
    await tx.update(s.mediaAssets).set({ deletedAt: null, updatedAt: new Date() }).where(eq(s.mediaAssets.id, id));
    await audit(tx, { actor: actorOf(session), req, action: "media.restore", targetType: "media", targetId: id, details: { name: displayName(a) } });
    return { ok: true };
  });
}

/** Cloudinary files of an asset (current and replaced ones), for purge. */
function storedFiles(a: Asset): { type: ResourceType; publicId: string }[] {
  const type: ResourceType = a.kind === "video" ? "video" : "image";
  const out: { type: ResourceType; publicId: string }[] = [];
  const add = (provider: string, publicId: string | null, variants: Record<string, { publicId: string }> | null) => {
    if (provider !== "cloudinary") return;
    if (publicId) out.push({ type, publicId });
    for (const v of Object.values(variants ?? {})) out.push({ type, publicId: v.publicId });
  };
  if (a.kind !== "external_video") {
    add(a.provider, a.publicId, a.variants ?? null);
    for (const p of a.previousFiles ?? []) add(p.provider, p.publicId, p.variants);
  }
  return out;
}

/**
 * Owner only: deletes a file in Trash for good, with its replaced versions,
 * from Cloudinary too (FR-123). Refused while anything, including history,
 * still refers to it (BR-105). Asks for the file name as confirmation.
 */
export async function purgeMedia(db: Database, session: Session, id: string, confirm: string, req: RequestInfo) {
  const a = await db.transaction(async (tx) => {
    const a = await loadAsset(tx, id, true);
    if (!a.deletedAt && a.status !== "failed") throw new HttpError(409, "Move this file to Trash first.");
    if (confirm.trim() !== displayName(a).trim()) throw new HttpError(422, "Type the file name exactly to confirm.", { fields: { confirm: `Type “${displayName(a)}”.` } });
    const usages = await usagesOf(tx, id);
    if (usages.length) {
      throw new HttpError(409, "Something still refers to this file (an item, maybe in Trash, or the history of one), so it can't be deleted for good yet.", { code: "in_use", usages });
    }
    await tx.delete(s.mediaAssets).where(eq(s.mediaAssets.id, id));
    await audit(tx, { actor: actorOf(session), req, action: "media.purge", targetType: "media", targetId: id, details: { name: displayName(a), files: storedFiles(a).map((f) => f.publicId) } });
    return a;
  });
  // The row is gone; now the files. A failure leaves an unused file behind, which is reported, never a broken page.
  const failed: string[] = [];
  for (const f of storedFiles(a)) {
    if (!f.publicId.startsWith(SITE_ROOT)) {
      failed.push(f.publicId);
      continue;
    }
    try {
      await cloud().destroy(f.type, f.publicId);
    } catch (e) {
      failed.push(f.publicId);
      console.error("[admin] media purge: could not delete a Cloudinary file:", e instanceof Error ? e.message : e);
    }
  }
  if (failed.length) {
    await audit(db, { actor: actorOf(session), req, action: "media.purge_files_failed", targetType: "media", targetId: id, details: { files: failed } });
  }
  return { ok: true, filesNotDeleted: failed.length };
}

/* --------------------------------------------------------------- replace */

const fileOf = (a: Asset): s.PreviousFile => ({
  fileVersion: a.fileVersion, provider: a.provider, publicId: a.publicId, providerVersion: a.providerVersion, legacyPath: a.legacyPath,
  format: a.format, bytes: a.bytes, width: a.width, height: a.height, variants: a.variants ?? null, replacedAt: new Date().toISOString(),
  mime: a.mime, durationS: a.durationS, originalName: a.originalName, checksumSha256: a.checksumSha256,
});

const orientationOf = (w: number | null, h: number | null): Asset["orientation"] =>
  !w || !h ? null : Math.abs(w - h) / Math.max(w, h) < 0.02 ? "square" : w > h ? "landscape" : "portrait";

/**
 * "Replace file" (FR-122, BR-107): the file just uploaded as `fromId` becomes
 * the file of `id`, which keeps its id, alt text, caption and every place it
 * is used; its old file is kept (previous_files) until the asset is purged.
 * The uploaded row `fromId` is folded in and disappears.
 */
export async function replaceMedia(db: Database, session: Session, id: string, fromId: string, req: RequestInfo) {
  if (id === fromId) throw new HttpError(422, "Choose a different file.");
  return db.transaction(async (tx) => {
    const a = await loadAsset(tx, id, true);
    const from = await loadAsset(tx, fromId, true);
    if (a.deletedAt) throw new HttpError(409, "Restore this file from Trash first.");
    if (a.kind === "external_video") throw new HttpError(409, "A YouTube or Drive video can't be replaced by an upload; add the new video and use it instead.");
    if (from.kind !== a.kind) throw new HttpError(422, a.kind === "image" ? "Replace a picture with a picture." : "Replace a video with a video.");
    if (from.status !== "ready" || from.deletedAt || from.provider !== "cloudinary" || !isUploaded(from)) throw new HttpError(409, "The new file isn't ready.");
    if (Date.now() - from.createdAt.getTime() > 24 * 60 * 60_000) throw new HttpError(409, "Upload the new file again (replacements must be fresh uploads).");
    if ((await usagesOf(tx, fromId)).length) throw new HttpError(409, "The new file is already used elsewhere; upload it again for the replacement.");

    const previous = [...(a.previousFiles ?? []), fileOf(a)];
    await tx.delete(s.mediaAssets).where(eq(s.mediaAssets.id, fromId));
    await tx.update(s.mediaAssets).set({
      provider: "cloudinary", publicId: from.publicId, providerVersion: from.providerVersion, legacyPath: null, variants: null,
      format: from.format, mime: from.mime, bytes: from.bytes, width: from.width, height: from.height, durationS: from.durationS,
      orientation: a.kind === "image" ? from.orientation : (from.orientation ?? a.orientation),
      originalName: from.originalName, checksumSha256: null, fileVersion: a.fileVersion + 1, previousFiles: previous, status: "ready", updatedAt: new Date(),
    }).where(eq(s.mediaAssets.id, id));
    await checkSite(tx);
    await audit(tx, { actor: actorOf(session), req, action: "media.replace", targetType: "media", targetId: id, details: { name: displayName(a), fileVersion: a.fileVersion + 1, newFile: from.publicId } });
    const [after] = await tx.select().from(s.mediaAssets).where(eq(s.mediaAssets.id, id));
    return { item: view(after, 0) };
  });
}

/** Puts a replaced file back (FR-122 AC2); the current one joins the kept files. */
export async function revertMedia(db: Database, session: Session, id: string, fileVersion: number, req: RequestInfo) {
  return db.transaction(async (tx) => {
    const a = await loadAsset(tx, id, true);
    if (a.deletedAt) throw new HttpError(409, "Restore this file from Trash first.");
    const prev = (a.previousFiles ?? []).find((p) => p.fileVersion === fileVersion);
    if (!prev) throw new HttpError(404, "That earlier file is no longer kept.");
    const previous = [...(a.previousFiles ?? []).filter((p) => p !== prev), fileOf(a)];
    await tx.update(s.mediaAssets).set({
      provider: prev.provider as Asset["provider"], publicId: prev.publicId, providerVersion: prev.providerVersion, legacyPath: prev.legacyPath,
      variants: prev.variants, format: prev.format, bytes: prev.bytes, width: prev.width, height: prev.height,
      mime: prev.mime !== undefined ? prev.mime : a.mime, durationS: prev.durationS !== undefined ? prev.durationS : a.durationS,
      originalName: prev.originalName !== undefined ? prev.originalName : a.originalName, checksumSha256: prev.checksumSha256 ?? null,
      orientation: a.kind === "image" ? orientationOf(prev.width, prev.height) : a.orientation,
      fileVersion: a.fileVersion + 1, previousFiles: previous, updatedAt: new Date(),
    }).where(eq(s.mediaAssets.id, id));
    await checkSite(tx);
    await audit(tx, { actor: actorOf(session), req, action: "media.revert", targetType: "media", targetId: id, details: { name: displayName(a), restoredFileVersion: fileVersion, fileVersion: a.fileVersion + 1 } });
    const [after] = await tx.select().from(s.mediaAssets).where(eq(s.mediaAssets.id, id));
    return { item: view(after, 0) };
  });
}

export { orientationOf };
