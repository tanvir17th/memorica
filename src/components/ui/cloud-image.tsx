import Image, { type ImageProps } from "next/image";
import { VIDEO_POSTER_PREFIX } from "@/lib/cloudinary";
import type { Media } from "@/lib/data/public";
import { legacyPublicId, type ContentImage } from "@/lib/legacy-assets";

type Source = Media | ContentImage;

const isMedia = (s: Source): s is Media => "publicId" in s;

/** Cloudinary-backed next/image: responsive srcset, AVIF/WebP, lazy by default. */
export function CloudImage({
  source,
  alt,
  ...props
}: { source: Source; alt?: string } & Omit<ImageProps, "src" | "alt">) {
  const src = isMedia(source)
    ? source.type === "video"
      ? `${VIDEO_POSTER_PREFIX}${source.publicId}`
      : source.publicId
    : legacyPublicId(source.src);
  const sizing =
    props.fill || props.width
      ? {}
      : isMedia(source) && source.width && source.height
        ? { width: source.width, height: source.height }
        : { fill: true as const };
  return <Image src={src} alt={alt ?? source.alt} {...sizing} {...props} />;
}
