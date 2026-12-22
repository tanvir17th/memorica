/**
 * Minimal server-side Cloudinary client: request signing, uploads and the
 * read-only Admin API calls the import scripts need (the admin panel reuses it
 * in Sprint 5). Plain fetch, no SDK. Secrets come from the environment and
 * never appear in errors or logs.
 *
 * Docs: https://cloudinary.com/documentation/authentication_signatures,
 * https://cloudinary.com/documentation/image_upload_api_reference,
 * https://cloudinary.com/documentation/admin_api
 */
import { createHash } from "node:crypto";

export type CloudinaryConfig = { cloudName: string; apiKey: string; apiSecret: string };

export const ENV_NAMES = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"] as const;

/**
 * The single-line form the Cloudinary console offers:
 * CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>. Null if absent or malformed.
 */
export function parseCloudinaryUrl(value: string | undefined): CloudinaryConfig | null {
  const m = /^cloudinary:\/\/([^:@\s]+):([^@\s]+)@([^/?#\s]+)\/?$/.exec(value?.trim() ?? "");
  return m ? { apiKey: decodeURIComponent(m[1]), apiSecret: decodeURIComponent(m[2]), cloudName: m[3] } : null;
}

/**
 * Reads the three CLOUDINARY_* variables, or else CLOUDINARY_URL. The error
 * names what is missing, never any value.
 */
export function configFromEnv(env: Record<string, string | undefined> = process.env): CloudinaryConfig {
  const missing = ENV_NAMES.filter((n) => !env[n]?.trim());
  if (missing.length === ENV_NAMES.length) {
    const fromUrl = parseCloudinaryUrl(env.CLOUDINARY_URL);
    if (fromUrl) return fromUrl;
    if (env.CLOUDINARY_URL?.trim()) throw new Error("CLOUDINARY_URL in .env.local is not in the form cloudinary://<api_key>:<api_secret>@<cloud_name>");
  }
  if (missing.length) throw new Error(`Missing in .env.local: ${missing.join(", ")} (see .env.example)`);
  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME!.trim(),
    apiKey: env.CLOUDINARY_API_KEY!.trim(),
    apiSecret: env.CLOUDINARY_API_SECRET!.trim(),
  };
}

export type ParamValue = string | number | boolean | string[] | undefined;

/** Parameters that are sent but never signed. */
const UNSIGNED = new Set(["file", "cloud_name", "resource_type", "api_key"]);

/** The string Cloudinary signs: params sorted by name, `name=value` joined by `&` (arrays comma-joined). */
export function stringToSign(params: Record<string, ParamValue>): string {
  return Object.entries(params)
    .filter(([k, v]) => !UNSIGNED.has(k) && v !== undefined && v !== "")
    .map(([k, v]) => [k, Array.isArray(v) ? v.join(",") : String(v)] as const)
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
}

export function sign(params: Record<string, ParamValue>, apiSecret: string, algorithm: "sha1" | "sha256" = "sha1"): string {
  return createHash(algorithm).update(stringToSign(params) + apiSecret).digest("hex");
}

export class CloudinaryError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** Removes the key and secret from any text before it can reach a log or an error. */
export function redact(text: string, cfg: CloudinaryConfig): string {
  let out = text;
  for (const v of [cfg.apiSecret, cfg.apiKey]) if (v) out = out.split(v).join("[redacted]");
  return out;
}

async function parse<T>(res: Response, what: string, cfg: CloudinaryConfig): Promise<T> {
  const text = await res.text();
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    body = undefined;
  }
  if (!res.ok) {
    const msg = (body as { error?: { message?: string } } | undefined)?.error?.message ?? text.slice(0, 200);
    throw new CloudinaryError(redact(`${what}: HTTP ${res.status}: ${msg}`, cfg), res.status);
  }
  return body as T;
}

export type UploadResult = {
  public_id: string;
  version: number;
  format: string;
  resource_type: "image" | "video" | "raw";
  bytes: number;
  width?: number;
  height?: number;
  duration?: number;
  etag?: string;
  asset_folder?: string;
  existing?: boolean;
  secure_url: string;
};

/**
 * Signed upload of one file (up to 100 MB: larger files need chunked uploads,
 * which nothing here needs). Pass `overwrite: false` to never replace an asset.
 */
export async function upload(
  cfg: CloudinaryConfig,
  resourceType: "image" | "video",
  file: { data: Uint8Array; name: string; type: string },
  params: Record<string, ParamValue>,
): Promise<UploadResult> {
  const signed: Record<string, ParamValue> = { ...params, timestamp: Math.floor(Date.now() / 1000) };
  const form = new FormData();
  for (const [k, v] of Object.entries(signed)) {
    if (v === undefined || v === "") continue;
    form.append(k, Array.isArray(v) ? v.join(",") : String(v));
  }
  form.append("api_key", cfg.apiKey);
  form.append("signature", sign(signed, cfg.apiSecret));
  form.append("file", new Blob([new Uint8Array(file.data)], { type: file.type }), file.name);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/${resourceType}/upload`, { method: "POST", body: form });
  return parse<UploadResult>(res, `upload ${String(params.public_id ?? file.name)}`, cfg);
}

/** GET on the Admin API (Basic auth). Read-only use only in this project's scripts. */
export async function adminGet<T>(cfg: CloudinaryConfig, path: string, query: Record<string, string | number | boolean> = {}): Promise<T> {
  const q = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)]));
  const url = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/${path}${q.size ? `?${q}` : ""}`;
  const auth = Buffer.from(`${cfg.apiKey}:${cfg.apiSecret}`).toString("base64");
  const res = await fetch(url, { headers: { Authorization: `Basic ${auth}` } });
  return parse<T>(res, `GET ${path}`, cfg);
}

/** Every asset of one type whose public id starts with `prefix` (follows next_cursor). */
export async function listByPrefix(cfg: CloudinaryConfig, resourceType: "image" | "video" | "raw", prefix: string) {
  type Page = { resources: { public_id: string; version: number; bytes: number; format: string; asset_folder?: string }[]; next_cursor?: string };
  const all: Page["resources"] = [];
  let cursor: string | undefined;
  do {
    const page: Page = await adminGet(cfg, `resources/${resourceType}/upload`, { prefix, max_results: 500, ...(cursor ? { next_cursor: cursor } : {}) });
    all.push(...page.resources);
    cursor = page.next_cursor;
  } while (cursor);
  return all;
}
