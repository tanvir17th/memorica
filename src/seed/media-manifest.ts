/**
 * Where the static site's media live after Sprint 4, and the switch that
 * points a database at them.
 *
 * - media-manifest.json is written by scripts/cloudinary-upload.ts (one entry
 *   per uploaded file). The YouTube ids of the long films (OQ-105) are added
 *   by hand. It holds no secrets: the cloud name is part of every public URL.
 * - applyMediaManifest() points the matching media_assets rows at those
 *   files, in one transaction, and audits it. Rows already switched are left
 *   alone, so running it twice changes nothing.
 * - revertMediaManifest() puts those rows back exactly as the seed created
 *   them (legacy files and Drive ids), for rollback.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { z } from "zod";
import * as s from "@/db/schema";

export const MANIFEST_PATH = path.resolve(process.cwd(), "src/seed/media-manifest.json");

/**
 * Everything this project uploads goes under this folder of the owner's
 * Cloudinary account, and nowhere else. memorica/ itself already holds files
 * from an earlier attempt (memorica/legacy, memorica/uploads): they are left
 * alone, and nothing here can collide with them.
 */
export const CLOUDINARY_ROOT = "memorica/site";
/** assets/img/hero/bike.webp -> memorica/site/img/hero/bike */
export const imagePublicId = (legacyPath: string) =>
  `${CLOUDINARY_ROOT}/img/${legacyPath.replace(/^assets\/img\//, "").replace(/\.[a-z0-9]+$/i, "")}`;
/** reel-birthday -> memorica/site/video/reel-birthday */
export const videoPublicId = (slug: string) => `${CLOUDINARY_ROOT}/video/${slug}`;

const uploaded = z.object({
  publicId: z.string().regex(new RegExp(`^${CLOUDINARY_ROOT}/(img|video)/[a-z0-9/_-]+$`)),
  version: z.string().regex(/^\d+$/),
  format: z.string().regex(/^[a-z0-9]+$/),
  bytes: z.number().int().positive(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});

export const manifestSchema = z.object({
  cloudName: z.string().min(1),
  folderMode: z.enum(["dynamic", "fixed"]),
  /** By legacy path, e.g. "assets/img/hero/bike.webp" (main files and xl/ variants). */
  images: z.record(z.string().regex(/^assets\/img\/.+\.[a-z]+$/), uploaded),
  /** By the Google Drive file id the static site played. */
  videos: z.record(z.string().min(10), uploaded.extend({
    durationS: z.number().positive(),
    /** The Drive original it was compressed from. */
    source: z.object({ name: z.string(), bytes: z.number().int().positive() }),
  })),
  /** Drive file id -> YouTube video id (unlisted), for the long films. */
  youtube: z.record(z.string().min(10), z.string().regex(/^[A-Za-z0-9_-]{11}$/)),
});
export type MediaManifest = z.infer<typeof manifestSchema>;

/** The committed manifest, or null before the first upload. */
export function readManifest(file = MANIFEST_PATH): MediaManifest | null {
  if (!existsSync(file)) return null;
  return manifestSchema.parse(JSON.parse(readFileSync(file, "utf8")));
}

export type SwitchResult = { images: number; videos: number; youtube: number; unchanged: number };

async function inTransaction<T>(url: string, fn: (tx: Parameters<Parameters<ReturnType<typeof drizzle<typeof s>>["transaction"]>[0]>[0]) => Promise<T>) {
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    return await drizzle(pool, { schema: s }).transaction(fn);
  } finally {
    await pool.end();
  }
}

export async function applyMediaManifest(url: string, m: MediaManifest): Promise<SwitchResult> {
  return inTransaction(url, async (tx) => {
    const rows = await tx.select().from(s.mediaAssets);
    const r: SwitchResult = { images: 0, videos: 0, youtube: 0, unchanged: 0 };
    const videoIds = new Set(Object.values(m.videos).map((v) => v.publicId));
    const youtubeIds = new Set(Object.values(m.youtube));
    for (const a of rows) {
      const img = a.kind === "image" && a.legacyPath ? m.images[a.legacyPath] : undefined;
      if (img) {
        if (a.provider === "cloudinary" && a.publicId === img.publicId) { r.unchanged++; continue; }
        if (a.provider !== "local") throw new Error(`${a.legacyPath}: expected provider local, found ${a.provider}`);
        if (a.width !== img.width || a.height !== img.height) {
          throw new Error(`${a.legacyPath}: ${a.width}×${a.height} in the database, ${img.width}×${img.height} uploaded`);
        }
        if (a.checksumSha256 && a.checksumSha256 !== img.sha256) throw new Error(`${a.legacyPath}: the uploaded file is not the legacy file (checksum)`);
        const variants = Object.fromEntries(Object.entries(a.legacyVariants ?? {}).map(([w, p]) => {
          const v = m.images[p];
          if (!v) throw new Error(`${a.legacyPath}: variant ${p} is not in the manifest`);
          return [w, { publicId: v.publicId, version: v.version, format: v.format }];
        }));
        await tx.update(s.mediaAssets).set({
          provider: "cloudinary", publicId: img.publicId, providerVersion: img.version,
          variants: Object.keys(variants).length ? variants : null, updatedAt: new Date(),
        }).where(eq(s.mediaAssets.id, a.id));
        r.images++;
        continue;
      }
      if (a.kind === "external_video" && a.provider === "gdrive" && a.publicId) {
        const v = m.videos[a.publicId];
        const yt = m.youtube[a.publicId];
        if (v) {
          await tx.update(s.mediaAssets).set({
            kind: "video", provider: "cloudinary", publicId: v.publicId, providerVersion: v.version,
            mime: `video/${v.format}`, format: v.format, bytes: v.bytes, width: v.width, height: v.height,
            durationS: v.durationS, checksumSha256: v.sha256, updatedAt: new Date(),
          }).where(eq(s.mediaAssets.id, a.id));
          r.videos++;
        } else if (yt) {
          await tx.update(s.mediaAssets).set({ provider: "youtube", publicId: yt, updatedAt: new Date() }).where(eq(s.mediaAssets.id, a.id));
          r.youtube++;
        }
        continue;
      }
      if ((a.provider === "cloudinary" && a.kind === "video" && videoIds.has(a.publicId!)) || (a.provider === "youtube" && youtubeIds.has(a.publicId!))) r.unchanged++;
    }
    if (r.images + r.videos + r.youtube) {
      await tx.insert(s.auditLog).values({ action: "media.switch", targetType: "media_assets", details: { ...r, cloudName: m.cloudName } });
    }
    return r;
  });
}

export async function revertMediaManifest(url: string, m: MediaManifest): Promise<SwitchResult> {
  return inTransaction(url, async (tx) => {
    const rows = await tx.select().from(s.mediaAssets);
    const r: SwitchResult = { images: 0, videos: 0, youtube: 0, unchanged: 0 };
    const driveByVideo = new Map(Object.entries(m.videos).map(([drive, v]) => [v.publicId, drive]));
    const driveByYoutube = new Map(Object.entries(m.youtube).map(([drive, yt]) => [yt, drive]));
    for (const a of rows) {
      const img = a.kind === "image" && a.legacyPath ? m.images[a.legacyPath] : undefined;
      if (img && a.provider === "cloudinary" && a.publicId === img.publicId) {
        await tx.update(s.mediaAssets).set({ provider: "local", publicId: null, providerVersion: null, variants: null, updatedAt: new Date() })
          .where(eq(s.mediaAssets.id, a.id));
        r.images++;
      } else if (a.kind === "video" && a.provider === "cloudinary" && driveByVideo.has(a.publicId!)) {
        await tx.update(s.mediaAssets).set({
          kind: "external_video", provider: "gdrive", publicId: driveByVideo.get(a.publicId!)!, providerVersion: null,
          mime: null, format: null, bytes: null, width: null, height: null, durationS: null, checksumSha256: null, updatedAt: new Date(),
        }).where(eq(s.mediaAssets.id, a.id));
        r.videos++;
      } else if (a.provider === "youtube" && driveByYoutube.has(a.publicId!)) {
        await tx.update(s.mediaAssets).set({ provider: "gdrive", publicId: driveByYoutube.get(a.publicId!)!, updatedAt: new Date() })
          .where(eq(s.mediaAssets.id, a.id));
        r.youtube++;
      }
    }
    if (r.images + r.videos + r.youtube) {
      await tx.insert(s.auditLog).values({ action: "media.revert", targetType: "media_assets", details: { ...r, cloudName: m.cloudName } });
    }
    return r;
  });
}
