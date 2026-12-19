/**
 * Turns `media_assets` rows into what templates render. This is the only
 * place that knows where files live: today the legacy files under /assets
 * (provider "local"); Sprint 4 adds Cloudinary URLs here and nothing else.
 */
import type { mediaAssets } from "@/db/schema";

type Asset = typeof mediaAssets.$inferSelect;

export type Img = {
  src: string;
  alt: string;
  width: number | null;
  height: number | null;
  /** "<src> <w>w, <variant> <w>w", or null when the asset has no larger variants. */
  srcSet: string | null;
};

export type Video = { provider: "gdrive"; id: string; vertical: boolean };

export class MediaError extends Error {}

function url(a: Asset): string {
  if (a.provider === "local" && a.legacyPath) return a.legacyPath;
  throw new MediaError(`media ${a.id}: provider ${a.provider} has no URL builder yet`);
}

/**
 * @param placementAlt the alt stored on the placement: null = use the asset's
 *   alt text, "" = decorative (see schema.ts).
 */
export function toImg(a: Asset, placementAlt: string | null): Img {
  if (a.kind !== "image") throw new MediaError(`media ${a.id} is a ${a.kind}, expected an image`);
  const src = url(a);
  const variants = Object.entries(a.legacyVariants ?? {})
    .map(([w, p]) => [Number(w), p] as const)
    .sort((x, y) => x[0] - y[0]);
  const srcSet = variants.length && a.width
    ? [`${src} ${a.width}w`, ...variants.map(([w, p]) => `${p} ${w}w`)].join(", ")
    : null;
  const alt = placementAlt ?? (a.isDecorative ? "" : a.altText);
  return { src, alt, width: a.width, height: a.height, srcSet };
}

export function toVideo(a: Asset): Video {
  if (a.kind !== "external_video" || a.provider !== "gdrive" || !a.publicId) {
    throw new MediaError(`media ${a.id}: unsupported video (${a.kind}/${a.provider})`);
  }
  return { provider: "gdrive", id: a.publicId, vertical: a.orientation === "portrait" };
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
