"use client";

import { useEffect, useState } from "react";
import { CloudImage } from "@/components/ui/cloud-image";
import type { ContentImage } from "@/lib/legacy-assets";

const INTERVAL_MS = 4500;

/** Cross-fading hero background with dot controls; pauses for reduced-motion users. */
export function HeroSlideshow({ slides }: { slides: ContentImage[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % slides.length), INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [slides.length]);

  return (
    <>
      <div className="absolute inset-0 z-0" aria-hidden="true">
        {slides.map((slide, i) => (
          <div key={slide.src} className="absolute inset-0 transition-opacity duration-[1200ms] ease-in-out" style={{ opacity: i === index ? 1 : 0 }}>
            <CloudImage source={slide} alt="" fill priority={i === 0} sizes="100vw" className="object-cover" />
          </div>
        ))}
      </div>
      <div className="absolute bottom-64 left-1/2 z-10 flex -translate-x-1/2 gap-1" role="group" aria-label="Hero slides">
        {slides.map((slide, i) => (
          <button
            key={slide.src}
            type="button"
            onClick={() => setIndex(i)}
            aria-label={`Show slide ${i + 1} of ${slides.length}`}
            aria-current={i === index}
            className="flex h-6 w-6 items-center justify-center"
          >
            <span className="h-2 w-2 rounded-full bg-white transition-opacity" style={{ opacity: i === index ? 1 : 0.4 }} />
          </button>
        ))}
      </div>
    </>
  );
}
