/**
 * Authenticator-app codes (TOTP, RFC 6238: HMAC-SHA1, 30-second steps,
 * 6 digits), the format Google Authenticator, Microsoft Authenticator, 1Password
 * and others use, plus one-time backup codes. Secrets are stored encrypted
 * (crypto.seal), backup codes only as SHA-256 hashes.
 */
import { createHmac, randomBytes, randomInt } from "node:crypto";
import { sha256 } from "../crypto";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const STEP_SECONDS = 30;
const DIGITS = 6;

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text: string): Buffer {
  const clean = text.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = ALPHABET.indexOf(ch);
    if (i < 0) throw new Error("invalid base32");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** A new secret: 160 random bits, base32 (what authenticator apps expect). */
export const generateTotpSecret = () => base32Encode(randomBytes(20));

export const stepAt = (ms: number) => Math.floor(ms / 1000 / STEP_SECONDS);

/** The code for one time step (RFC 4226 dynamic truncation). */
export function totpCode(secret: Buffer, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac("sha1", secret).update(counter).digest();
  const offset = mac[mac.length - 1] & 15;
  const bin = ((mac[offset] & 0x7f) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3];
  return String(bin % 10 ** DIGITS).padStart(DIGITS, "0");
}

/**
 * Checks a code against the current step and one step either side (clock
 * drift). Returns the matching step, or null. A step at or before
 * `lastUsedStep` is refused, so an observed code can't be replayed.
 */
export function verifyTotp(secretBase32: string, code: string, opts: { now?: number; lastUsedStep?: number | null } = {}): number | null {
  const clean = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(clean)) return null;
  const secret = base32Decode(secretBase32);
  const now = stepAt(opts.now ?? Date.now());
  let match: number | null = null;
  for (const step of [now - 1, now, now + 1]) {
    // Compare every candidate so the time taken doesn't depend on which one matched.
    if (totpCode(secret, step) === clean && match === null) match = step;
  }
  if (match === null) return null;
  if (opts.lastUsedStep != null && match <= opts.lastUsedStep) return null;
  return match;
}

export function otpauthUri(secretBase32: string, account: string, issuer = "Memorica"): string {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`;
  const q = new URLSearchParams({ secret: secretBase32, issuer, algorithm: "SHA1", digits: String(DIGITS), period: String(STEP_SECONDS) });
  return `otpauth://totp/${label}?${q}`;
}

/* ------------------------------------------------------------ backup codes */

const CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** Normalised form used for hashing: lower case, no spaces or dashes. */
export const normaliseBackupCode = (code: string) => code.toLowerCase().replace(/[\s-]/g, "");

export const looksLikeBackupCode = (code: string) => /^[a-z0-9]{10}$/.test(normaliseBackupCode(code));

/** Ten one-time codes like "k7mq2-x9tfa", and the hashes to store. */
export function generateBackupCodes(count = 10): { codes: string[]; hashes: string[] } {
  const codes = Array.from({ length: count }, () => {
    const raw = Array.from({ length: 10 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
    return `${raw.slice(0, 5)}-${raw.slice(5)}`;
  });
  return { codes, hashes: codes.map((c) => sha256(`backup:${normaliseBackupCode(c)}`)) };
}

export const hashBackupCode = (code: string) => sha256(`backup:${normaliseBackupCode(code)}`);
