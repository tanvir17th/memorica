/**
 * npm run media:switch [-- --revert]
 *
 * Points the database's media at the files listed in
 * src/seed/media-manifest.json (Cloudinary, YouTube), in one transaction, or
 * with --revert puts them back to the legacy files and Drive ids. Running it
 * twice changes nothing. Pages pick the change up at the next build.
 * Uses DATABASE_URL_UNPOOLED (direct connection) or else DATABASE_URL.
 */
import { config } from "dotenv";
import { applyMediaManifest, readManifest, revertMediaManifest } from "../src/seed/media-manifest";

config({ path: ".env.local", quiet: true });

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set (see .env.example)");
  const m = readManifest();
  if (!m) throw new Error("src/seed/media-manifest.json does not exist yet (run npm run media:upload)");
  const revert = process.argv.includes("--revert");
  const host = new URL(url).hostname;
  const r = revert ? await revertMediaManifest(url, m) : await applyMediaManifest(url, m);
  console.log(`${revert ? "Reverted" : "Switched"} on ${host}: ${r.images} images, ${r.videos} videos, ${r.youtube} YouTube films (${r.unchanged} already done)`);
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
