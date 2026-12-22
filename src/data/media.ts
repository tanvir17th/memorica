/**
 * Turns `media_assets` rows into what templates render. This is the only
 * place that knows where files live:
 * - provider "cloudinary", imported from the static site (legacy_path set):
 *   res.cloudinary.com delivery URLs with no transformation, so those files
 *   are served byte-for-byte as before (Sprint 4);
 * - provider "cloudinary", uploaded in the admin: Cloudinary resizes them and
 *   picks WebP/AVIF per browser (BR-111), `src` at most 1800 px wide (the
 *   widest the legacy pictures are) and a srcset of 480 to 2560 px, never
 *   wider than the file itself;
 * - provider "local": the legacy files under /assets (fresh seeds, rollback);
 * - videos: what the lightbox iframe loads (see `Video`).
 */
import type { CloudVariant, mediaAssets } from "@/db/schema";

type Asset = typeof mediaAssets.$inferSelect;

export type Img = {
  src: string;
  alt: string;
  width: number | null;
  height: number | null;
  /** "<src> <w>w, <variant> <w>w", or null when the asset has no larger variants. */
  srcSet: string | null;
};

/**
 * `src` goes into `data-video`, which site.js turns into the lightbox iframe:
 * a Google Drive file id (site.js builds the Drive player URL from it, as the
 * static site did), or the full https URL of another player.
 */
export type Video = { src: string; vertical: boolean };

export class MediaError extends Error {}

/** Cloudinary video player version used by the embed, pinned so the player can't change underneath the site. */
export const CLOUDINARY_PLAYER_VERSION = "4.1.8";

/** CLOUDINARY_CLOUD_NAME, or the cloud name inside CLOUDINARY_URL (cloudinary://key:secret@<cloud>). */
export function cloudName(): string {
  const name = process.env.CLOUDINARY_CLOUD_NAME?.trim() || /@([^/?#\s]+)\/?$/.exec(process.env.CLOUDINARY_URL?.trim() ?? "")?.[1];
  if (!name) throw new MediaError("CLOUDINARY_CLOUD_NAME is not set, so Cloudinary URLs can't be built");
  return name;
}

const path = (publicId: string) => publicId.split("/").map(encodeURIComponent).join("/");

/** https://res.cloudinary.com; CLOUDINARY_DELIVERY_URL points it elsewhere in the admin e2e tests only. */
export function deliveryBase(): string {
  const v = process.env.CLOUDINARY_DELIVERY_URL?.trim();
  return v ? v.replace(/\/+$/, "") : "https://res.cloudinary.com";
}

/** Delivery URL of an uploaded file, unchanged (no transformation), or with one (e.g. "c_limit,w_800,f_auto,q_auto"). */
export function cloudinaryUrl(type: "image" | "video", publicId: string, version: string | null, format: string | null, transformation?: string): string {
  return `${deliveryBase()}/${encodeURIComponent(cloudName())}/${type}/upload/${transformation ? `${transformation}/` : ""}${version ? `v${version}/` : ""}${path(publicId)}${format ? `.${format}` : ""}`;
}

/** Widths offered for pictures uploaded in the admin (BR-111). */
export const UPLOAD_WIDTHS = [480, 800, 1200, 1800, 2560] as const;
/** Width of `src` for uploaded pictures: as wide as the widest legacy picture. */
export const UPLOAD_SRC_WIDTH = 1800;

/** A picture uploaded in the admin (not one imported from the static site). */
export const isUploaded = (a: Asset) => a.provider === "cloudinary" && !a.legacyPath && !a.variants;

const sized = (a: Asset, w: number) => cloudinaryUrl("image", a.publicId!, a.providerVersion, a.format, `c_limit,w_${w},f_auto,q_auto`);

/** Small cropped preview for the admin's lists (not used on public pages). */
export function thumbUrl(a: Asset, w = 320, h = 240): string | null {
  if (a.kind === "external_video" && a.provider === "youtube" && a.publicId) return `https://i.ytimg.com/vi/${encodeURIComponent(a.publicId)}/mqdefault.jpg`;
  if (a.kind !== "image") return null;
  if (a.provider === "cloudinary" && a.publicId) return cloudinaryUrl("image", a.publicId, a.providerVersion, a.format, `c_fill,w_${w},h_${h},q_auto,f_auto`);
  if (a.provider === "local" && a.legacyPath) return `/${a.legacyPath}`;
  return null;
}

/**
 * Cloudinary's hosted player, for the lightbox iframe. It plays the uploaded
 * MP4 as is (no on-the-fly re-encoding, which would cost credits), without
 * seek-bar preview thumbnails (Cloudinary would generate a sprite from every
 * video, which also costs credits), without the Cloudinary logo and without
 * Cloudinary's viewer analytics.
 */
export function cloudinaryPlayerUrl(publicId: string): string {
  const q = new URLSearchParams({
    cloud_name: cloudName(),
    public_id: publicId,
    vpv: CLOUDINARY_PLAYER_VERSION,
    "player[show_logo]": "false",
    "player[seek_thumbnails]": "false",
    "player[cloudinary_analytics]": "false",
    "player[allow_usage_report]": "false",
    "source[source_types][0]": "mp4",
  });
  return `https://player.cloudinary.com/embed/?${q}`;
}

export function youtubePlayerUrl(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0`;
}

function url(a: Asset): string {
  if (a.provider === "cloudinary" && a.publicId) return cloudinaryUrl("image", a.publicId, a.providerVersion, a.format);
  if (a.provider === "local" && a.legacyPath) return a.legacyPath;
  throw new MediaError(`media ${a.id}: provider ${a.provider} has no URL builder`);
}

/** Larger copies by width: separate Cloudinary files, or the legacy files. */
function variants(a: Asset): (readonly [number, string])[] {
  const list = a.provider === "cloudinary"
    ? Object.entries(a.variants ?? {}).map(([w, v]: [string, CloudVariant]) => [Number(w), cloudinaryUrl("image", v.publicId, v.version, v.format)] as const)
    : Object.entries(a.legacyVariants ?? {}).map(([w, p]) => [Number(w), p] as const);
  return list.sort((x, y) => x[0] - y[0]);
}

/**
 * @param placementAlt the alt stored on the placement: null = use the asset's
 *   alt text, "" = decorative (see schema.ts).
 */
export function toImg(a: Asset, placementAlt: string | null): Img {
  if (a.kind !== "image") throw new MediaError(`media ${a.id} is a ${a.kind}, expected an image`);
  const alt = placementAlt ?? (a.isDecorative ? "" : a.altText);
  if (isUploaded(a) && a.publicId) {
    const w = a.width ?? null;
    const srcW = w ? Math.min(w, UPLOAD_SRC_WIDTH) : null;
    const widths: number[] = w ? [...UPLOAD_WIDTHS.filter((x) => x < w), ...(w <= 2560 ? [w] : [])] : [];
    return {
      src: sized(a, UPLOAD_SRC_WIDTH), alt,
      width: srcW, height: srcW && w && a.height ? Math.round((a.height * srcW) / w) : null,
      srcSet: widths.length > 1 ? widths.map((x) => `${sized(a, x)} ${x}w`).join(", ") : null,
    };
  }
  const src = url(a);
  const larger = variants(a);
  const srcSet = larger.length && a.width
    ? [`${src} ${a.width}w`, ...larger.map(([w, u]) => `${u} ${w}w`)].join(", ")
    : null;
  return { src, alt, width: a.width, height: a.height, srcSet };
}

export function toVideo(a: Asset): Video {
  const vertical = a.orientation === "portrait";
  if (a.publicId) {
    if (a.kind === "video" && a.provider === "cloudinary") return { src: cloudinaryPlayerUrl(a.publicId), vertical };
    if (a.kind === "external_video" && a.provider === "gdrive") return { src: a.publicId, vertical };
    if (a.kind === "external_video" && a.provider === "youtube") return { src: youtubePlayerUrl(a.publicId), vertical };
  }
  throw new MediaError(`media ${a.id}: unsupported video (${a.kind}/${a.provider})`);
}

/** Lookup that fails loudly when a placement points at a missing, trashed or unready asset. */
export function mediaLookup(rows: Asset[]) {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const get = (id: string | null | undefined, what: string): Asset => {
    if (!id) throw new MediaError(`${what}: no media set`);
    const a = byId.get(id);
    if (!a) throw new MediaError(`${what}: media ${id} not found`);
    if (a.status !== "ready" || a.deletedAt) throw new MediaError(`${what}: media ${id} is ${a.deletedAt ? "trashed" : a.status}`);
    return a;
  };
  return {
    img: (id: string | null | undefined, alt: string | null, what: string) => toImg(get(id, what), alt),
    optImg: (id: string | null | undefined, alt: string | null, what: string) => (id ? toImg(get(id, what), alt) : null),
    video: (id: string | null | undefined, what: string) => toVideo(get(id, what)),
  };
}
export type Media = ReturnType<typeof mediaLookup>;
