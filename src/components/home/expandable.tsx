"use client";

import { useId, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

/** "See More Events" panel: content stays in the DOM (crawlable) and animates open. */
export function Expandable({ children, moreLabel, lessLabel }: { children: ReactNode; moreLabel: string; lessLabel: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <div id={id} className={`expand-panel ${open ? "open" : ""}`} inert={!open}>
        <div>{children}</div>
      </div>
      <div className="mt-2 flex justify-center">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-2 rounded-full bg-brand-violet px-8 py-2.5 font-medium text-white transition-colors hover:bg-brand-violet-dark"
        >
          {open ? lessLabel : moreLabel}
          <Icon name="chevron-down" className={`transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
        </button>
      </div>
    </>
  );
}
