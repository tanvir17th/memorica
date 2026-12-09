/**
 * Cloudinary delivery URLs. Client-safe: only the public cloud name is used.
 * f_auto picks AVIF/WebP per browser, q_auto picks the quality (NFR-1).
 */
const CLOUD = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
const BASE = `https://res.cloudinary.com/${CLOUD}`;

/** Marks a next/image src as "poster frame of this video" for the loader. */
export const VIDEO_POSTER_PREFIX = "video:";

export function imageUrl(publicId: string, { width, quality }: { width?: number; quality?: number | "auto" } = {}) {
  const t = ["f_auto", `q_${quality ?? "auto"}`, "c_limit", width ? `w_${width}` : null].filter(Boolean).join(",");
  return `${BASE}/image/upload/${t}/${publicId}`;
}

export function videoPosterUrl(publicId: string, width = 1200) {
  return `${BASE}/video/upload/so_0,f_auto,q_auto,c_limit,w_${width}/${publicId}.jpg`;
}

/** Progressive MP4/WebM chosen per browser; adaptive HLS is a Phase 4 follow-up (D-21). */
export function videoUrl(publicId: string, width = 1280) {
  return `${BASE}/video/upload/f_auto:video,q_auto,c_limit,w_${width}/${publicId}`;
}
