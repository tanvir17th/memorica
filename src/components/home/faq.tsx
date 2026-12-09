"use client";

import { useId, useState } from "react";

export function Faq({ items }: { items: readonly { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const baseId = useId();
  return (
    <div className="fade-up space-y-4">
      {items.map((item, i) => {
        const isOpen = open === i;
        const panelId = `${baseId}-${i}`;
        return (
          <div key={item.q} className={`faq-item rounded-xl border px-6 py-1 transition-all hover:border-purple-300 ${isOpen ? "open" : ""}`}>
            <h3>
              <button
                type="button"
                className="flex w-full items-center justify-between py-4 text-left"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(isOpen ? null : i)}
              >
                <span className="flex items-center gap-5">
                  <span className="text-sm font-medium text-gray-400">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-medium text-brand-ink">{item.q}</span>
                </span>
                <span className="faq-icon ml-4 text-2xl font-light text-brand-violet" aria-hidden="true">+</span>
              </button>
            </h3>
            <div id={panelId} className="faq-content" role="region" inert={!isOpen}>
              <div>
                <p className="pb-5 pl-10 text-sm leading-relaxed text-gray-500">{item.a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
