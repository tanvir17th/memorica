/**
 * Security headers for every response (NFR-3, D-35). Imported by next.config.ts (public
 * pages) and by the proxy (admin pages, which add stricter privacy headers on top).
 *
 * CSP without nonces: nonces need every page rendered per request, which would switch off
 * the static/partial prerendering the site relies on (D-18). So inline scripts are allowed
 * (Next's own bootstrap and the JSON-LD), and everything else is locked down to this site
 * and Cloudinary: no third-party scripts, frames, form targets or plugins.
 */
const isDev = process.env.NODE_ENV !== "production";
/** Vercel's preview toolbar (comments, feedback) runs on preview deployments only. */
const isPreview = process.env.VERCEL_ENV === "preview";

const CLOUDINARY = "https://res.cloudinary.com";
const VERCEL_LIVE = isPreview ? " https://vercel.live https://*.pusher.com wss://*.pusher.com" : "";

export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}${isPreview ? " https://vercel.live" : ""}`,
  `style-src 'self' 'unsafe-inline'${isPreview ? " https://vercel.live" : ""}`,
  `img-src 'self' data: blob: ${CLOUDINARY}${isPreview ? " https://vercel.live https://vercel.com" : ""}`,
  `media-src 'self' blob: ${CLOUDINARY}`,
  `font-src 'self'${isPreview ? " https://vercel.live https://assets.vercel.com" : ""}`,
  // Studio uploads go straight from the browser to Cloudinary (D-25).
  `connect-src 'self' https://api.cloudinary.com${isDev ? " ws: wss:" : ""}${VERCEL_LIVE}`,
  // Google Maps embed on the contact page, once an address exists (open item 1).
  `frame-src 'self' https://www.google.com${isPreview ? " https://vercel.live" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "manifest-src 'self'",
  "worker-src 'self' blob:",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

export const SECURITY_HEADERS: { key: string; value: string }[] = [
  { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];
