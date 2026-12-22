/**
 * Every address under /<ADMIN_PATH> that exists (the part after the prefix).
 * The proxy sends anything else to the site's standard 404 page (SEC-108), so
 * unknown admin addresses look like any other missing page.
 */
const TOKEN = "[A-Za-z0-9_-]{20,100}";
export const ADMIN_ROUTES: RegExp[] = [
  /^$/,
  /^\/login$/, /^\/login\/code$/, /^\/reset$/, new RegExp(`^/reset/${TOKEN}$`), new RegExp(`^/invite/${TOKEN}$`),
  /^\/account$/,
  /^\/content\/[a-z]{2,20}$/, /^\/content\/[a-z]{2,20}\/new$/, /^\/content\/[a-z]{2,20}\/[A-Za-z0-9_~-]{1,80}$/,
  /^\/media$/, /^\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
  /^\/requests$/, /^\/requests\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
  /^\/users$/, /^\/audit$/, /^\/outbox$/,
  /^\/api\/[A-Za-z0-9_~/-]{1,300}$/,
];

export const isAdminRoute = (rest: string) => ADMIN_ROUTES.some((re) => re.test(rest));

/** Ids in admin URLs: "." is written "~", because the proxy only sees paths without dots. */
export const encodeId = (id: string | number) => String(id).replace(/\./g, "~");
export const decodeId = (id: string) => id.replace(/~/g, ".");
