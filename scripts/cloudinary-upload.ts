/**
 * npm run media:upload -- [--check] [--videos <dir>]
 *
 * Uploads the static site's media to the owner's Cloudinary account, under
 * memorica/site/ only (CLOUDINARY_ROOT), and records each file in
 * src/seed/media-manifest.json:
 * - every file in legacy/assets/img, unchanged (pages stay byte-identical);
 * - the short videos (OQ-105), compressed beforehand with
 *   scripts/compress-video.sh, read from --videos <dir> as <slug>.mp4.
 *
 * Safety:
 * - never replaces an asset (overwrite=false); a file that is already there
 *   with different bytes stops the run;
 * - before uploading, stops if memorica/site/ holds anything this project did
 *   not put there (by public id prefix and, in dynamic folder mode, by folder);
 *   the rest of memorica/ (an earlier attempt's files) is only counted, never
 *   touched;
 * - --check runs only the read-only checks (plan, limits, folder mode,
 *   what is under memorica/) and uploads nothing;
 * - resumable: files already in the manifest with the same checksum are skipped.
 * Keys come from .env.local (CLOUDINARY_*); they are never printed.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { config } from "dotenv";
import { adminGet, CloudinaryError, configFromEnv, listByPrefix, redact, upload, type CloudinaryConfig } from "../src/media/cloudinary";
import {
  CLOUDINARY_ROOT, imagePublicId, MANIFEST_PATH, manifestSchema, readManifest, videoPublicId, type MediaManifest,
} from "../src/seed/media-manifest";
import { SHORT_VIDEOS } from "../src/seed/short-videos";

config({ path: ".env.local", quiet: true });

const ROOT = process.cwd();
const IMG_DIR = path.join(ROOT, "legacy/assets/img");
const TAGS = ["memorica", "memorica-legacy-site"];

const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const videoDir = args.includes("--videos") ? path.resolve(args[args.indexOf("--videos") + 1] ?? "") : null;

const sha256 = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const md5 = (b: Uint8Array) => createHash("md5").update(b).digest("hex");
const mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`;

function walk(dir: string): string[] {
  return readdirSync(dir).sort().flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : f.startsWith(".") ? [] : [p];
  });
}

const folderOf = (publicId: string) => publicId.split("/").slice(0, -1).join("/");

type Usage = {
  plan?: string;
  last_updated?: string;
  credits?: { usage?: number; limit?: number; used_percent?: number };
  storage?: { usage?: number; credits_usage?: number };
  bandwidth?: { usage?: number; credits_usage?: number };
  transformations?: { usage?: number; credits_usage?: number };
  objects?: { usage?: number };
  media_limits?: { image_max_size_bytes?: number; video_max_size_bytes?: number };
};

async function assetsInFolder(cfg: CloudinaryConfig, folder: string): Promise<string[]> {
  let sub: { folders: { path: string }[] };
  try {
    sub = await adminGet(cfg, `folders/${folder.split("/").map(encodeURIComponent).join("/")}`, { max_results: 500 });
  } catch (e) {
    if (e instanceof CloudinaryError && e.status === 404) return [];
    throw e;
  }
  const here = await adminGet<{ resources: { public_id: string }[] }>(cfg, "resources/by_asset_folder", { asset_folder: folder, max_results: 500 });
  const nested = await Promise.all(sub.folders.map((f) => assetsInFolder(cfg, f.path)));
  return [...here.resources.map((r) => r.public_id), ...nested.flat()];
}

function writeManifest(m: MediaManifest) {
  const sorted = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
  const out = manifestSchema.parse({ ...m, images: sorted(m.images), videos: sorted(m.videos), youtube: sorted(m.youtube) });
  writeFileSync(MANIFEST_PATH, `${JSON.stringify(out, null, 2)}\n`);
}

async function main() {
  const cfg = configFromEnv();

  // ---- read-only checks
  const usage = await adminGet<Usage>(cfg, "usage");
  const settings = await adminGet<{ settings?: { folder_mode?: string } }>(cfg, "config", { settings: true });
  const folderMode = settings.settings?.folder_mode === "dynamic" ? "dynamic" : "fixed";
  const gb = (n?: number) => (n === undefined ? "?" : `${(n / 1073741824).toFixed(2)} GB`);
  console.log(`Plan: ${usage.plan ?? "?"} (usage as of ${usage.last_updated ?? "?"}) · folder mode: ${folderMode}`);
  console.log(`Credits this month: ${usage.credits?.usage ?? "?"} of ${usage.credits?.limit ?? "?"} used (${usage.credits?.used_percent ?? "?"}%)`);
  console.log(`Storage ${gb(usage.storage?.usage)} · bandwidth ${gb(usage.bandwidth?.usage)} · transformations ${usage.transformations?.usage ?? "?"} · assets ${usage.objects?.usage ?? "?"}`);
  const maxImage = usage.media_limits?.image_max_size_bytes ?? Infinity;
  const maxVideo = usage.media_limits?.video_max_size_bytes ?? Infinity;
  console.log(`Per-file limits: image ${mb(maxImage)}, video ${mb(maxVideo)}`);

  const images = walk(IMG_DIR).map((file) => {
    const legacyPath = path.relative(path.join(ROOT, "legacy"), file).split(path.sep).join("/");
    return { file, legacyPath, publicId: imagePublicId(legacyPath) };
  });
  const videos = videoDir
    ? SHORT_VIDEOS.map((v) => ({ ...v, file: path.join(videoDir, `${v.slug}.mp4`), publicId: videoPublicId(v.slug) }))
    : [];
  const planned = new Set([...images.map((i) => i.publicId), ...videos.map((v) => v.publicId)]);
  if (planned.size !== images.length + videos.length) throw new Error("two files map to the same public id");

  const byPrefix = async (prefix: string) => [
    ...(await listByPrefix(cfg, "image", prefix)),
    ...(await listByPrefix(cfg, "video", prefix)),
    ...(await listByPrefix(cfg, "raw", prefix)),
  ].map((r) => r.public_id);
  const ours = `${CLOUDINARY_ROOT}/`;
  const elsewhere = (await byPrefix("memorica/")).filter((id) => !id.startsWith(ours));
  console.log(`Elsewhere under memorica/ (not this project's; left alone): ${elsewhere.length} file(s)`);
  const existing = await byPrefix(ours);
  const inFolder = folderMode === "dynamic" ? await assetsInFolder(cfg, CLOUDINARY_ROOT) : [];
  const foreign = [...new Set([...existing, ...inFolder])].filter((id) => !planned.has(id));
  console.log(`Already under ${ours}: ${existing.length} by public id, ${inFolder.length} in the folder; not from this project: ${foreign.length}`);
  if (foreign.length) {
    console.error(`Stopping: ${ours} already holds ${foreign.length} file(s) this project did not upload, e.g. ${foreign.slice(0, 5).join(", ")}`);
    process.exit(2);
  }

  for (const i of images) if (statSync(i.file).size > maxImage) throw new Error(`${i.legacyPath} is over the image limit`);
  for (const v of videos) {
    const size = statSync(v.file).size;
    if (size > Math.min(maxVideo, 100 * 1048576)) throw new Error(`${v.slug}.mp4 is ${mb(size)}: over the per-file limit (compress it more)`);
  }
  const total = (xs: { file: string }[]) => xs.reduce((n, x) => n + statSync(x.file).size, 0);
  console.log(`To upload: ${images.length} images (${mb(total(images))}), ${videos.length} videos (${mb(total(videos))}), e.g. ${images[0]?.publicId}, ${videos[0]?.publicId ?? "(no videos)"}`);
  if (checkOnly) {
    console.log("Check only: nothing was uploaded or changed.");
    return;
  }

  // ---- uploads
  const prev = readManifest();
  if (prev && prev.cloudName !== cfg.cloudName) throw new Error("the manifest was written for another Cloudinary account");
  const m: MediaManifest = prev ?? { cloudName: cfg.cloudName, folderMode, images: {}, videos: {}, youtube: {} };
  m.folderMode = folderMode;

  const put = async (type: "image" | "video", file: string, publicId: string, mime: string) => {
    const data = readFileSync(file);
    const res = await upload(cfg, type, { data, name: path.basename(file), type: mime }, {
      public_id: publicId,
      overwrite: false,
      unique_filename: false,
      tags: TAGS,
      asset_folder: folderMode === "dynamic" ? folderOf(publicId) : undefined,
    });
    if (res.public_id !== publicId) throw new Error(`${publicId}: Cloudinary stored it as ${res.public_id}`);
    if (res.bytes !== data.length) throw new Error(`${publicId}: already exists with different content (${res.bytes} bytes, ours ${data.length})`);
    if (res.etag && res.etag !== md5(data)) throw new Error(`${publicId}: already exists with different content (etag)`);
    return { res, sha: sha256(data), bytes: data.length };
  };

  let done = 0, skipped = 0;
  for (const i of images) {
    const sha = sha256(readFileSync(i.file));
    if (m.images[i.legacyPath]?.sha256 === sha) { skipped++; continue; }
    const { res, bytes } = await put("image", i.file, i.publicId, "image/webp");
    m.images[i.legacyPath] = { publicId: res.public_id, version: String(res.version), format: res.format, bytes, width: res.width!, height: res.height!, sha256: sha };
    writeManifest(m);
    done++;
    if (done % 10 === 0) console.log(`  images: ${done} uploaded`);
  }
  console.log(`Images: ${done} uploaded, ${skipped} already in the manifest`);

  for (const v of videos) {
    const sha = sha256(readFileSync(v.file));
    if (m.videos[v.driveId]?.sha256 === sha) { console.log(`  ${v.slug}: already uploaded`); continue; }
    const { res, bytes } = await put("video", v.file, v.publicId, "video/mp4");
    m.videos[v.driveId] = {
      publicId: res.public_id, version: String(res.version), format: res.format, bytes,
      width: res.width!, height: res.height!, durationS: Math.round((res.duration ?? 0) * 100) / 100, sha256: sha,
      source: { name: v.source, bytes: v.sourceBytes },
    };
    writeManifest(m);
    console.log(`  ${v.slug}: ${mb(bytes)}, ${res.width}×${res.height}, ${res.duration?.toFixed(1)} s`);
  }
  writeManifest(m);
  console.log(`Manifest: ${path.relative(ROOT, MANIFEST_PATH)} (${Object.keys(m.images).length} images, ${Object.keys(m.videos).length} videos)`);
}

main().catch((e) => {
  let msg = (e as Error).message;
  try {
    msg = redact(msg, configFromEnv());
  } catch {
    // no keys configured: nothing to redact
  }
  console.error(msg);
  process.exit(1);
});
