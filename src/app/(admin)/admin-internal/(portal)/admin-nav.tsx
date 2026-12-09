"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { ADMIN_INTERNAL_SEGMENT } from "@/lib/admin/paths";

const ITEMS: { href: string; label: string; soon?: string }[] = [
  { href: "", label: "Dashboard" },
  { href: "/events", label: "Events" },
  { href: "/categories", label: "Categories" },
  { href: "/gallery", label: "Gallery" },
  { href: "/media", label: "Media" },
  { href: "/seo", label: "SEO" },
  { href: "/inquiries", label: "Inquiries", soon: "Phase 5" },
  { href: "/account", label: "Account" },
];

function Items({ base, pathname }: { base: string; pathname: string | null }) {
  // The browser shows the secret path; during a rewrite the router may report the internal one.
  const current = pathname?.replace(new RegExp(`^/${ADMIN_INTERNAL_SEGMENT}(?=/|$)`), base) ?? null;
  return (
    <ul className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible md:pb-0">
      {ITEMS.map((item) => {
        const href = base + item.href;
        if (item.soon) {
          return (
            <li key={item.href}>
              <span className="flex items-center justify-between gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-sm text-slate-400" title={`Arrives in ${item.soon}`}>
                {item.label}
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase">Soon</span>
              </span>
            </li>
          );
        }
        // Sections stay highlighted on their sub-pages (e.g. an event's editor).
        const active = item.href === "" ? current === href : current === href || current?.startsWith(`${href}/`);
        return (
          <li key={item.href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={`block whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${active ? "bg-brand-lilac text-brand-violet" : "text-slate-600 hover:bg-slate-100"}`}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function ActiveItems({ base }: { base: string }) {
  return <Items base={base} pathname={usePathname()} />;
}

export function AdminNav({ base }: { base: string }) {
  return (
    <nav aria-label="Studio">
      <Suspense fallback={<Items base={base} pathname={null} />}>
        <ActiveItems base={base} />
      </Suspense>
    </nav>
  );
}
