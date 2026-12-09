import { Suspense } from "react";
import { Footer } from "@/components/site/footer";
import { Header } from "@/components/site/header";
import { PreviewBanner } from "@/components/site/preview-banner";
import { RevealObserver } from "@/components/site/reveal-observer";

/** Public site chrome, shared by the (site) layout and the root 404. The admin portal (Phase 3) never renders it. */
export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-lg">
        Skip to content
      </a>
      <Header />
      <main id="main">{children}</main>
      <Footer />
      {/* Reads the pathname to re-scan after navigation; renders nothing, so no fallback is needed. */}
      <Suspense fallback={null}>
        <RevealObserver />
      </Suspense>
      {/* Reads Draft Mode per request; the static shell renders nothing here. */}
      <Suspense fallback={null}>
        <PreviewBanner />
      </Suspense>
    </>
  );
}
