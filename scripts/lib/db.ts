import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import type { Database } from "@/db/index";
import * as relations from "@/db/relations";
import * as tables from "@/db/schema";

config({ path: [".env.local", ".env"], quiet: true });

/** Fragments of the .env.example placeholders; a URL containing one was never filled in. */
const PLACEHOLDER_HINTS = ["USER:PASSWORD", "ep-xxxx", "REGION.aws"];

/**
 * Neon connection strings use sslmode=require. pg currently treats that as
 * verify-full (full certificate + hostname check) but warns it will weaken to
 * libpq semantics in its next major. Pin today's stricter behaviour explicitly.
 */
function pinStrictSsl(url: string): string {
  const parsed = new URL(url);
  const mode = parsed.searchParams.get("sslmode");
  if (mode === "require" || mode === "prefer" || mode === "verify-ca") parsed.searchParams.set("sslmode", "verify-full");
  return parsed.toString();
}

/**
 * Scripts connect with node-postgres over the *direct* (unpooled) URL:
 * migrations need session-level features PgBouncer's transaction mode lacks.
 * Works against Neon (TLS) and a local Postgres alike.
 */
export function connect(url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL_UNPOOLED or DATABASE_URL must be set in .env.local (see .env.example).");
  if (PLACEHOLDER_HINTS.some((hint) => url.includes(hint))) {
    throw new Error(
      "The database URL in .env.local is still the placeholder from .env.example.\n" +
        "  Paste your Neon connection strings into DATABASE_URL (pooled) and DATABASE_URL_UNPOOLED (direct), then save the file.",
    );
  }
  const pool = new Pool({ connectionString: pinStrictSsl(url), max: 3 });
  const db = drizzle(pool, { schema: { ...tables, ...relations } }) as unknown as Database;
  return { db, pool, close: () => pool.end() };
}

/** Drizzle wraps driver errors as "Failed query: …"; surface the real reason underneath. */
function describe(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const cause = err.cause as (Error & { code?: string; hostname?: string }) | undefined;
  if (!cause) return err.message;
  const firstLine = err.message.split("\n")[0];
  const detail = cause.code === "ENOTFOUND" ? `cannot resolve database host "${cause.hostname}"` : cause.message;
  return `${firstLine}\n  Cause: ${detail}${cause.code ? ` (${cause.code})` : ""}`;
}

export async function run(main: () => Promise<void>) {
  try {
    await main();
  } catch (err) {
    console.error(`\n✖ ${describe(err)}`);
    process.exitCode = 1;
  }
}
