/**
 * getStaticProps for the public pages: pages are rendered from the database
 * at build time. Sprint 5's publish action refreshes them on demand
 * (res.revalidate); if a refresh fails, Next keeps serving the last good page.
 */
import type { GetStaticProps } from "next";
import { db } from "@/db/client";
import type { PageKey } from "@/db/content";
import { loadContent } from "./load";
import { pages, type PageProps } from "./pages";

export function staticPropsFor<K extends PageKey>(page: K, bodyClass: string): GetStaticProps<PageProps<K> & { bodyClass: string }> {
  return async () => {
    const content = await loadContent(db);
    return { props: { bodyClass, ...(pages[page](content) as PageProps<K>) } };
  };
}
