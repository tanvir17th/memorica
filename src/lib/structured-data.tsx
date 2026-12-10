import { siteConfig } from "@/config/site";
import { imageUrl as cloudImage, videoPosterUrl } from "@/lib/cloudinary";
import type { EventDetail, Media } from "@/lib/data/public";
import { siteEnv } from "@/lib/env";

/**
 * schema.org structured data (FR-12, D-34). Rendered as JSON-LD <script> tags in pages.
 * Only facts that are visible on the page go in, so it stays accurate for search engines.
 */

type Thing = Record<string, unknown>;

export const absoluteUrl = (path: string) => new URL(path, siteEnv().NEXT_PUBLIC_SITE_URL).toString();

const imageUrl = (m: Media) => (m.type === "video" ? videoPosterUrl(m.publicId, 1200) : cloudImage(m.publicId, { width: 1200 }));

const ORG_ID = () => absoluteUrl("/#organization");

/** The company, referenced by id from the other entities. */
export function organization(): Thing {
  const sameAs = siteConfig.socials.map((s) => s.url).filter(Boolean);
  const address = siteConfig.contact.address;
  return {
    "@type": "Organization",
    "@id": ORG_ID(),
    name: siteConfig.name,
    url: absoluteUrl("/"),
    logo: absoluteUrl("/logo.svg"),
    description: siteConfig.description,
    slogan: siteConfig.tagline,
    foundingDate: String(siteConfig.foundedYear),
    email: siteConfig.contact.email,
    telephone: siteConfig.contact.phone.href.replace(/^tel:/, ""),
    ...(sameAs.length && { sameAs }),
    ...(address && {
      address: {
        "@type": "PostalAddress",
        streetAddress: address.street,
        addressLocality: address.city,
        addressRegion: address.region,
        postalCode: address.postalCode,
        addressCountry: address.country,
      },
    }),
  };
}

export function website(): Thing {
  return { "@type": "WebSite", "@id": absoluteUrl("/#website"), name: siteConfig.name, url: absoluteUrl("/"), publisher: { "@id": ORG_ID() } };
}

export function breadcrumbs(items: { name: string; path: string }[]): Thing {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.name, item: absoluteUrl(item.path) })),
  };
}

/** An event page is a write-up of an event Memorica ran: an Article, not a ticketed Event. */
export function eventArticle(event: EventDetail): Thing {
  const path = `/events/${event.categorySlug}/${event.slug}`;
  const images = [event.cover, ...event.media.filter((m) => m.type === "image")].filter((m): m is Media => !!m).slice(0, 5).map(imageUrl);
  return {
    "@type": "Article",
    "@id": absoluteUrl(`${path}#article`),
    headline: event.title.slice(0, 110),
    description: event.summary ?? undefined,
    image: images.length ? images : undefined,
    datePublished: event.publishedAt ?? undefined,
    dateModified: event.updatedAt,
    author: { "@id": ORG_ID() },
    publisher: { "@id": ORG_ID() },
    mainEntityOfPage: absoluteUrl(path),
    articleSection: event.categoryName,
    ...(event.location && { contentLocation: { "@type": "Place", name: event.location } }),
  };
}

export function faqPage(faqs: readonly { q: string; a: string }[]): Thing {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

export function serviceList(services: readonly { title: string; description: string }[]): Thing {
  return {
    "@type": "ItemList",
    itemListElement: services.map((s, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: { "@type": "Service", name: s.title, description: s.description, provider: { "@id": ORG_ID() } },
    })),
  };
}

/** One JSON-LD script with a @graph. "<" is escaped so CMS text can't close the script tag. */
export function JsonLd({ graph }: { graph: Thing[] }) {
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
