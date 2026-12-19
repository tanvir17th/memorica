import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
const pool = new Pool({ connectionString: url, max: 5 });

/** Shared Drizzle client. Neon's HTTP driver is wired in for production in Sprint 3. */
export const db = drizzle(pool, { schema });
export type DB = typeof db;
