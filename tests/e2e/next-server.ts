/**
 * Starts the Next.js side of the parity suite on port 4402:
 * 1. recreates a local test database (<TEST_DATABASE_URL>_e2e), migrates it
 *    and seeds it from legacy/, so every run starts from the same content;
 * 2. points its media at Cloudinary/YouTube from the media manifest (the real
 *    one once media:upload has run, else a made-up one; see media.ts);
 * 3. builds the site from that database and serves the production build.
 * It refuses anything but a local database whose name ends in _test (see
 * tests/db/helpers.ts), so it can never touch Neon or the dev database.
 */
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { config } from "dotenv";
import { migrateUp } from "../../src/db/migrator";
import { applyMediaManifest, readManifest } from "../../src/seed/media-manifest";
import { seedDatabase } from "../../src/seed/seed";
import { MANIFEST } from "./media";
import { freshTestDatabase } from "../db/helpers";

config({ path: ".env.local", quiet: true });

function run(cmd: string, args: string[], env: NodeJS.ProcessEnv): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: "inherit", env });
    const stop = () => child.kill("SIGTERM");
    process.once("SIGTERM", stop);
    process.once("SIGINT", stop);
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} ${args.join(" ")} exited with ${code}`))));
  });
}

async function main() {
  const url = await freshTestDatabase("e2e");
  await migrateUp(url);
  const seeded = await seedDatabase(url);
  console.log(`[e2e] seeded ${new URL(url).pathname.slice(1)}: ${seeded.counts.media_slots} slots, ${seeded.counts.gallery_items} gallery items`);
  // E2E_LOCAL_MEDIA=1 keeps the seed's legacy files and Drive ids (what `media:switch --revert` gives).
  if (process.env.E2E_LOCAL_MEDIA !== "1") {
    const media = await applyMediaManifest(url, MANIFEST);
    console.log(`[e2e] media on ${MANIFEST.cloudName}${readManifest() ? "" : " (made-up manifest: nothing uploaded yet)"}: ${media.images} images, ${media.videos} videos, ${media.youtube} YouTube films`);
  }
  // Never Neon, and never real email: the contact form's emails wait in the test database's outbox.
  const env = {
    ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url, CLOUDINARY_CLOUD_NAME: MANIFEST.cloudName,
    RESEND_API_KEY: "", RESEND_API_URL: "", EMAIL_FROM: "", CONTACT_TO_EMAIL: "",
    // Test-only admin address and secret (the contact form hashes IPs and seals emails with it).
    ADMIN_PATH: "studio-test-path-x7", AUTH_SECRET: randomBytes(32).toString("base64url"),
    // Canonical addresses, og:url and the sitemap are built for the production address (Sprint 7).
    SITE_URL: "https://www.memorica.events",
  };
  await run("npx", ["next", "build"], env);
  await run("npx", ["next", "start", "-p", "4402"], env);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
