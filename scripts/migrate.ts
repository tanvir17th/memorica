/**
 * npm run db:up | db:down [-- --steps N | --all] | db:status
 * Uses DATABASE_URL_UNPOOLED (Neon's direct connection, recommended for
 * schema changes) or else DATABASE_URL, from .env.local. Values are never printed.
 */
import { config } from "dotenv";
import { migrateDown, migrateUp, migrationStatus } from "../src/db/migrator";

config({ path: ".env.local", quiet: true });

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set (see .env.example)");
  const [cmd, ...rest] = process.argv.slice(2);

  if (cmd === "up") {
    const ran = await migrateUp(url);
    console.log(ran.length ? `Applied: ${ran.join(", ")}` : "Nothing to apply.");
  } else if (cmd === "down") {
    const i = rest.indexOf("--steps");
    const steps = rest.includes("--all") ? Infinity : i >= 0 ? Number(rest[i + 1]) : 1;
    const reverted = await migrateDown(url, steps, { allowRemote: process.env.ALLOW_DESTRUCTIVE === "1" });
    console.log(reverted.length ? `Reverted: ${reverted.join(", ")}` : "Nothing to revert.");
  } else if (cmd === "status") {
    for (const m of await migrationStatus(url)) {
      console.log(`${m.applied ? "[x]" : "[ ]"} ${m.tag}${m.modified ? "  (MODIFIED since applied)" : ""}`);
    }
  } else {
    throw new Error("Usage: migrate.ts up | down [--steps N | --all] | status");
  }
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
