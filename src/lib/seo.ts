import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { socialImageUrl } from "@/lib/cloudinary";
import type { Media, Seo } from "@/lib/data/public";

/**
 * One place that turns a CMS SEO record (FR-12) into Next metadata. Every field is optional
 * in the CMS; anything left blank falls back to the page's own title, text and image.
 */
export function buildMetadata(
  seo: Seo | null,
  fallback: { title: string; description?: string | null; path: string; image?: Media | null; type?: "website" | "article" },
): Metadata {
  const title = seo?.metaTitle || fallback.title;
  const description = seo?.metaDescription || fallback.description?.slice(0, 160) || siteConfig.description;
  const image = seo?.ogImage ?? fallback.image ?? null;
  const images = image ? [{ url: socialImageUrl(image.publicId, image.type), width: 1200, height: 630, alt: image.alt }] : undefined;
  const keywords = seo?.focusKeywords?.split(",").map((k) => k.trim()).filter(Boolean);

  return {
    title,
    description,
    keywords: keywords?.length ? keywords : undefined,
    alternates: { canonical: seo?.canonicalUrl || fallback.path },
    openGraph: {
      title: seo?.ogTitle || title,
      description: seo?.ogDescription || description,
      url: fallback.path,
      siteName: siteConfig.name,
      type: fallback.type ?? "website",
      images,
    },
    twitter: { card: images ? "summary_large_image" : "summary" },
    robots: seo?.noIndex ? { index: false, follow: true } : undefined,
  };
}
