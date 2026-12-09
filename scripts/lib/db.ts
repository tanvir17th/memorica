import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import type { Database } from "@/db/index";
import * as relations from "@/db/relations";
import * as tables from "@/db/schema";

config({ path: [".env.local", ".env"], quiet: true });

/**
 * Scripts connect with node-postgres over the *direct* (unpooled) URL:
 * migrations need session-level features PgBouncer's transaction mode lacks.
 * Works against Neon (TLS via sslmode=require) and a local Postgres alike.
 */
export function connect(url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL_UNPOOLED or DATABASE_URL must be set (see .env.example).");
  const pool = new Pool({ connectionString: url, max: 3 });
  const db = drizzle(pool, { schema: { ...tables, ...relations } }) as unknown as Database;
  return { db, pool, close: () => pool.end() };
}

export async function run(main: () => Promise<void>) {
  try {
    await main();
  } catch (err) {
    console.error(`\n✖ ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  }
}
