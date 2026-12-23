import { siteUrl } from "@/server/env";
import { robotsTxt } from "@/server/sitemap";

/** Built once, at build time, from SITE_URL. */
export const dynamic = "force-static";

/** GET /robots.txt (SEO-106): everything may be crawled; points to the sitemap; never names the admin (SEC-107). */
export function GET() {
  return new Response(robotsTxt(siteUrl()), {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=3600" },
  });
}
