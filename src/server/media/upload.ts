/**
 * Adding files (FR-120, FR-121, SEC-109, BR-110, BR-112).
 *
 * Upload, in three steps:
 * 1. `startUpload`: the browser says what it wants to send; size and type
 *    are checked, a "processing" row is created with a random storage name
 *    under memorica/site/uploads/, and the browser gets signed parameters
 *    that only allow that one file: that name, never overwriting, those
 *    formats, and (pictures) re-encoding on arrival with fl_force_strip,
 *    which clears the EXIF/IPTC/XMP data (GPS included) and caps the size.
 * 2. The browser blanks the metadata boxes of videos (location included, see
 *    src/admin/mp4-location.ts) and sends the file straight to Cloudinary
 *    (in 10 MB pieces above 20 MB).
 * 3. `completeUpload`: the server asks Cloudinary what was stored and checks
 *    type, size, dimensions, duration, the file's first bytes, and reads the
 *    stored file back to make sure no location data is left in it (BR-112;
 *    Cloudinary's own metadata report is not used for this: it describes the
 *    file as uploaded and lists no location tags for videos). Anything wrong:
 *    the file is deleted and the row marked failed with the reason.
 *    Otherwise the row is ready.
 *
 * External videos: YouTube links, checked with YouTube's oEmbed endpoint
 * (private, removed or non-embeddable videos are refused, FR-121 AC2).
 */
import { and, count, eq, gt } from "drizzle-orm";
import { z } from "zod";
import * as s from "@/db/schema";
import { audit, type RequestInfo } from "../audit";
import type { Session } from "../auth/session";
import type { Database } from "../db";
import { HttpError } from "../http";
import { findMp4Location } from "@/admin/mp4-location";
import { cloud, CloudError, UPLOAD_FOLDER, type CloudResource } from "./cloud";
import { imageHasLocation } from "./image-location";
import { displayName, loadAsset, orientationOf, view } from "./library";

const MB = 1024 * 1024;

/** BR-110 within the Cloudinary free plan (DECISIONS.md, Sprint 5): its own limits are 10 MB per picture, 100 MB per video. */
export const LIMITS = {
  image: { maxBytes: 10 * MB, maxSide: 12_000, formats: ["jpg", "png", "webp", "avif"], mimes: ["image/jpeg", "image/png", "image/webp", "image/avif"] },
  video: { maxBytes: 100 * MB, maxSeconds: 600, formats: ["mp4"], mimes: ["video/mp4"] },
} as const;

/** Pictures are stored re-encoded, at most this many pixels on the long side (larger than any size the site shows). */
export const STORED_MAX_SIDE = 4000;
/**
 * Incoming transformation for pictures: re-encode, cap the size and clear all
 * embedded metadata. Incoming transformations keep the original's metadata
 * unless fl_force_strip is given (Cloudinary docs; seen in the Sprint 6 live test).
 */
export const IMAGE_INCOMING = `c_limit,w_${STORED_MAX_SIDE},h_${STORED_MAX_SIDE},q_90,fl_force_strip`;
export const CHUNK_BYTES = 10 * MB;
export const CHUNK_ABOVE = 20 * MB;
const UPLOADS_PER_HOUR = 300;

const CONTROL = /[\u0000-\u001f\u007f]/g;
const cleanName = (name: string) => name.split(/[\\/]/).pop()!.replace(CONTROL, "").trim().slice(0, 200) || "file";

export const startInput = z.strictObject({
  kind: z.enum(["image", "video"]),
  name: z.string().max(1000),
  size: z.number().int().min(0),
  type: z.string().max(100),
  /** Pictures: the size in pixels the browser read from the file's header (BR-110). */
  width: z.number().int().positive().max(1_000_000).optional(),
  height: z.number().int().positive().max(1_000_000).optional(),
});

const sizeText = (n: number) => `${Math.round((n / MB) * 10) / 10} MB`;

export async function startUpload(db: Database, session: Session, input: unknown, req: RequestInfo) {
  const v = startInput.parse(input);
  const limit = LIMITS[v.kind];
  if (v.size === 0) throw new HttpError(422, "This file is empty (0 bytes).", { code: "empty" });
  if (v.size > limit.maxBytes) {
    throw new HttpError(422, `This file is ${sizeText(v.size)}; the limit is ${sizeText(limit.maxBytes)}.${v.kind === "video" ? " Put longer films on YouTube (unlisted) and add the link instead." : ""}`, { code: "too_large" });
  }
  if (!(limit.mimes as readonly string[]).includes(v.type)) {
    throw new HttpError(422, v.kind === "image" ? "Use a JPEG, PNG, WebP or AVIF picture." : "Use an MP4 video.", { code: "bad_type" });
  }
  if (v.kind === "image" && v.width && v.height && Math.max(v.width, v.height) > LIMITS.image.maxSide) {
    const n = (x: number) => x.toLocaleString("en");
    throw new HttpError(422, `This picture is ${n(v.width)} × ${n(v.height)} px; pictures can be at most ${n(LIMITS.image.maxSide)} px on each side.`, { code: "too_many_pixels" });
  }
  const [recent] = await db.select({ n: count() }).from(s.mediaAssets)
    .where(and(eq(s.mediaAssets.uploadedBy, session.user.id), gt(s.mediaAssets.createdAt, new Date(Date.now() - 60 * 60_000))));
  if (Number(recent?.n ?? 0) >= UPLOADS_PER_HOUR) throw new HttpError(429, "Too many uploads in the last hour. Try again later.");

  const c = cloud();
  const id = crypto.randomUUID();
  const publicId = `${UPLOAD_FOLDER}/${id}`;
  const params: Record<string, string> = {
    public_id: publicId,
    asset_folder: UPLOAD_FOLDER,
    overwrite: "false",
    unique_filename: "false",
    tags: "memorica,memorica-admin",
    allowed_formats: limit.formats.join(","),
    ...(v.kind === "image" ? { transformation: IMAGE_INCOMING } : {}),
  };
  const signed = c.signUpload(params);
  await db.insert(s.mediaAssets).values({
    id, kind: v.kind, status: "processing", provider: "cloudinary", publicId, originalName: cleanName(v.name),
    mime: v.type, bytes: v.size, uploadedBy: session.user.id,
  });
  await audit(db, { actor: { id: session.user.id, email: session.user.email }, req, action: "media.upload_start", targetType: "media", targetId: id, details: { name: cleanName(v.name), bytes: v.size, kind: v.kind } });
  return {
    id,
    uploadUrl: c.uploadUrl(v.kind),
    fields: { ...params, timestamp: String(signed.timestamp), api_key: signed.apiKey, signature: signed.signature },
    chunkBytes: CHUNK_BYTES,
    chunkAbove: CHUNK_ABOVE,
  };
}

/* ---------------------------------------------------------------- checks */

const startsWith = (b: Uint8Array, bytes: number[], at = 0) => bytes.every((x, i) => b[at + i] === x);
const ascii = (b: Uint8Array, text: string, at = 0) => startsWith(b, [...text].map((c) => c.charCodeAt(0)), at);

/** The file's own signature (magic bytes) matches the format Cloudinary detected (SEC-109). */
export function magicMatches(format: string, b: Uint8Array): boolean {
  switch (format) {
    case "jpg": case "jpeg": return startsWith(b, [0xff, 0xd8, 0xff]);
    case "png": return startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "webp": return ascii(b, "RIFF") && ascii(b, "WEBP", 8);
    case "avif": return ascii(b, "ftyp", 4) && (ascii(b, "avif", 8) || ascii(b, "avis", 8) || ascii(b, "mif1", 8));
    case "mp4": return ascii(b, "ftyp", 4);
    default: return false;
  }
}

export function problemsWith(kind: "image" | "video", r: CloudResource): string | null {
  const limit = LIMITS[kind];
  if (r.resourceType !== kind) return kind === "image" ? "This is not a picture." : "This is not a video.";
  if (!(limit.formats as readonly string[]).includes(r.format)) return kind === "image" ? "Use a JPEG, PNG, WebP or AVIF picture." : "Use an MP4 video.";
  if (r.bytes > limit.maxBytes) return `The stored file is ${sizeText(r.bytes)}; the limit is ${sizeText(limit.maxBytes)}.`;
  if (!r.width || !r.height) return "The file's size in pixels couldn't be read.";
  if (kind === "image" && Math.max(r.width, r.height) > LIMITS.image.maxSide) return `At most ${LIMITS.image.maxSide} px per side.`;
  if (kind === "video" && (r.duration ?? 0) > LIMITS.video.maxSeconds) return "Videos can be at most 10 minutes. Put longer films on YouTube (unlisted) and add the link instead.";
  return null;
}

export const LOCATION_REASONS = {
  image: "The picture still contains location (GPS) data after processing, so it was not kept.",
  location: "This video contains location data. Export it again without location (most editing apps do) and upload that.",
  "gps-track": "This video has a GPS track (action cameras and some apps record one). Export it again without it and upload that.",
  unreadable: "This video's structure couldn't be checked for location data. Export it again as a standard MP4 (H.264) and upload that.",
} as const;

/** Location data left in the stored file itself (BR-112, SEC-118), read back from Cloudinary. */
export async function locationProblem(kind: "image" | "video", r: CloudResource): Promise<string | null> {
  const read = (start: number, end: number) => cloud().read(kind, r.publicId, r.version, r.format, start, end);
  if (kind === "image") return imageHasLocation(await read(0, r.bytes)) ? LOCATION_REASONS.image : null;
  const found = await findMp4Location(read, r.bytes);
  return found ? LOCATION_REASONS[found] : null;
}

async function fail(db: Database, session: Session, id: string, publicId: string, kind: "image" | "video", reason: string, req: RequestInfo): Promise<never> {
  try {
    await cloud().destroy(kind, publicId);
  } catch (e) {
    console.error("[admin] could not delete a rejected upload:", e instanceof Error ? e.message : e);
  }
  await db.update(s.mediaAssets).set({ status: "failed", failureReason: reason, updatedAt: new Date() }).where(eq(s.mediaAssets.id, id));
  await audit(db, { actor: { id: session.user.id, email: session.user.email }, req, action: "media.upload_failed", targetType: "media", targetId: id, details: { reason } });
  throw new HttpError(422, reason, { code: "upload_rejected" });
}

export async function completeUpload(db: Database, session: Session, id: string, req: RequestInfo) {
  const a = await loadAsset(db, id);
  if (a.status === "ready") return { item: view(a, 0) };
  if (a.status === "failed") throw new HttpError(409, a.failureReason ?? "This upload failed.", { code: "upload_rejected" });
  if (a.status !== "processing" || a.provider !== "cloudinary" || !a.publicId || a.kind === "external_video") throw new HttpError(409, "This is not an upload in progress.");
  const kind = a.kind;
  let r: CloudResource | null;
  try {
    r = await cloud().resource(kind, a.publicId);
  } catch (e) {
    console.error("[admin] upload check failed:", e instanceof CloudError ? e.message : e);
    throw new HttpError(502, "Couldn't reach Cloudinary to check the file. Try again in a moment.");
  }
  if (!r) throw new HttpError(409, "The file hasn't arrived at Cloudinary (yet). Try the upload again.", { code: "not_uploaded" });
  const problem = problemsWith(kind, r);
  if (problem) return fail(db, session, id, a.publicId, kind, problem, req);
  let head: Uint8Array;
  try {
    head = await cloud().firstBytes(kind, r.publicId, r.version, r.format);
  } catch {
    throw new HttpError(502, "Couldn't read the file back from Cloudinary to check it. Try again in a moment.");
  }
  if (!magicMatches(r.format, head)) return fail(db, session, id, a.publicId, kind, "The file's contents don't match its type.", req);
  let located: string | null;
  try {
    located = await locationProblem(kind, r);
  } catch (e) {
    console.error("[admin] location check failed:", e instanceof CloudError ? e.message : e);
    throw new HttpError(502, "Couldn't read the file back from Cloudinary to check it. Try again in a moment.");
  }
  if (located) return fail(db, session, id, a.publicId, kind, located, req);

  const mime = kind === "image" ? ({ jpg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif" } as Record<string, string>)[r.format] : "video/mp4";
  const [after] = await db.update(s.mediaAssets).set({
    status: "ready", providerVersion: r.version, format: r.format, mime, bytes: r.bytes, width: r.width, height: r.height,
    durationS: r.duration, orientation: orientationOf(r.width, r.height), failureReason: null, updatedAt: new Date(),
  }).where(and(eq(s.mediaAssets.id, id), eq(s.mediaAssets.status, "processing"))).returning();
  if (!after) return { item: view(await loadAsset(db, id), 0) };
  await audit(db, { actor: { id: session.user.id, email: session.user.email }, req, action: "media.upload", targetType: "media", targetId: id,
    details: { name: displayName(after), bytes: r.bytes, width: r.width, height: r.height, format: r.format } });
  return { item: view(after, 0) };
}

/** The browser reports that sending the file failed or was cancelled. */
export async function abandonUpload(db: Database, session: Session, id: string, reason: string, req: RequestInfo) {
  const a = await loadAsset(db, id);
  if (a.status !== "processing" || a.kind === "external_video" || !a.publicId) return { ok: true };
  try {
    await cloud().destroy(a.kind, a.publicId);
  } catch {
    // Nothing was stored, or it will show up as unused; the row is what matters here.
  }
  const why = reason.replace(CONTROL, " ").trim().slice(0, 300) || "The upload was cancelled.";
  await db.update(s.mediaAssets).set({ status: "failed", failureReason: why, updatedAt: new Date() }).where(eq(s.mediaAssets.id, id));
  await audit(db, { actor: { id: session.user.id, email: session.user.email }, req, action: "media.upload_failed", targetType: "media", targetId: id, details: { reason: why } });
  return { ok: true };
}

/* ------------------------------------------------------------- YouTube */

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

/** The video id in a YouTube link (watch, youtu.be, shorts, embed, live), or null. */
export function youtubeId(input: string): { id: string; short: boolean } | null {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  let id: string | null = null;
  let short = false;
  if (host === "youtu.be") id = u.pathname.split("/")[1] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const [first, second] = u.pathname.split("/").filter(Boolean);
    if (first === "watch") id = u.searchParams.get("v");
    else if (first === "shorts" || first === "embed" || first === "live" || first === "v") {
      id = second ?? null;
      short = first === "shorts";
    }
  }
  return id && YT_ID.test(id) ? { id, short } : null;
}

type OEmbed = { title?: string; width?: number; height?: number };

async function oembed(id: string): Promise<OEmbed> {
  const base = process.env.YOUTUBE_OEMBED_URL?.trim() || "https://www.youtube.com/oembed";
  const url = `${base}?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`;
  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { accept: "application/json" } });
  } catch {
    throw new HttpError(502, "Couldn't reach YouTube to check the video. Try again in a moment.");
  }
  if (res.status === 401 || res.status === 403) throw new HttpError(422, "This video is private or doesn't allow embedding. Make it public or unlisted, with embedding allowed.", { fields: { url: "Private or not embeddable." } });
  if (res.status === 400 || res.status === 404) throw new HttpError(422, "There's no video at this address.", { fields: { url: "No video found." } });
  if (!res.ok) throw new HttpError(502, "YouTube didn't answer properly. Try again in a moment.");
  return (await res.json().catch(() => ({}))) as OEmbed;
}

export async function addYouTube(db: Database, session: Session, input: unknown, req: RequestInfo) {
  const v = z.strictObject({ url: z.string().max(500) }).parse(input);
  const parsed = youtubeId(v.url);
  if (!parsed) throw new HttpError(422, "Paste a YouTube link (youtube.com/watch?v=…, youtu.be/…, or youtube.com/shorts/…).", { fields: { url: "Not a YouTube video link." } });
  const [existing] = await db.select().from(s.mediaAssets).where(and(eq(s.mediaAssets.provider, "youtube"), eq(s.mediaAssets.publicId, parsed.id)));
  if (existing) throw new HttpError(409, "This video is already in the media library.", { code: "exists", id: existing.id });
  const info = await oembed(parsed.id);
  const w = typeof info.width === "number" ? info.width : null;
  const h = typeof info.height === "number" ? info.height : null;
  const orientation = parsed.short ? "portrait" : (orientationOf(w, h) ?? "landscape");
  const title = typeof info.title === "string" ? info.title.replace(CONTROL, " ").trim().slice(0, 200) : null;
  const [row] = await db.insert(s.mediaAssets).values({
    kind: "external_video", status: "ready", provider: "youtube", publicId: parsed.id, orientation,
    originalName: title || `YouTube video ${parsed.id}`, uploadedBy: session.user.id,
  }).returning();
  await audit(db, { actor: { id: session.user.id, email: session.user.email }, req, action: "media.add_external", targetType: "media", targetId: row.id, details: { provider: "youtube", videoId: parsed.id } });
  return { item: view(row, 0) };
}
