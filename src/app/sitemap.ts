import type { MetadataRoute } from "next";
import type { StaticPageKey } from "@/db/schema";
import { getSitemapData } from "@/lib/data/public";
import { absoluteUrl } from "@/lib/structured-data";

/**
 * sitemap.xml (FR-12, D-33): public pages, category pages and published events. Anything
 * marked "hide from search engines" in the CMS is left out, and so are the legal pages
 * (noindex until their real text exists). The admin portal never appears here (FR-10).
 */
const PAGES: { key: StaticPageKey; path: string; priority: number; changeFrequency: "weekly" | "monthly" }[] = [
  { key: "home", path: "/", priority: 1, changeFrequency: "weekly" },
  { key: "events", path: "/events", priority: 0.9, changeFrequency: "weekly" },
  { key: "services", path: "/services", priority: 0.8, changeFrequency: "monthly" },
  { key: "gallery", path: "/gallery", priority: 0.7, changeFrequency: "weekly" },
  { key: "about", path: "/about", priority: 0.6, changeFrequency: "monthly" },
  { key: "journey", path: "/journey", priority: 0.5, changeFrequency: "monthly" },
  { key: "contact", path: "/contact", priority: 0.7, changeFrequency: "monthly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { hiddenPages, categories, events } = await getSitemapData();
  const latest = [...events.map((e) => e.updatedAt), ...categories.map((c) => c.updatedAt)].sort().at(-1);

  return [
    ...PAGES.filter((p) => !hiddenPages.includes(p.key)).map((p) => ({
      url: absoluteUrl(p.path),
      changeFrequency: p.changeFrequency,
      priority: p.priority,
      // Listing pages change when their events do; the others are edited in code.
      ...((p.key === "events" || p.key === "home") && latest && { lastModified: latest }),
    })),
    ...categories
      .filter((c) => !c.hidden)
      .map((c) => ({
        url: absoluteUrl(`/events/${c.slug}`),
        lastModified: [c.updatedAt, ...events.filter((e) => e.category === c.slug).map((e) => e.updatedAt)].sort().at(-1),
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
    ...events
      .filter((e) => !e.hidden)
      .map((e) => ({ url: absoluteUrl(`/events/${e.category}/${e.slug}`), lastModified: e.updatedAt, changeFrequency: "monthly" as const, priority: 0.7 })),
  ];
}
