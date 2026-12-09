"use client";

import { useEffect, useState } from "react";
import { CloudImage } from "@/components/ui/cloud-image";
import { Icon } from "@/components/ui/icon";
import type { Testimonial } from "@/content/company";

const INTERVAL_MS = 6000;

export function Testimonials({ items }: { items: Testimonial[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const go = (n: number) => setIndex((n + items.length) % items.length);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % items.length), INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [paused, items.length]);

  return (
    <div
      className="relative"
      role="region"
      aria-roledescription="carousel"
      aria-label="Client testimonials"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="pointer-events-none absolute inset-0 -rotate-2 scale-[1.02] rounded-3xl border bg-white opacity-50" />
      <div className="pointer-events-none absolute inset-0 rotate-1 scale-[1.01] rounded-3xl border bg-white opacity-75" />
      <div className="relative rounded-3xl border bg-white p-8 shadow-sm md:p-12">
        {items.map((t, i) => (
          <figure
            key={t.name}
            className={i === index ? "animate-[fadeIn_.5s_ease]" : "hidden"}
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${items.length}`}
          >
            <div className="grid items-center gap-8 md:grid-cols-2">
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
                <CloudImage source={t.photo} fill sizes="(min-width: 768px) 40vw, 90vw" className="object-cover" />
              </div>
              <div className="space-y-5">
                <figcaption>
                  <h3 className="text-xl font-semibold">{t.name}</h3>
                  <p className="text-sm text-gray-500">{t.title}</p>
                </figcaption>
                <blockquote className="text-lg italic text-gray-700">&ldquo;{t.quote}&rdquo;</blockquote>
                <div className="flex gap-2">
                  {t.tags.map((tag) => (
                    <span key={tag} className="rounded-full bg-brand-lavender px-3 py-1 text-xs text-brand-violet">
                      {tag}
                    </span>
                  ))}
                </div>
                <p className="flex gap-1 text-amber-400" aria-label={`Rated ${t.rating} out of 5`}>
                  {"★".repeat(t.rating)}
                </p>
              </div>
            </div>
          </figure>
        ))}
        <button
          type="button"
          onClick={() => go(index - 1)}
          aria-label="Previous testimonial"
          className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-brand-violet text-white shadow-lg transition-colors hover:bg-brand-violet-dark"
        >
          <Icon name="chevron-left" size={18} />
        </button>
        <button
          type="button"
          onClick={() => go(index + 1)}
          aria-label="Next testimonial"
          className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-brand-violet text-white shadow-lg transition-colors hover:bg-brand-violet-dark"
        >
          <Icon name="chevron-right" size={18} />
        </button>
      </div>
      <div className="mt-5 flex justify-center gap-1">
        {items.map((t, i) => (
          <button key={t.name} type="button" onClick={() => go(i)} aria-label={`Show testimonial ${i + 1}`} aria-current={i === index} className="flex h-6 items-center px-1">
            <span className={`block h-2 rounded-full transition-all duration-300 ${i === index ? "w-6 bg-brand-violet" : "w-2 bg-gray-300"}`} />
          </button>
        ))}
      </div>
    </div>
  );
}
