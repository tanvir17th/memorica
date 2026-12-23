import Head from "next/head";
import type { ReactNode } from "react";
import type { SiteProps } from "@/data/pages";
import { OG_LOCALE, SITE_NAME } from "@/data/site-identity";
import { Footer, Header, Menu, Modal, Overlays, type NavKey } from "./chrome";

/**
 * Every legacy page has the same structure:
 * overlays, header, mobile menu, page content, footer, media modal.
 * Title, description and og:image come from the `page_meta` site setting.
 * Sprint 7 adds, in <head> only: canonical, og:url/type/site_name/locale, an
 * absolute 1200×630 og:image, twitter:card and JSON-LD (see data/seo.ts). The
 * 404 page has no `seo` and keeps exactly the legacy tags.
 */
export function SiteLayout({ site, active, children, baseHref }: {
  site: SiteProps;
  active?: NavKey;
  children: ReactNode;
  /** The 404 page uses <base href="/"> so its relative URLs work at any depth. */
  baseHref?: string;
}) {
  const { meta, seo } = site;
  const image = seo?.image;
  return (
    <>
      <Head>
        {baseHref ? <base href={baseHref} /> : null}
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{meta.title}</title>
        <meta name="description" content={meta.description} />
        {seo ? <link rel="canonical" href={seo.url} /> : null}
        <meta property="og:title" content={meta.title} />
        <meta property="og:description" content={meta.description} />
        <meta property="og:image" content={image ? image.url : meta.ogImage} />
        {image?.width ? <meta property="og:image:width" content={String(image.width)} /> : null}
        {image?.height ? <meta property="og:image:height" content={String(image.height)} /> : null}
        {seo ? <meta property="og:url" content={seo.url} /> : null}
        {seo ? <meta property="og:type" content="website" /> : null}
        {seo ? <meta property="og:site_name" content={SITE_NAME} /> : null}
        {seo ? <meta property="og:locale" content={OG_LOCALE} /> : null}
        {seo ? <meta name="twitter:card" content="summary_large_image" /> : null}
        {seo ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: seo.jsonLd }} /> : null}
      </Head>
      <Overlays />
      <Header active={active} />
      <Menu site={site} />
      {children}
      <Footer site={site} />
      <Modal />
    </>
  );
}
