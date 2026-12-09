"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const SELECTOR = ".fade-up:not(.visible),.fade-left:not(.visible),.fade-right:not(.visible),.card-anim:not(.visible)";

/** Adds `.visible` to reveal-on-scroll elements as they enter the viewport (re-scans after each navigation). */
export function RevealObserver() {
  const pathname = usePathname();
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.1 },
    );
    document.querySelectorAll(SELECTOR).forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [pathname]);
  return null;
}
