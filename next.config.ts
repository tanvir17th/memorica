import type { NextConfig } from "next";
import { publicHeaders } from "./src/server/public-headers";

/** SEC-111 (Sprint 7). The admin and preview set their own in proxy.ts, which also adds these to the 404 page. */
const security = publicHeaders(process.env.NODE_ENV === "production");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async redirects() {
    // D-1: the legacy .html URLs stay canonical; only /index.html moves to /.
    return [{ source: "/index.html", destination: "/", statusCode: 301 }];
  },
  async headers() {
    return [
      // Same caching as legacy/.htaccess: static assets for a year (CSS/JS carry ?v=).
      { source: "/assets/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000" }, ...security] },
      { source: "/", headers: security },
      { source: "/:page(about|services|events|gallery|journey|contact).html", headers: security },
      { source: "/:file(robots\\.txt|sitemap\\.xml)", headers: security },
      { source: "/api/contact", headers: security },
    ];
  },
};

export default nextConfig;
