import type { ReactNode } from "react";

/** Infinite horizontal scroll: renders the items twice and translates by -50%. Pauses on hover. */
export function Marquee({ items, duration = 30, gapClass = "gap-4", className = "" }: { items: ReactNode[]; duration?: number; gapClass?: string; className?: string }) {
  return (
    <div className={`overflow-hidden ${className}`}>
      <div className={`marquee ${gapClass}`} style={{ ["--marquee-duration" as string]: `${duration}s` }}>
        {items}
        <div className={`contents`} aria-hidden="true">
          {items}
        </div>
      </div>
    </div>
  );
}
