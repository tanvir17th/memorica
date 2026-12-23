import { db } from "@/db/client";
import { siteUrl } from "@/server/env";
import { buildSitemap } from "@/server/sitemap";

export const dynamic = "force-dynamic";

/** GET /sitemap.xml (SEO-105): read from the database; the CDN keeps it for up to 60 s (BR-121). */
export async function GET() {
  try {
    const body = await buildSitemap(db, siteUrl());
    return new Response(body, {
      headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=60" },
    });
  } catch (e) {
    console.error("[sitemap] could not be built:", e instanceof Error ? e.message : e);
    return new Response("The sitemap is temporarily unavailable.\n", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", "retry-after": "300", "cache-control": "no-store" },
    });
  }
}
