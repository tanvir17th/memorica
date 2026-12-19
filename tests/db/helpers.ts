import { Client } from "pg";
import { isLocalDatabase } from "@/db/migrator";

/**
 * Creates (or recreates) an empty database for one test file, derived from
 * TEST_DATABASE_URL by adding a suffix. Refuses anything that is not a local
 * database whose name ends in "_test…", so it can never drop real data.
 */
export async function freshTestDatabase(suffix: string): Promise<string> {
  const base = process.env.TEST_DATABASE_URL;
  if (!base) throw new Error("TEST_DATABASE_URL is not set (see .env.example)");
  const url = new URL(base);
  const name = `${url.pathname.slice(1)}_${suffix}`;
  if (!isLocalDatabase(base) || !/_test(_[a-z0-9_]+)?$/.test(name)) {
    throw new Error(`Refusing to recreate ${name}: test databases must be local and end in _test`);
  }
  const admin = new URL(base);
  admin.pathname = "/postgres";
  const c = new Client({ connectionString: admin.toString() });
  await c.connect();
  try {
    await c.query(`drop database if exists "${name}" with (force)`);
    await c.query(`create database "${name}"`);
  } finally {
    await c.end();
  }
  url.pathname = `/${name}`;
  return url.toString();
}

export async function query<T = Record<string, unknown>>(url: string, text: string, params: unknown[] = []): Promise<T[]> {
  const c = new Client({ connectionString: url });
  await c.connect();
  try {
    await c.query("set client_min_messages = warning");
    return (await c.query(text, params)).rows as T[];
  } finally {
    await c.end();
  }
}
