import "server-only";

import { Pool as NeonPool } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool as PgPool } from "pg";
import { dbEnv } from "@/lib/env";
import * as relations from "./relations";
import * as tables from "./schema";

export const schema = { ...tables, ...relations };
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

const isLocalPostgres = (connectionString: string) => {
  const host = new URL(connectionString).hostname;
  return host === "localhost" || host === "127.0.0.1";
};

/**
 * Neon's WebSocket pool in production (supports interactive transactions,
 * needed for FR-11.2), plain node-postgres for a local Postgres in dev/CI.
 * Cached on globalThis so dev hot-reloads don't open a pool per edit.
 */
function createDb(): Database {
  const { DATABASE_URL } = dbEnv();
  if (isLocalPostgres(DATABASE_URL)) {
    return drizzlePg(new PgPool({ connectionString: DATABASE_URL, max: 5 }), { schema }) as unknown as Database;
  }
  return drizzleNeon(new NeonPool({ connectionString: DATABASE_URL }), { schema }) as unknown as Database;
}

const globalForDb = globalThis as unknown as { __memoricaDb?: Database };

export const db: Database = globalForDb.__memoricaDb ?? createDb();
if (process.env.NODE_ENV !== "production") globalForDb.__memoricaDb = db;
