"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { mainNav, primaryCta } from "@/config/site";

const isActive = (pathname: string | null, href: string) =>
  pathname !== null && (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

type Variant = "desktop" | "mobile";

function NavItems({ variant, pathname, onNavigate }: { variant: Variant; pathname: string | null; onNavigate?: () => void }) {
  return mainNav.map((item) => {
    const active = isActive(pathname, item.href);
    const className =
      variant === "desktop"
        ? `nav-link text-sm font-medium ${active ? "text-brand-magenta" : "text-gray-600 hover:text-gray-900"}`
        : `rounded-lg px-3 py-3 ${active ? "bg-purple-50 font-medium text-brand-magenta" : "text-gray-700 hover:bg-gray-50"}`;
    return (
      <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={className} onClick={onNavigate}>
        {item.label}
      </Link>
    );
  });
}

/** Reads the URL for the active state. Kept inside <Suspense> so dynamic routes still get a prerendered shell. */
function ActiveNavItems(props: { variant: Variant; onNavigate?: () => void }) {
  return <NavItems {...props} pathname={usePathname()} />;
}

function Nav(props: { variant: Variant; onNavigate?: () => void }) {
  return (
    <Suspense fallback={<NavItems {...props} pathname={null} />}>
      <ActiveNavItems {...props} />
    </Suspense>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <nav aria-label="Main" className="sticky top-0 z-50 bg-white/95 shadow-sm backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center" aria-label="Memorica — home" onClick={close}>
          <Image src="/logo.svg" alt="Memorica" width={148} height={56} priority className="h-10 w-auto" />
        </Link>
        <div className="hidden items-center gap-7 md:flex">
          <Nav variant="desktop" />
        </div>
        <Link
          href={primaryCta.href}
          className="hidden rounded-lg bg-brand-orchid px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-orchid-dark md:block"
        >
          {primaryCta.label}
        </Link>
        <button
          type="button"
          className="flex h-12 w-12 items-center justify-center rounded-lg transition-colors hover:bg-gray-100 md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((o) => !o)}
        >
          <Icon name={open ? "x" : "menu"} size={24} />
        </button>
      </div>
      <div id="mobile-menu" className={`mobile-menu border-t bg-white md:hidden ${open ? "open" : ""}`} inert={!open}>
        <div>
          <div className="flex flex-col gap-1 px-4 py-2">
            <Nav variant="mobile" onNavigate={close} />
            <Link href={primaryCta.href} onClick={close} className="mb-2 mt-2 rounded-lg bg-brand-orchid px-3 py-3 text-center font-medium text-white">
              {primaryCta.label}
            </Link>
          </div>
        </div>
      </div>
    </nav>
  );
}
