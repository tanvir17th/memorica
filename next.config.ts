import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async redirects() {
    // D-1: the legacy .html URLs stay canonical; only /index.html moves to /.
    return [{ source: "/index.html", destination: "/", statusCode: 301 }];
  },
  async headers() {
    // Same caching as legacy/.htaccess: static assets for a year (CSS/JS carry ?v=).
    return [{ source: "/assets/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000" }] }];
  },
};

export default nextConfig;
