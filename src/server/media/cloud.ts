/**
 * Cloudinary as the admin uses it (FR-120 to FR-123, SEC-109):
 * - the browser uploads straight to Cloudinary with parameters this server
 *   signs, so files never pass through the site's functions (Vercel limits
 *   request bodies to 4.5 MB);
 * - the server then asks Cloudinary itself what arrived (Admin API) and reads
 *   the file's first bytes, instead of trusting what the browser says;
 * - files are only ever created or deleted under memorica/site/.
 *
 * Tests swap the client with `setCloud` (no network). CLOUDINARY_UPLOAD_URL
 * and CLOUDINARY_DELIVERY_URL point it at a local stand-in in the admin e2e
 * tests; they are unset in real use.
 */
import { configFromEnv, redact, sign, type CloudinaryConfig, type ParamValue } from "@/media/cloudinary";
import { deliveryBase } from "@/data/media";

/** Everything the admin creates or deletes lives under this prefix. */
export const SITE_ROOT = "memorica/site/";
export const UPLOAD_FOLDER = "memorica/site/uploads";

export type ResourceType = "image" | "video";

export type CloudResource = {
  publicId: string;
  version: string;
  format: string;
  resourceType: ResourceType;
  bytes: number;
  width: number | null;
  height: number | null;
  duration: number | null;
  /** Embedded metadata Cloudinary reports for the stored file (EXIF/XMP/QuickTime tags). */
  metadata: Record<string, unknown>;
};

export type Cloud = {
  cloudName: string;
  uploadUrl(type: ResourceType): string;
  /** Signs direct-upload parameters (Cloudinary accepts the signature for one hour). */
  signUpload(params: Record<string, ParamValue>): { apiKey: string; timestamp: number; signature: string };
  /** What Cloudinary stored under this public id, or null if nothing (yet). */
  resource(type: ResourceType, publicId: string): Promise<CloudResource | null>;
  /** The stored file's first bytes (for the file-signature check). */
  firstBytes(type: ResourceType, publicId: string, version: string, format: string): Promise<Uint8Array>;
  /** Bytes [start, end) of the stored file as it is served (for the location checks). */
  read(type: ResourceType, publicId: string, version: string, format: string, start: number, end: number): Promise<Uint8Array>;
  /** Deletes a file and its derived versions and clears it from the CDN. */
  destroy(type: ResourceType, publicId: string): Promise<"ok" | "not found">;
  /** Public ids of every stored file of this type under the prefix (the daily integrity check, FR-127). */
  list(type: ResourceType, prefix: string): Promise<string[]>;
};

export class CloudError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}

function apiBase(): string {
  const v = process.env.CLOUDINARY_UPLOAD_URL?.trim();
  return v ? v.replace(/\/+$/, "") : "https://api.cloudinary.com";
}

const encodePath = (publicId: string) => publicId.split("/").map(encodeURIComponent).join("/");

function realCloud(cfg: CloudinaryConfig): Cloud {
  const base = `${apiBase()}/v1_1/${encodeURIComponent(cfg.cloudName)}`;
  const basic = `Basic ${Buffer.from(`${cfg.apiKey}:${cfg.apiSecret}`).toString("base64")}`;
  const fail = async (res: Response, what: string): Promise<never> => {
    const text = (await res.text().catch(() => "")).slice(0, 300);
    throw new CloudError(redact(`Cloudinary ${what}: HTTP ${res.status} ${text}`, cfg));
  };
  const timed = (ms: number) => AbortSignal.timeout(ms);

  return {
    cloudName: cfg.cloudName,
    uploadUrl: (type) => `${base}/${type}/upload`,
    signUpload(params) {
      const timestamp = Math.floor(Date.now() / 1000);
      return { apiKey: cfg.apiKey, timestamp, signature: sign({ ...params, timestamp }, cfg.apiSecret) };
    },
    async resource(type, publicId) {
      const res = await fetch(`${base}/resources/${type}/upload/${encodePath(publicId)}?media_metadata=true`, {
        headers: { authorization: basic }, signal: timed(15_000),
      });
      if (res.status === 404) return null;
      if (!res.ok) await fail(res, `resource ${publicId}`);
      const r = (await res.json()) as {
        public_id: string; version: number; format: string; resource_type: ResourceType; bytes: number;
        width?: number; height?: number; duration?: number; media_metadata?: Record<string, unknown>; image_metadata?: Record<string, unknown>;
      };
      return {
        publicId: r.public_id, version: String(r.version), format: r.format, resourceType: r.resource_type, bytes: r.bytes,
        width: r.width ?? null, height: r.height ?? null, duration: r.duration ?? null,
        metadata: { ...(r.image_metadata ?? {}), ...(r.media_metadata ?? {}) },
      };
    },
    async firstBytes(type, publicId, version, format) {
      const url = `${deliveryBase()}/${encodeURIComponent(cfg.cloudName)}/${type}/upload/v${version}/${encodePath(publicId)}.${format}`;
      const res = await fetch(url, { headers: { range: "bytes=0-63" }, signal: timed(15_000) });
      if (!res.ok || !res.body) await fail(res, `download ${publicId}`);
      // Read only the start, even if the CDN ignores the range and sends the whole file.
      const reader = res.body!.getReader();
      const out = new Uint8Array(64);
      let n = 0;
      while (n < 64) {
        const { done, value } = await reader.read();
        if (done) break;
        const take = Math.min(value.length, 64 - n);
        out.set(value.subarray(0, take), n);
        n += take;
      }
      await reader.cancel().catch(() => {});
      return out.slice(0, n);
    },
    async read(type, publicId, version, format, start, end) {
      const want = Math.max(0, end - start);
      if (!want) return new Uint8Array(0);
      const url = `${deliveryBase()}/${encodeURIComponent(cfg.cloudName)}/${type}/upload/v${version}/${encodePath(publicId)}.${format}`;
      const res = await fetch(url, { headers: { range: `bytes=${start}-${end - 1}` }, signal: timed(60_000) });
      if (!res.ok || !res.body) await fail(res, `download ${publicId}`);
      // 206: just the range. 200: the CDN sent the whole file, so skip to `start`.
      let skip = res.status === 206 ? 0 : start;
      const out = new Uint8Array(want);
      let n = 0;
      const reader = res.body!.getReader();
      while (n < want) {
        const { done, value } = await reader.read();
        if (done) break;
        let chunk = value;
        if (skip) {
          const drop = Math.min(skip, chunk.length);
          chunk = chunk.subarray(drop);
          skip -= drop;
        }
        const take = Math.min(chunk.length, want - n);
        out.set(chunk.subarray(0, take), n);
        n += take;
      }
      await reader.cancel().catch(() => {});
      return out.slice(0, n);
    },
    async destroy(type, publicId) {
      if (!publicId.startsWith(SITE_ROOT)) throw new CloudError(`Refusing to delete ${publicId}: outside ${SITE_ROOT}`, 500);
      const params = { public_id: publicId, invalidate: "true", timestamp: Math.floor(Date.now() / 1000) };
      const form = new FormData();
      for (const [k, v] of Object.entries(params)) form.append(k, String(v));
      form.append("api_key", cfg.apiKey);
      form.append("signature", sign(params, cfg.apiSecret));
      const res = await fetch(`${base}/${type}/destroy`, { method: "POST", body: form, signal: timed(30_000) });
      if (!res.ok) await fail(res, `destroy ${publicId}`);
      const r = (await res.json()) as { result?: string };
      if (r.result === "ok" || r.result === "not found") return r.result;
      throw new CloudError(`Cloudinary destroy ${publicId}: ${String(r.result).slice(0, 100)}`);
    },
    async list(type, prefix) {
      // Admin API, 500 per page: one or two calls for this site (the free plan allows 500 an hour).
      const ids: string[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < 40; page++) {
        const q = new URLSearchParams({ prefix, max_results: "500", ...(cursor ? { next_cursor: cursor } : {}) });
        const res = await fetch(`${base}/resources/${type}/upload?${q}`, { headers: { authorization: basic }, signal: timed(30_000) });
        if (!res.ok) await fail(res, `list ${type} ${prefix}`);
        const r = (await res.json()) as { resources?: { public_id: string }[]; next_cursor?: string };
        for (const x of r.resources ?? []) ids.push(x.public_id);
        cursor = r.next_cursor;
        if (!cursor) return ids;
      }
      throw new CloudError(`Cloudinary list ${type} ${prefix}: more than 20,000 files`);
    },
  };
}

let override: Cloud | null = null;
let cached: { key: string; cloud: Cloud } | null = null;

/** The Cloudinary client (from CLOUDINARY_* in the environment), or the test stand-in. */
export function cloud(): Cloud {
  if (override) return override;
  let cfg: CloudinaryConfig;
  try {
    cfg = configFromEnv();
  } catch (e) {
    throw new CloudError(`Uploads are not set up: ${(e as Error).message}`, 503);
  }
  const key = `${cfg.cloudName}\u0000${cfg.apiKey}\u0000${apiBase()}`;
  if (cached?.key !== key) cached = { key, cloud: realCloud(cfg) };
  return cached.cloud;
}

export function setCloud(c: Cloud | null) {
  override = c;
}
