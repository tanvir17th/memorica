"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CloudImage } from "@/components/ui/cloud-image";
import { Icon } from "@/components/ui/icon";
import type { GalleryEntry } from "@/lib/data/public";
import { Lightbox, PlayBadge, type LightboxItem } from "./lightbox";

const layoutClass = {
  standard: "",
  wide: "col-span-2",
  large: "col-span-2 row-span-2",
} as const;

/** Filterable masonry grid (FR-4.1, FR-4.2) with the shared lightbox (FR-4.3). */
export function GalleryBrowser({ entries, filters }: { entries: GalleryEntry[]; filters: { key: string; label: string }[] }) {
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState<number | null>(null);
  const visible = useMemo(() => (filter === "all" ? entries : entries.filter((e) => e.filter === filter)), [entries, filter]);
  const items: LightboxItem[] = visible.map((e) => ({ key: e.id, media: e.media, title: e.title, caption: e.caption }));

  return (
    <>
      <div className="mb-8 flex flex-wrap justify-center gap-3" role="group" aria-label="Filter gallery">
        {[{ key: "all", label: "All Events" }, ...filters].map((f) => (
          <button
            key={f.key}
            type="button"
            className="filter-btn"
            aria-pressed={filter === f.key}
            onClick={() => {
              setFilter(f.key);
              setOpen(null);
            }}
          >
            {f.label}
          </button>
        ))}
      </div>
      <p className="sr-only" aria-live="polite">
        Showing {visible.length} {visible.length === 1 ? "item" : "items"}
      </p>

      <ul className="grid grid-flow-row-dense auto-rows-[200px] grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {visible.map((e, i) => (
          <li key={e.id} className={layoutClass[e.layout]}>
            <button
              type="button"
              onClick={() => setOpen(i)}
              className="gallery-item block h-full w-full"
              aria-label={`${e.media.type === "video" ? "Play video" : "View photo"}: ${e.title}`}
            >
              <CloudImage
                source={e.media}
                alt={e.media.alt}
                fill
                sizes={e.layout === "standard" ? "(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw" : "(min-width: 1024px) 50vw, (min-width: 768px) 66vw, 100vw"}
                className="object-cover"
              />
              {e.media.type === "video" && <PlayBadge />}
              <span className="overlay">
                <span className="text-sm font-medium text-white">{e.title}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {visible.length === 0 && <p className="py-12 text-center text-gray-500">No items in this category yet.</p>}

      <Lightbox items={items} index={open} onIndexChange={setOpen} />
      {open !== null && visible[open]?.eventHref && (
        <Link
          href={visible[open].eventHref!}
          className="fixed bottom-6 left-1/2 z-[1001] inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-white px-5 py-2 text-sm font-medium text-brand-violet shadow-lg"
        >
          View the full event <Icon name="arrow-right" size={16} />
        </Link>
      )}
    </>
  );
}
