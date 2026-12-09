import Image from "next/image";
import { VIDEO_POSTER_PREFIX } from "@/lib/cloudinary";

/** Square-cropped preview of an image or a video's first frame (through the Cloudinary loader). */
export function Thumb({ publicId, type, alt = "", sizes = "160px", className = "" }: { publicId: string; type: "image" | "video"; alt?: string; sizes?: string; className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-lg bg-slate-100 ${className}`}>
      <Image src={type === "video" ? `${VIDEO_POSTER_PREFIX}${publicId}` : publicId} alt={alt} fill sizes={sizes} className="object-cover" />
      {type === "video" && (
        <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">Video</span>
      )}
    </div>
  );
}
