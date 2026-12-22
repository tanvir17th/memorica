/**
 * npm run media:verify -- [--videos <dir>]
 *
 * Checks that Cloudinary serves exactly the files in
 * src/seed/media-manifest.json, through the same URLs the pages use:
 * - every image is downloaded and must be byte-identical (SHA-256) to the
 *   manifest and to the legacy file, so pages look exactly as before;
 * - every video must have the recorded size, and its first MiB must match
 *   the local compressed file when --videos <dir> is given (a full download
 *   would spend streaming credits);
 * - the player page for every video must load.
 * Needs only the cloud name (from the manifest), no keys. Exits 1 on any mismatch.
 */
import { createHash } from "node:crypto";
import { openSync, readFileSync, readSync, closeSync } from "node:fs";
import path from "node:path";
import { cloudinaryPlayerUrl, cloudinaryUrl } from "../src/data/media";
import { readManifest } from "../src/seed/media-manifest";
import { SHORT_VIDEOS } from "../src/seed/short-videos";

const args = process.argv.slice(2);
const videoDir = args.includes("--videos") ? path.resolve(args[args.indexOf("--videos") + 1] ?? "") : null;
const sha256 = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const MiB = 1048576;

async function main() {
  const m = readManifest();
  if (!m) throw new Error("src/seed/media-manifest.json does not exist yet (run npm run media:upload)");
  process.env.CLOUDINARY_CLOUD_NAME = m.cloudName;
  const failures: string[] = [];

  const entries = Object.entries(m.images);
  for (let i = 0; i < entries.length; i += 8) {
    await Promise.all(entries.slice(i, i + 8).map(async ([legacyPath, e]) => {
      const url = cloudinaryUrl("image", e.publicId, e.version, e.format);
      const res = await fetch(url);
      if (!res.ok) return void failures.push(`${legacyPath}: HTTP ${res.status}`);
      const got = sha256(new Uint8Array(await res.arrayBuffer()));
      const legacy = sha256(readFileSync(path.join("legacy", legacyPath)));
      if (got !== e.sha256 || got !== legacy) failures.push(`${legacyPath}: served bytes differ from the legacy file`);
      if (res.headers.get("content-type") !== `image/${e.format}`) failures.push(`${legacyPath}: content-type ${res.headers.get("content-type")}`);
    }));
  }
  console.log(`Images: ${entries.length - failures.length}/${entries.length} byte-identical to legacy/`);

  const before = failures.length;
  for (const [driveId, v] of Object.entries(m.videos)) {
    const url = cloudinaryUrl("video", v.publicId, v.version, v.format);
    const res = await fetch(url, { headers: { Range: `bytes=0-${MiB - 1}` } });
    const total = Number((res.headers.get("content-range") ?? "").split("/")[1]);
    if (res.status !== 206 || total !== v.bytes) {
      failures.push(`${v.publicId}: HTTP ${res.status}, ${total} bytes (expected ${v.bytes})`);
      continue;
    }
    const head = new Uint8Array(await res.arrayBuffer());
    const slug = SHORT_VIDEOS.find((s) => s.driveId === driveId)?.slug;
    if (videoDir && slug) {
      const fd = openSync(path.join(videoDir, `${slug}.mp4`), "r");
      const local = Buffer.alloc(MiB);
      const n = readSync(fd, local, 0, MiB, 0);
      closeSync(fd);
      if (sha256(head) !== sha256(local.subarray(0, n))) failures.push(`${v.publicId}: first MiB differs from ${slug}.mp4`);
    }
    const player = await fetch(cloudinaryPlayerUrl(v.publicId));
    if (!player.ok) failures.push(`${v.publicId}: player page HTTP ${player.status}`);
  }
  const vids = Object.keys(m.videos).length;
  console.log(`Videos: ${vids - (failures.length - before)}/${vids} served with the recorded size${videoDir ? " and matching bytes" : ""}, player page OK`);

  if (failures.length) {
    for (const f of failures) console.error(`  FAIL ${f}`);
    process.exit(1);
  }
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
