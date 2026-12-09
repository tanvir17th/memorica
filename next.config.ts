import type { NextConfig } from "next";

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
  images: {
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
  },
  async redirects() {
    return Object.entries(legacyPages).map(([source, destination]) => ({
      source,
      destination,
      permanent: true,
    }));
  },
};

export default nextConfig;
