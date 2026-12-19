/**
 * HTML shell for the public pages: the same <head> and end-of-body scripts as
 * every legacy page. Public pages ship no Next.js runtime in production
 * (`unstable_runtimeJS: false`), so the legacy scripts run exactly as before.
 */
import Document, { Head, Html, Main, NextScript } from "next/document";
import { LEGACY_SCRIPTS } from "@/components/site/assets";

/** Same as legacy: mark JS and returning visitors before first paint (drives preloader/curtain CSS). */
const EARLY_SCRIPT =
  "document.documentElement.classList.add('js');try{if(sessionStorage.getItem('mm-visited'))document.documentElement.classList.add('visited')}catch(e){}";

/**
 * Dev only: `next dev` always hydrates, and site.js rewrites the DOM, so in dev
 * the legacy scripts are loaded after hydration. Production renders plain tags.
 */
const DEV_LOADER = `(function(){var s=${JSON.stringify(LEGACY_SCRIPTS)};function go(){s.forEach(function(src){var e=document.createElement('script');e.src=src;e.async=false;document.body.appendChild(e)})}if(window.__NEXT_HYDRATED)go();else{var p=window.__NEXT_HYDRATED_CB;window.__NEXT_HYDRATED_CB=function(){p&&p();go()}}})();`;

export default class SiteDocument extends Document {
  render() {
    const pageProps = (this.props.__NEXT_DATA__.props?.pageProps ?? {}) as { bodyClass?: string };
    const dev = process.env.NODE_ENV !== "production";
    return (
      <Html lang="en" suppressHydrationWarning>
        <Head>
          <meta name="theme-color" content="#0c0907" />
          <link rel="icon" type="image/png" href="assets/brand/favicon.png" />
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
          {/* eslint-disable-next-line @next/next/no-page-custom-font -- identical to legacy */}
          <link href="https://fonts.googleapis.com/css2?family=Jost:wght@300;400;500&family=Playfair+Display:ital,wght@1,400;1,500&family=Prata&family=Tiro+Bangla&display=swap" rel="stylesheet" />
          <link rel="stylesheet" href="assets/css/site.css?v=e05e963f" />
          <script dangerouslySetInnerHTML={{ __html: EARLY_SCRIPT }} />
        </Head>
        <body className={pageProps.bodyClass}>
          <Main />
          <NextScript />
          {dev ? (
            <script dangerouslySetInnerHTML={{ __html: DEV_LOADER }} />
          ) : (
            LEGACY_SCRIPTS.map((src) => <script key={src} src={src} />)
          )}
        </body>
      </Html>
    );
  }
}
