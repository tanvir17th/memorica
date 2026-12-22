import type { AppProps } from "next/app";
import { useEffect } from "react";
import { LEGACY_SCRIPTS } from "@/components/site/assets";

/**
 * Dev only. `next dev` always hydrates the public pages, and site.js rewrites
 * the DOM, so in dev the legacy scripts are added once React has finished
 * hydrating (an effect runs right after that). Production ships no Next.js
 * runtime (`unstable_runtimeJS: false`): effects never run there, and
 * _document renders the legacy <script> tags as plain HTML instead.
 */
function useLegacyScriptsInDev() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const w = window as Window & { __mmLegacyScripts?: boolean };
    if (w.__mmLegacyScripts) return; // React strict mode runs effects twice in dev
    w.__mmLegacyScripts = true;
    for (const src of LEGACY_SCRIPTS) {
      const s = document.createElement("script");
      s.src = src;
      s.async = false; // keep their order, as plain tags would
      document.body.appendChild(s);
    }
  }, []);
}

export default function App({ Component, pageProps }: AppProps) {
  useLegacyScriptsInDev();
  return <Component {...pageProps} />;
}
