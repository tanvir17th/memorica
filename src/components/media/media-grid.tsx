"use client";

import { useState } from "react";
import { CloudImage } from "@/components/ui/cloud-image";
import type { EventDetail } from "@/lib/data/public";
import { Lightbox, PlayBadge, type LightboxItem } from "./lightbox";

/** Event detail page media: responsive grid of photos/videos opening the lightbox. */
export function MediaGrid({ media, eventTitle }: { media: EventDetail["media"]; eventTitle: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const items: LightboxItem[] = media.map((m, i) => ({ key: `${m.publicId}-${i}`, media: m, title: m.caption ?? eventTitle, caption: null }));
  return (
    <>
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {media.map((m, i) => (
          <li key={`${m.publicId}-${i}`} className={i === 0 ? "col-span-2 row-span-2" : ""}>
            <button
              type="button"
              onClick={() => setOpen(i)}
              className="gallery-item group block h-full min-h-[180px] w-full"
              aria-label={`${m.type === "video" ? "Play video" : "View photo"}: ${m.alt}`}
            >
              {/* Alt text stays on the image for image search; the button is named by the same text. */}
              <CloudImage source={m} alt={m.alt} fill sizes={i === 0 ? "(min-width: 768px) 66vw, 100vw" : "(min-width: 768px) 33vw, 50vw"} className="object-cover" />
              {m.type === "video" && <PlayBadge />}
              {m.caption && (
                <span className="overlay">
                  <span className="text-sm font-medium text-white">{m.caption}</span>
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <Lightbox items={items} index={open} onIndexChange={setOpen} />
    </>
  );
}
