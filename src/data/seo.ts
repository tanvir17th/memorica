/**
 * What search engines and link previews read from each public page (Sprint 7).
 * All of it goes inside <head>, so nothing visible changes:
 * - SEO-104: a self-referencing canonical on SITE_URL (https://www.memorica.events
 *   in production), and og:url with the same address;
 * - SEO-103: og:image as an absolute 1200×630 JPEG (Cloudinary crops the page's
 *   preview picture on the fly; BR-111), og:type, og:site_name, og:locale and
 *   twitter:card=summary_large_image;
 * - SEO-111: JSON-LD for the business on every page (LocalBusiness, schema.org's
 *   kind of Organization for a business with an address; schema.org has no
 *   EventPlanner type), the WebSite on the home page (Google shows its name as
 *   the site name), and the gallery's photos as ImageObjects.
 * Built at build time from the published content (getStaticProps), never in the
 * browser. The 404 page keeps its head exactly as before (no canonical).
 */
import { PAGE_PATHS } from "@/admin/types";
import type { ContactSettings, PageKey } from "@/db/content";
import type { mediaAssets } from "@/db/schema";
import { siteUrl } from "@/server/env";
import type { Content } from "./load";
import { cloudinaryUrl } from "./media";
import { SITE_NAME } from "./site-identity";

type Asset = typeof mediaAssets.$inferSelect;

/** Cloudinary transformation for link previews: a 1200×630 crop; the ".jpg" ending makes it a JPEG. */
export const OG_CROP = "c_fill,w_1200,h_630,q_auto";
/** The logo for search results: 900×300, readable on white. */
export const LOGO_PATH = "assets/brand/logo.png";

export type ShareImage = { url: string; width: number | null; height: number | null };
export type Seo = { url: string; image: ShareImage | null; jsonLd: string };

/** "https://…" stays as it is; "assets/x.webp" or "/assets/x.webp" gets the site's origin. */
export function absolute(value: string, origin: string): string {
  if (/^https?:\/\//i.test(value)) return value;
  return new URL(value.replace(/^\/+/, ""), `${origin}/`).href;
}

/**
 * The page's link-preview picture (page_meta.ogImage, editable in the admin):
 * - empty: none;
 * - a full http(s) address: used as it is;
 * - a site path such as "assets/img/wedding/couple-stage.webp": when that file is
 *   on Cloudinary (Sprint 4), a 1200×630 JPEG crop of it; otherwise the file's
 *   absolute address on the site.
 */
export function shareImage(value: string, origin: string, assetAt: (path: string) => Asset | null): ShareImage | null {
  const v = value.trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) return { url: v, width: null, height: null };
  const a = assetAt(v.replace(/^\/+/, ""));
  if (a && a.kind === "image" && a.provider === "cloudinary" && a.publicId) {
    return { url: cloudinaryUrl("image", a.publicId, a.providerVersion, "jpg", OG_CROP), width: 1200, height: 630 };
  }
  return { url: absolute(v, origin), width: null, height: null };
}

/**
 * The address lines of the contact settings as a PostalAddress:
 * "10, RCRC Road, Courtpara," + "Kushtia-7000, Bangladesh" -> street, town,
 * postcode and country. A shape it doesn't recognise stays one street address.
 */
export function postalAddress(lines: string[]): Record<string, string> {
  const clean = lines.map((l) => l.trim().replace(/,+$/, "").trim()).filter(Boolean);
  const last = /^(.+?)\s*-\s*(\d{4,6})\s*,\s*(.+)$/.exec(clean.at(-1) ?? "");
  if (clean.length > 1 && last) {
    return {
      "@type": "PostalAddress",
      streetAddress: clean.slice(0, -1).join(", "),
      addressLocality: last[1],
      postalCode: last[2],
      addressCountry: /^bangladesh$/i.test(last[3]) ? "BD" : last[3],
    };
  }
  return { "@type": "PostalAddress", streetAddress: clean.join(", ") };
}

/** Text for <script type="application/ld+json">: "<", ">" and "&" escaped, so it can never end the script early. */
export function jsonLdText(data: unknown): string {
  return JSON.stringify(data).replace(/[<>&\u2028\u2029]/g, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`);
}

/** The business, from the contact settings: the same details the footer and contact page show. */
export function businessNode(o: { origin: string; contact: ContactSettings; description: string; image: string | null }) {
  const home = `${o.origin}/`;
  return {
    "@type": "LocalBusiness",
    "@id": `${home}#business`,
    name: SITE_NAME,
    url: home,
    logo: absolute(LOGO_PATH, o.origin),
    ...(o.image ? { image: o.image } : {}),
    ...(o.description.trim() ? { description: o.description.trim() } : {}),
    email: o.contact.email,
    telephone: o.contact.phones[0].tel,
    address: postalAddress(o.contact.address),
    sameAs: [o.contact.facebook.url, o.contact.instagram.url],
  };
}

/** Everything a page adds to <head>; null for the 404 page, which stays as it was. */
export function seoFor(c: Content, page: PageKey, origin: string = siteUrl()): Seo | null {
  if (page === "404") return null;
  const url = absolute(PAGE_PATHS[page], origin);
  const home = `${origin}/`;
  const graph: Record<string, unknown>[] = [
    businessNode({
      origin, contact: c.contact, description: c.pageMeta.index.description,
      image: shareImage(c.pageMeta.index.ogImage, origin, c.assetAt)?.url ?? null,
    }),
  ];
  if (page === "index") {
    graph.push({ "@type": "WebSite", "@id": `${home}#website`, url: home, name: SITE_NAME, publisher: { "@id": `${home}#business` } });
  }
  if (page === "gallery") {
    graph.push({
      "@type": "ImageGallery",
      "@id": `${url}#gallery`,
      url,
      name: c.pageMeta.gallery.title,
      image: c.gallery.photos.map((p) => {
        const caption = p.caption.trim() || p.img.alt.trim();
        return { "@type": "ImageObject", contentUrl: absolute(p.img.src, origin), ...(caption ? { caption } : {}) };
      }),
    });
  }
  return {
    url,
    image: shareImage(c.pageMeta[page].ogImage, origin, c.assetAt),
    jsonLd: jsonLdText({ "@context": "https://schema.org", "@graph": graph }),
  };
}
