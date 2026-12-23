/**
 * Test harness for the admin API: a fresh, seeded local test database per
 * file, test-only secrets, a fake Cloudinary and page refresher, and a small
 * client that calls the real request handler (`dispatch`) with cookies, the
 * CSRF header and the sign-in steps a browser would use.
 *
 * Nothing here talks to Neon, Cloudinary or YouTube.
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { randomBytes } from "node:crypto";
import { Pool } from "pg";
import * as schema from "@/db/schema";
import { migrateUp } from "@/db/migrator";
import { seedDatabase } from "@/seed/seed";
import type { Database } from "@/server/db";
import { codeStep, setPassword } from "@/server/auth/flow";
import { base32Decode, stepAt, totpCode } from "@/server/auth/totp";
import { csrfToken } from "@/server/csrf";
import { dispatch } from "@/server/http";
import { ROUTES } from "@/server/routes";
import { setRefresher, type RefreshResult } from "@/server/content/revalidate";
import { CloudError, setCloud, type Cloud, type CloudResource, type ResourceType } from "@/server/media/cloud";
import { freshTestDatabase } from "../db/helpers";
import { MINIMAL_MP4 } from "./media-fixtures";

export const ORIGIN = "http://localhost:4403";
export const TEST_ADMIN_PATH = "studio-test-path-x7";

/** Test-only configuration: never the values in .env.local. */
export function testEnv() {
  process.env.ADMIN_PATH = TEST_ADMIN_PATH;
  process.env.AUTH_SECRET = randomBytes(32).toString("base64url");
  process.env.SITE_URL = ORIGIN;
  process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
  process.env.CLOUDINARY_API_KEY = "test-key";
  process.env.CLOUDINARY_API_SECRET = "test-secret";
  delete process.env.CLOUDINARY_URL;
  delete process.env.CLOUDINARY_UPLOAD_URL;
  delete process.env.CLOUDINARY_DELIVERY_URL;
  delete process.env.REVALIDATE_ORIGIN;
  // Never real email: the sending tests pass their own settings and a local stand-in for Resend.
  for (const k of ["RESEND_API_KEY", "RESEND_API_URL", "EMAIL_FROM", "CONTACT_TO_EMAIL"]) delete process.env[k];
}

export type TestDb = { url: string; db: Database; pool: Pool; close: () => Promise<void> };

export async function adminDatabase(suffix: string): Promise<TestDb> {
  testEnv();
  const url = await freshTestDatabase(suffix);
  process.env.DATABASE_URL = url; // anything importing the shared client points here, never at Neon
  await migrateUp(url);
  await seedDatabase(url);
  const pool = new Pool({ connectionString: url, max: 4 });
  const db = drizzle(pool, { schema }) as unknown as Database;
  return { url, db, pool, close: () => pool.end() };
}

/* ------------------------------------------------------------ refresher */

export const refreshCalls: string[][] = [];
export function fakeRefresher(ok = true) {
  refreshCalls.length = 0;
  setRefresher(async (_origin, paths): Promise<RefreshResult> => {
    refreshCalls.push(paths);
    return ok ? { ok: true, refreshed: paths, failed: [] } : { ok: false, refreshed: [], failed: paths };
  });
}

/* ------------------------------------------------------------ fake Cloudinary */

/** Bytes that start like a real file of each format (enough for the signature check). */
export const MAGIC: Record<string, number[]> = {
  jpg: [0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46],
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d],
  webp: [...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBPVP8 ")],
  mp4: [0, 0, 0, 0x18, ...Buffer.from("ftypmp42"), 0, 0, 0, 0],
  html: [...Buffer.from("<html><script>")],
};

/** `content`: the whole stored file, for the location checks (defaults to just `head`). */
export type FakeFile = Omit<CloudResource, "publicId" | "resourceType" | "version"> & { head: number[]; content?: Uint8Array };

export class FakeCloud implements Cloud {
  cloudName = "test-cloud";
  files = new Map<string, FakeFile & { type: ResourceType }>();
  destroyed: string[] = [];
  signed: Record<string, unknown>[] = [];
  uploadUrl(type: ResourceType) {
    return `https://api.cloudinary.test/v1_1/test-cloud/${type}/upload`;
  }
  signUpload(params: Record<string, unknown>) {
    this.signed.push(params);
    return { apiKey: "test-key", timestamp: 1_800_000_000, signature: "sig" };
  }
  /** What "the browser uploaded" under a public id. */
  put(type: ResourceType, publicId: string, file: Partial<FakeFile> & { format: string }) {
    // Videos are a small valid MP4 unless a test gives other contents (the location check reads the file's structure).
    const content = file.content ?? (file.format === "mp4" ? MINIMAL_MP4 : undefined);
    this.files.set(publicId, {
      type, bytes: content?.length ?? 1000, width: 2400, height: 1600, duration: null, metadata: {},
      head: content ? [...content.slice(0, 16)] : MAGIC[file.format] ?? MAGIC.jpg, content, ...file,
    });
  }
  failRead = false;
  async resource(type: ResourceType, publicId: string): Promise<CloudResource | null> {
    const f = this.files.get(publicId);
    if (!f || f.type !== type) return null;
    return { publicId, version: "1700000001", format: f.format, resourceType: f.type, bytes: f.bytes, width: f.width, height: f.height, duration: f.duration, metadata: f.metadata };
  }
  async firstBytes(_type: ResourceType, publicId: string) {
    return new Uint8Array(this.files.get(publicId)?.head ?? []);
  }
  reads: string[] = [];
  async read(_type: ResourceType, publicId: string, _version: string, _format: string, start: number, end: number) {
    if (this.failRead) throw new CloudError("Cloudinary download: HTTP 503");
    const f = this.files.get(publicId);
    this.reads.push(`${publicId}:${start}-${end}`);
    return (f?.content ?? new Uint8Array(f?.head ?? [])).slice(start, end);
  }
  async destroy(_type: ResourceType, publicId: string): Promise<"ok" | "not found"> {
    if (!publicId.startsWith("memorica/site/")) throw new Error(`refused ${publicId}`);
    this.destroyed.push(publicId);
    return this.files.delete(publicId) ? "ok" : "not found";
  }
  async list(type: ResourceType, prefix: string): Promise<string[]> {
    return [...this.files.entries()].filter(([id, f]) => f.type === type && id.startsWith(prefix)).map(([id]) => id);
  }
}

export function fakeCloud(): FakeCloud {
  const c = new FakeCloud();
  setCloud(c);
  return c;
}

/* ------------------------------------------------------------ users */

export const testPassword = () => `T3st-${randomBytes(12).toString("base64url")}-pw`;

export async function makeUser(db: Database, role: "owner" | "editor", email: string, status: "active" | "disabled" = "active") {
  const id = `user-${randomBytes(6).toString("hex")}`;
  const now = new Date();
  await db.insert(schema.admin_users).values({ id, name: `${role} ${email.split("@")[0]}`, email, role, status, emailVerified: true, twoFactorEnabled: false, createdAt: now, updatedAt: now });
  const password = testPassword();
  await setPassword(db, id, password);
  return { id, email, password };
}

/* ------------------------------------------------------------ client */

export type Reply<T = Record<string, unknown>> = { status: number; body: T; headers: Headers; text: string };

const secrets = new Map<string, { secret: string; next: number }>();

export class AdminClient {
  cookies = new Map<string, string>();
  csrf: string | null = null;
  backupCodes: string[] | null = null;

  constructor(readonly db: Database, readonly ip = `10.0.0.${Math.floor(Math.random() * 200) + 2}`) {}

  request(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Request {
    const h = new Headers({ origin: ORIGIN, "x-real-ip": this.ip, "user-agent": "vitest" });
    if (this.cookies.size) h.set("cookie", [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "));
    if (this.csrf && method !== "GET") h.set("x-csrf-token", this.csrf);
    if (body !== undefined) h.set("content-type", "application/json");
    for (const [k, v] of Object.entries(headers)) h.set(k, v);
    return new Request(`${ORIGIN}/${TEST_ADMIN_PATH}/api/${path}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  }

  async call<T = Record<string, unknown>>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Reply<T>> {
    const res = await dispatch(this.request(method, path, body, headers), path.split("?")[0], ROUTES, this.db);
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(";");
      const [name, value] = [pair.slice(0, pair.indexOf("=")), pair.slice(pair.indexOf("=") + 1)];
      if (/max-age=0/i.test(c) || value === "") this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    return { status: res.status, body: parsed as T, headers: res.headers, text };
  }

  /** A TOTP code no earlier than the last one used for this account (the server refuses replays). */
  codeFor(email: string): string {
    const s = secrets.get(email)!;
    const now = stepAt(Date.now());
    const step = Math.max(s.next, now - 1);
    if (step > now + 1) throw new Error("test used too many codes in one 30-second window");
    s.next = step + 1;
    return totpCode(base32Decode(s.secret), step);
  }

  async signIn(email: string, password: string): Promise<this> {
    this.csrf = csrfToken("anon");
    const login = await this.call("POST", "auth/login", { email, password });
    if (login.status !== 200) throw new Error(`login failed: ${login.status} ${login.text}`);
    const step = await codeStep(this.db, this.cookies.get("mm_m") ?? null);
    if (step?.setup) secrets.set(email, { secret: step.setup.secret, next: stepAt(Date.now()) - 1 });
    const code = await this.call<{ backupCodes: string[] | null }>("POST", "auth/code", { code: this.codeFor(email) });
    if (code.status !== 200) throw new Error(`code failed: ${code.status} ${code.text}`);
    this.backupCodes = code.body.backupCodes;
    const session = await this.call<{ csrf: string }>("GET", "auth/session");
    this.csrf = session.body.csrf;
    return this;
  }
}

export async function signedIn(db: Database, role: "owner" | "editor", email: string) {
  const u = await makeUser(db, role, email);
  const client = await new AdminClient(db).signIn(email, u.password);
  return { ...u, client };
}
