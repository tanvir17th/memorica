/**
 * Starts the site for the admin end-to-end suite on port 4403:
 * 1. recreates a local test database (<TEST_DATABASE_URL>_admin_e2e),
 *    migrates it and seeds it from legacy/ (with the legacy image files, so
 *    nothing is fetched from Cloudinary);
 * 2. adds an Owner and an Editor with known test passwords and no
 *    authenticator yet (the suite goes through the first sign-in);
 * 3. builds the site from that database and serves the production build
 *    with test-only settings.
 * Only TEST_DATABASE_URL is read from .env.local; every setting the site
 * reads is given a test value here, so Next's own .env.local loading can't
 * bring in Neon, the real admin address, secrets, Cloudinary keys or the
 * Resend key (no email is ever sent from a test).
 * Builds into .next, like the parity suite: run the two suites one after
 * the other, not at the same time.
 */
import { spawn } from "node:child_process";
import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../../src/db/schema";
import { migrateUp } from "../../src/db/migrator";
import { seedDatabase } from "../../src/seed/seed";
import type { Database } from "../../src/server/db";
import { setPassword } from "../../src/server/auth/flow";
import { freshTestDatabase } from "../db/helpers";
import { ADMIN_PATH, AUTH_SECRET, EDITOR, ORIGIN, OWNER, PORT } from "./fixtures";

const local = config({ path: ".env.local", quiet: true, processEnv: {} }).parsed ?? {};
process.env.TEST_DATABASE_URL ??= local.TEST_DATABASE_URL;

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
  const url = await freshTestDatabase("admin_e2e");
  await migrateUp(url);
  await seedDatabase(url);
  const pool = new Pool({ connectionString: url, max: 2 });
  const db = drizzle(pool, { schema }) as unknown as Database;
  const now = new Date();
  for (const [id, role, u] of [["e2e-owner", "owner", OWNER], ["e2e-editor", "editor", EDITOR]] as const) {
    await db.insert(schema.admin_users).values({ id, name: u.name, email: u.email, role, status: "active", emailVerified: true, twoFactorEnabled: false, createdAt: now, updatedAt: now });
    await setPassword(db, id, u.password);
  }
  await pool.end();
  console.log(`[e2e-admin] seeded ${new URL(url).pathname.slice(1)} with an Owner and an Editor`);

  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: url,
    DATABASE_URL_UNPOOLED: url,
    ADMIN_PATH,
    AUTH_SECRET,
    SITE_URL: ORIGIN,
    REVALIDATE_ORIGIN: ORIGIN,
    CLOUDINARY_CLOUD_NAME: "test-cloud",
    CLOUDINARY_API_KEY: "test-key",
    CLOUDINARY_API_SECRET: "test-secret",
    CLOUDINARY_URL: "cloudinary://test-key:test-secret@test-cloud",
    CLOUDINARY_UPLOAD_URL: "http://127.0.0.1:9",
    // No email is sent: emails wait in the Outbox (an empty value also stops Next loading one from .env.local).
    RESEND_API_KEY: "",
    RESEND_API_URL: "",
    EMAIL_FROM: "",
    CONTACT_TO_EMAIL: "",
  };
  await run("npx", ["next", "build"], env);
  await run("npx", ["next", "start", "-p", String(PORT)], env);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
