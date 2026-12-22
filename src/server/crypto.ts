/**
 * Small, standard building blocks for the admin's security code (node:crypto
 * only): random tokens, SHA-256, HMAC signatures and AES-256-GCM encryption.
 * Every key is derived from AUTH_SECRET with HKDF and a purpose label, so a
 * value signed for one purpose (say a preview link) can never pass as another
 * (say a CSRF token).
 */
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";
import { authSecret } from "./env";

export type KeyPurpose = "csrf" | "preview" | "revalidate" | "totp-secret" | "outbox" | "ip";

const keys = new Map<string, Buffer>();

function key(purpose: KeyPurpose): Buffer {
  const secret = authSecret();
  const id = `${purpose}\u0000${secret}`;
  let k = keys.get(id);
  if (!k) {
    k = Buffer.from(hkdfSync("sha256", secret, "memorica-admin", purpose, 32));
    keys.set(id, k);
  }
  return k;
}

/** URL-safe random token with `bytes` of entropy (default 256 bits). */
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");

export const sha256 = (value: string) => createHash("sha256").update(value, "utf8").digest("base64url");

export const hmac = (purpose: KeyPurpose, data: string) =>
  createHmac("sha256", key(purpose)).update(data, "utf8").digest("base64url");

/** Constant-time string comparison (different lengths compare unequal, without early exit on content). */
export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a, "utf8");
  const y = Buffer.from(b, "utf8");
  if (x.length !== y.length) {
    timingSafeEqual(x, x);
    return false;
  }
  return timingSafeEqual(x, y);
}

/** AES-256-GCM: "v1.<iv>.<ciphertext+tag>", base64url. */
export function seal(purpose: KeyPurpose, plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(purpose), iv);
  const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final(), cipher.getAuthTag()]);
  return `v1.${iv.toString("base64url")}.${body.toString("base64url")}`;
}

/** Opens what `seal` produced; null if it was tampered with or sealed with another key. */
export function open(purpose: KeyPurpose, sealed: string): string | null {
  const [v, ivText, bodyText] = sealed.split(".");
  if (v !== "v1" || !ivText || !bodyText) return null;
  try {
    const iv = Buffer.from(ivText, "base64url");
    const body = Buffer.from(bodyText, "base64url");
    if (iv.length !== 12 || body.length < 16) return null;
    const decipher = createDecipheriv("aes-256-gcm", key(purpose), iv);
    decipher.setAuthTag(body.subarray(body.length - 16));
    return Buffer.concat([decipher.update(body.subarray(0, body.length - 16)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
