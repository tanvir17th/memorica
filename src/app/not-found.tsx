import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/site/site-shell";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

/** FR-8: branded 404 for unmatched URLs and notFound() (unknown categories/events). */
export default function NotFound() {
  return (
    <SiteShell>
      <section className="flex min-h-[70vh] flex-col items-center justify-center bg-brand-lavender px-4 py-24 text-center">
        <p className="mb-3 font-display text-7xl font-bold text-brand-violet md:text-8xl">404</p>
        <h1 className="mb-4 font-display text-3xl text-brand-navy md:text-4xl">This page has wandered off</h1>
        <p className="mx-auto mb-10 max-w-md text-gray-500">
          The page you are looking for may have moved or no longer exists. Let&apos;s get you back to something memorable.
        </p>
        <div className="flex flex-wrap justify-center gap-4">
          <Link href="/" className="inline-flex min-h-12 items-center rounded-full bg-brand-violet px-7 font-semibold text-white transition-colors hover:bg-brand-violet-dark">
            Back to home
          </Link>
          <Link href="/events" className="inline-flex min-h-12 items-center rounded-full border-2 border-brand-violet px-7 font-semibold text-brand-violet transition-colors hover:bg-brand-violet hover:text-white">
            Explore our events
          </Link>
        </div>
      </section>
    </SiteShell>
  );
}
