import type { NextConfig } from "next";
import { SECURITY_HEADERS } from "./src/lib/security-headers";

/** Legacy static URLs → clean routes (D-11). Permanent = 308, treated as 301 by crawlers. */
const legacyPages: Record<string, string> = {
  "/index.html": "/",
  "/events.html": "/events",
  "/services.html": "/services",
  "/gallery.html": "/gallery",
  "/journey.html": "/journey",
  "/about.html": "/about",
  "/contact.html": "/contact",
};

const nextConfig: NextConfig = {
  poweredByHeader: false,
  /** "use cache" + cacheTag; publishing in the CMS revalidates by tag (D-18). */
  cacheComponents: true,
  /**
   * Off on purpose (D-18): an event URL not prerendered at build must render
   * fully on its first request, so crawlers get complete HTML and unknown
   * slugs get a real 404 status instead of a streamed fallback.
   */
  partialPrefetching: false,
  images: {
    loader: "custom",
    loaderFile: "./src/lib/cloudinary-loader.ts",
  },
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  async redirects() {
    return Object.entries(legacyPages).map(([source, destination]) => ({
      source,
      destination,
      // The brief asked for 301s (Next's `permanent` sends 308; search engines treat both as permanent).
      statusCode: 301 as const,
    }));
  },
};

export default nextConfig;
