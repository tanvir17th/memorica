/**
 * Admin passwords (SEC-102): argon2id with the OWASP minimum settings
 * (19 MiB, 2 passes, 1 lane), stored as a standard PHC string such as
 * "$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>". Hashing uses @noble/hashes
 * (audited, pure JS, about 80 ms here).
 */
import { argon2idAsync } from "@noble/hashes/argon2.js";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { COMMON_PASSWORDS } from "./common-passwords";

export const PASSWORD_MIN = 12;
/** Upper bound, so nobody can make the server hash megabytes (SEC-106). */
export const PASSWORD_MAX = 256;

const PARAMS = { m: 19456, t: 2, p: 1 } as const;
const HASH_LEN = 32;
const SALT_LEN = 16;

const b64 = (b: Uint8Array) => Buffer.from(b).toString("base64").replace(/=+$/, "");
const unb64 = (s: string) => Buffer.from(s, "base64");

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LEN);
  const hash = await argon2idAsync(password, salt, { ...PARAMS, dkLen: HASH_LEN, asyncTick: 10 });
  return `$argon2id$v=19$m=${PARAMS.m},t=${PARAMS.t},p=${PARAMS.p}$${b64(salt)}$${b64(hash)}`;
}

type Parsed = { m: number; t: number; p: number; salt: Buffer; hash: Buffer };

function parse(phc: string): Parsed | null {
  const m = /^\$argon2id\$v=19\$m=(\d{1,7}),t=(\d{1,3}),p=(\d{1,2})\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/.exec(phc);
  if (!m) return null;
  const parsed = { m: Number(m[1]), t: Number(m[2]), p: Number(m[3]), salt: unb64(m[4]), hash: unb64(m[5]) };
  // Refuse settings that would let a tampered row make verification absurdly slow or weak.
  if (parsed.m < 8192 || parsed.m > 262144 || parsed.t < 1 || parsed.t > 10 || parsed.p < 1 || parsed.p > 4) return null;
  if (parsed.salt.length < 8 || parsed.hash.length < 16) return null;
  return parsed;
}

export async function verifyPassword(password: string, phc: string | null | undefined): Promise<boolean> {
  const parsed = phc ? parse(phc) : null;
  if (!parsed || password.length > PASSWORD_MAX) {
    await burnTime(password);
    return false;
  }
  const hash = Buffer.from(
    await argon2idAsync(password, parsed.salt, { m: parsed.m, t: parsed.t, p: parsed.p, dkLen: parsed.hash.length, asyncTick: 10 }),
  );
  return hash.length === parsed.hash.length && timingSafeEqual(hash, parsed.hash);
}

/** True when a stored hash uses older settings and should be replaced after a successful sign-in. */
export function needsRehash(phc: string): boolean {
  const parsed = parse(phc);
  return !parsed || parsed.m !== PARAMS.m || parsed.t !== PARAMS.t || parsed.p !== PARAMS.p || parsed.hash.length !== HASH_LEN;
}

/**
 * Does the same work as a real check, so an unknown email takes as long as a
 * wrong password and the response time doesn't reveal which addresses exist.
 */
async function burnTime(password: string): Promise<void> {
  await argon2idAsync(password.slice(0, PASSWORD_MAX), randomBytes(SALT_LEN), { ...PARAMS, dkLen: HASH_LEN, asyncTick: 10 });
}
export const equalizeTiming = burnTime;

let common: Set<string> | null = null;

/**
 * Problems with a new password, in words an admin can act on; empty when it is
 * acceptable. Rules: 12-256 characters, not one of the passwords most often
 * seen in breaches, and not built from the person's own email or name.
 */
export function passwordProblems(password: string, who: { email?: string; name?: string } = {}): string[] {
  const problems: string[] = [];
  const length = [...password].length;
  if (length < PASSWORD_MIN) problems.push(`Use at least ${PASSWORD_MIN} characters.`);
  if (length > PASSWORD_MAX) problems.push(`Use at most ${PASSWORD_MAX} characters.`);
  if (length >= PASSWORD_MIN) {
    const lower = password.toLowerCase();
    common ??= new Set(COMMON_PASSWORDS);
    if (common.has(lower)) problems.push("This password appears in lists of breached passwords. Choose another.");
    else if (new Set(lower).size < 4) problems.push("Use more different characters.");
    const local = who.email?.split("@")[0]?.toLowerCase();
    const parts = [local, ...(who.name?.toLowerCase().split(/\s+/) ?? []), "memorica"].filter((x): x is string => !!x && x.length >= 4);
    if (parts.some((p) => lower.includes(p) && lower.replace(p, "").length < 8)) {
      problems.push("Don't build the password from your name, email or the company name.");
    }
  }
  return problems;
}
