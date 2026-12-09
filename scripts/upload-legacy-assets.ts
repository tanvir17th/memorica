/**
 * One-time (idempotent) migration of the static site's images to Cloudinary,
 * recording each one in media_assets.
 *
 *   npm run assets:upload            upload + record
 *   npm run assets:upload -- --dry   list what would be uploaded
 *
 * Uses deterministic public IDs (memorica/legacy/…) with overwrite:false, so
 * re-running is safe: existing assets are reported back, not re-uploaded.
 */
import { stat } from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { mediaAssets } from "@/db/schema";
import { cloudinaryEnv } from "@/lib/env";
import { LEGACY_ASSETS, legacyPublicId, type LegacyAsset } from "@/lib/legacy-assets";
import { connect, run } from "./lib/db";

const LEGACY_DIR = path.resolve("legacy");
const CONCURRENCY = 4;
const dryRun = process.argv.includes("--dry");

async function mapLimit<T>(items: readonly T[], limit: number, fn: (item: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(limit, queue.length) }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await fn(item);
    }),
  );
}

run(async () => {
  // Fail fast on missing files before touching any service.
  const sizes = new Map<LegacyAsset, number>();
  for (const asset of LEGACY_ASSETS) {
    const file = path.join(LEGACY_DIR, asset);
    sizes.set(asset, (await stat(file).catch(() => { throw new Error(`Missing file: ${file}`); })).size);
  }
  const totalMb = [...sizes.values()].reduce((a, b) => a + b, 0) / 1024 / 1024;
  console.log(`${LEGACY_ASSETS.length} legacy images, ${totalMb.toFixed(1)} MB`);

  if (dryRun) {
    for (const asset of LEGACY_ASSETS) console.log(`  ${asset} → ${legacyPublicId(asset)}`);
    return;
  }

  const env = cloudinaryEnv();
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });

  const { db, close } = connect();
  let uploaded = 0;
  let existing = 0;
  const failures: string[] = [];

  try {
    await mapLimit(LEGACY_ASSETS, CONCURRENCY, async (asset) => {
      const publicId = legacyPublicId(asset);
      try {
        const res: UploadApiResponse = await cloudinary.uploader.upload(path.join(LEGACY_DIR, asset), {
          public_id: publicId,
          asset_folder: path.posix.dirname(publicId),
          resource_type: "image",
          overwrite: false,
          unique_filename: false,
        });
        const record = {
          mediaType: "image" as const,
          secureUrl: res.secure_url,
          format: res.format,
          width: res.width,
          height: res.height,
          bytes: res.bytes,
          originalFilename: path.basename(asset),
        };
        await db
          .insert(mediaAssets)
          .values({ cloudinaryPublicId: res.public_id, ...record })
          .onConflictDoUpdate({ target: mediaAssets.cloudinaryPublicId, set: record });
        if (res.existing) existing++;
        else uploaded++;
        console.log(`  ${res.existing ? "=" : "↑"} ${asset}`);
      } catch (err) {
        const message = err instanceof Error ? err.message : (err as { message?: string }).message ?? String(err);
        failures.push(`${asset}: ${message}`);
        console.log(`  ✖ ${asset}: ${message}`);
      }
    });
  } finally {
    await close();
  }

  console.log(`\n✔ ${uploaded} uploaded, ${existing} already on Cloudinary, ${failures.length} failed`);
  if (failures.length > 0) throw new Error(`Upload failures:\n${failures.join("\n")}`);
});
