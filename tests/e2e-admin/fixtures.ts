/**
 * Shared by the admin end-to-end server and specs. Test-only values for a
 * throwaway local database: never the ADMIN_PATH, AUTH_SECRET or accounts
 * of a real environment.
 */
export const PORT = 4403;
/** localhost (not 127.0.0.1): the production build sets Secure cookies, which browsers accept over http only on localhost. */
export const ORIGIN = `http://localhost:${PORT}`;
export const ADMIN_PATH = "studio-test-path-x7";
export const ADMIN = `${ORIGIN}/${ADMIN_PATH}`;
export const AUTH_SECRET = "e2e-only-auth-secret-not-used-anywhere-else-0123456789";
export const OWNER = { email: "owner@example.com", name: "Esha Owner", password: "e2e owner pass phrase 2026" };
export const EDITOR = { email: "editor@example.com", name: "Emon Editor", password: "e2e editor pass phrase 2026" };
export const PUBLIC_PAGES = ["/", "/about.html", "/services.html", "/events.html", "/gallery.html", "/journey.html", "/contact.html"];
