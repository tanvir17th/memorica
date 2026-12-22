/**
 * Admin settings from the environment (.env.local locally, the Vercel project
 * settings in production). Errors name the setting, never its value.
 */
export class ConfigError extends Error {}

const ADMIN_PATH_RE = /^[a-z0-9][a-z0-9-]{10,62}[a-z0-9]$/;
/** Paths the public site or Next.js already use, which the admin must not shadow. */
const RESERVED = new Set(["api", "assets", "studio", "studio-preview", "_next"]);

/** The admin's address without slashes, e.g. "k3v9…". Not a secret (SEC-101), but never linked. */
export function adminPath(env: Record<string, string | undefined> = process.env): string {
  const value = env.ADMIN_PATH?.trim() ?? "";
  if (!value) throw new ConfigError("ADMIN_PATH is not set (see .env.example)");
  if (!ADMIN_PATH_RE.test(value) || RESERVED.has(value)) {
    throw new ConfigError("ADMIN_PATH must be 12-64 characters of a-z, 0-9 and - (see .env.example)");
  }
  return value;
}

/** "/<ADMIN_PATH>": the prefix of every admin URL the browser sees. */
export const adminBase = (env?: Record<string, string | undefined>) => `/${adminPath(env)}`;

export function authSecret(env: Record<string, string | undefined> = process.env): string {
  const value = env.AUTH_SECRET?.trim() ?? "";
  if (value.length < 32) throw new ConfigError("AUTH_SECRET must be set to at least 32 random characters (see .env.example)");
  return value;
}

/** Public origin used in links inside admin emails, e.g. "https://www.memorica.events". */
export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  const value = env.SITE_URL?.trim() ?? "";
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ConfigError("SITE_URL must be the site's address, e.g. https://www.memorica.events (see .env.example)");
  }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) {
    throw new ConfigError("SITE_URL must use https (http is allowed for localhost only)");
  }
  return url.origin;
}

export const isProduction = () => process.env.NODE_ENV === "production";
