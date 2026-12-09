"use client";

import { imageUrl, VIDEO_POSTER_PREFIX, videoPosterUrl } from "./cloudinary";

/**
 * Global next/image loader (next.config.ts → images.loaderFile).
 *   "memorica/legacy/hero/hero1"  → Cloudinary image, resized to the requested width
 *   "video:memorica/…"            → poster frame of a Cloudinary video
 *   "/logo.svg"                    → local file from /public, served as-is
 */
export default function cloudinaryLoader({ src, width, quality }: { src: string; width: number; quality?: number }) {
  if (src.startsWith("/")) return `${src}?w=${width}`;
  if (src.startsWith(VIDEO_POSTER_PREFIX)) return videoPosterUrl(src.slice(VIDEO_POSTER_PREFIX.length), width);
  return imageUrl(src, { width, quality });
}
