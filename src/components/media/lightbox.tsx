"use client";

import { useCallback, useEffect, useRef } from "react";
import { CloudImage } from "@/components/ui/cloud-image";
import { Icon } from "@/components/ui/icon";
import { videoPosterUrl, videoUrl } from "@/lib/cloudinary";
import type { Media } from "@/lib/data/public";

export interface LightboxItem {
  key: string;
  media: Media;
  title: string;
  caption?: string | null;
}

/**
 * Accessible full-screen viewer (FR-4.3). A native <dialog> gives focus
 * trapping, Escape-to-close and an inert page behind it; ←/→ navigate.
 * Focus returns to the thumbnail that opened it.
 */
export function Lightbox({ items, index, onIndexChange }: { items: LightboxItem[]; index: number | null; onIndexChange: (i: number | null) => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const item = index === null ? null : items[index];

  const close = useCallback(() => onIndexChange(null), [onIndexChange]);
  const step = useCallback(
    (dir: 1 | -1) => index !== null && items.length > 0 && onIndexChange((index + dir + items.length) % items.length),
    [index, items.length, onIndexChange],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (item && !dialog.open) {
      openerRef.current = document.activeElement as HTMLElement | null;
      dialog.showModal();
    } else if (!item && dialog.open) {
      dialog.close();
      openerRef.current?.focus();
    }
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, step]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={item ? item.title : "Media viewer"}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === e.currentTarget && close()}
      className="m-0 h-full max-h-none w-full max-w-none bg-black/90 p-0 text-white backdrop:bg-black/60"
    >
      {item && (
        <div className="flex h-full w-full flex-col items-center justify-center gap-4 p-4 md:p-10" onClick={(e) => e.target === e.currentTarget && close()}>
          <figure className="flex max-h-full w-full flex-col items-center gap-3">
            {item.media.type === "video" ? (
              <video
                key={item.key}
                controls
                autoPlay
                playsInline
                poster={videoPosterUrl(item.media.publicId)}
                className="max-h-[80vh] max-w-[90vw] rounded-xl shadow-2xl"
              >
                <source src={videoUrl(item.media.publicId)} />
                Your browser cannot play this video.
              </video>
            ) : (
              <div className="relative h-[75vh] w-[90vw]">
                <CloudImage key={item.key} source={item.media} fill sizes="90vw" className="rounded-xl object-contain" />
              </div>
            )}
            <figcaption className="max-w-2xl text-center">
              <span className="block font-medium">{item.title}</span>
              {item.caption && item.caption !== item.title && <span className="mt-1 block text-sm text-white/70">{item.caption}</span>}
              <span className="mt-1 block text-xs text-white/50">
                {index! + 1} / {items.length}
              </span>
            </figcaption>
          </figure>
          <button type="button" onClick={close} aria-label="Close viewer" className="absolute right-4 top-4 flex h-12 w-12 items-center justify-center rounded-full bg-white/20 transition-colors hover:bg-white/40">
            <Icon name="x" />
          </button>
          {items.length > 1 && (
            <>
              <button type="button" onClick={() => step(-1)} aria-label="Previous" className="absolute left-4 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/20 transition-colors hover:bg-white/40">
                <Icon name="chevron-left" />
              </button>
              <button type="button" onClick={() => step(1)} aria-label="Next" className="absolute right-4 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/20 transition-colors hover:bg-white/40">
                <Icon name="chevron-right" />
              </button>
            </>
          )}
        </div>
      )}
    </dialog>
  );
}

/** Round play badge over video thumbnails. */
export function PlayBadge() {
  return (
    <span className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/85 pl-1 text-brand-violet shadow-lg">
        <Icon name="play" size={22} fill="currentColor" />
      </span>
    </span>
  );
}
