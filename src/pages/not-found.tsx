/**
 * The site's 404 page at an ordinary address. Once the admin's App Router
 * exists (Sprint 5), Next answers every 404 with the App Router's own
 * not-found page and even copies it over 404.html at build time. So the proxy
 * (src/proxy.ts) rewrites unknown addresses here with status 404, and
 * visitors keep getting the legacy 404 page, unchanged and without the
 * Next.js runtime. Same page as pages/404.tsx; refreshed with the others.
 */
import { staticPropsFor } from "@/data/static-props";
import NotFoundPage from "./404";

export const config = { runtime: "nodejs", unstable_runtimeJS: false };

export const getStaticProps = staticPropsFor("404", "page-404");

export default NotFoundPage;
