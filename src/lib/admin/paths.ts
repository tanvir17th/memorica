/**
 * Folder the secret ADMIN_PATH is rewritten to (src/app/(admin)/admin-internal).
 * Requesting it directly is answered with a 404 by src/proxy.ts, so the only way in is the secret path.
 * No "server-only": the proxy and the admin nav import it. It is not a secret.
 */
export const ADMIN_INTERNAL_SEGMENT = "admin-internal";

/** Session cookie name; `__Secure-` makes browsers refuse it unless it is Secure (HTTPS; localhost is exempt in Chromium). */
export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Secure-memorica_admin" : "memorica_admin";
