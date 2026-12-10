import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/structured-data";

/**
 * robots.txt (FR-12, D-33). Production allows everything and points to the sitemap;
 * Vercel preview deployments ask crawlers to stay away so they are never indexed.
 *
 * The admin portal is deliberately NOT listed: a Disallow line would publish its secret
 * address. It is kept out of search engines by noindex meta tags and X-Robots-Tag headers.
 */
export default function robots(): MetadataRoute.Robots {
  const production = !process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production";
  if (!production) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
