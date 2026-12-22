/**
 * A media manifest for tests that must not depend on a Cloudinary account:
 * the real legacy files (paths, sizes, checksums) with made-up versions, and
 * made-up video and YouTube entries for the real Drive ids.
 */
import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { imagePublicId, videoPublicId, type MediaManifest } from "@/seed/media-manifest";
import { LONG_FILMS, SHORT_VIDEOS } from "@/seed/short-videos";
import { readImageInfo } from "@/seed/image-info";

export const FAKE_CLOUD = "memorica-test-cloud";

function walk(dir: string): string[] {
  return readdirSync(dir).sort().flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : f.startsWith(".") ? [] : [p];
  });
}

export function fakeManifest(): MediaManifest {
  const root = path.resolve("legacy");
  const images: MediaManifest["images"] = {};
  walk(path.join(root, "assets/img")).forEach((file, i) => {
    const legacyPath = path.relative(root, file).split(path.sep).join("/");
    const info = readImageInfo(file);
    images[legacyPath] = {
      publicId: imagePublicId(legacyPath),
      version: String(1766000000 + i), format: info.format, bytes: info.bytes,
      width: info.width, height: info.height, sha256: info.sha256,
    };
  });
  const videos: MediaManifest["videos"] = {};
  SHORT_VIDEOS.forEach((v, i) => {
    videos[v.driveId] = {
      publicId: videoPublicId(v.slug), version: String(1766100000 + i), format: "mp4", bytes: 1000000 + i,
      width: v.slug.startsWith("reel-welcome") || v.slug.startsWith("reel-grand") ? 1080 : 1920,
      height: v.slug.startsWith("reel-welcome") || v.slug.startsWith("reel-grand") ? 1920 : 1080,
      durationS: 30 + i, sha256: "0".repeat(63) + String(i), source: { name: v.source, bytes: v.sourceBytes },
    };
  });
  const youtube = Object.fromEntries(LONG_FILMS.map((f, i) => [f.driveId, `YouTubeId0${i}`]));
  return { cloudName: FAKE_CLOUD, folderMode: "dynamic", images, videos, youtube };
}
