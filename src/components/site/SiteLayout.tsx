import Head from "next/head";
import type { ReactNode } from "react";
import type { SiteProps } from "@/data/pages";
import { Footer, Header, Menu, Modal, Overlays, type NavKey } from "./chrome";

/**
 * Every legacy page has the same structure:
 * overlays, header, mobile menu, page content, footer, media modal.
 * Title, description and og:image come from the `page_meta` site setting.
 */
export function SiteLayout({ site, active, children, baseHref }: {
  site: SiteProps;
  active?: NavKey;
  children: ReactNode;
  /** The 404 page uses <base href="/"> so its relative URLs work at any depth. */
  baseHref?: string;
}) {
  const { meta } = site;
  return (
    <>
      <Head>
        {baseHref ? <base href={baseHref} /> : null}
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{meta.title}</title>
        <meta name="description" content={meta.description} />
        <meta property="og:title" content={meta.title} />
        <meta property="og:description" content={meta.description} />
        <meta property="og:image" content={meta.ogImage} />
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
