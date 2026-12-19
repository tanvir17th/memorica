import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * Shared Drizzle client over node-postgres. It works unchanged with Neon's
 * pooled connection string, so no separate serverless driver is needed.
 * The pool connects lazily, on the first query.
 */
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

export const db = drizzle(pool, { schema });
export type DB = typeof db;
