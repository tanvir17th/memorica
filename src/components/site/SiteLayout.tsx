import Head from "next/head";
import type { ReactNode } from "react";
import pageMeta from "@/content/page-meta.json";
import { Footer, Header, Menu, Modal, Overlays, type NavKey } from "./chrome";

export type PageKey = keyof typeof pageMeta;

/**
 * Every legacy page has the same structure:
 * overlays, header, mobile menu, page content, footer, media modal.
 */
export function SiteLayout({ page, active, children, baseHref }: {
  page: PageKey;
  active?: NavKey;
  children: ReactNode;
  /** The 404 page uses <base href="/"> so its relative URLs work at any depth. */
  baseHref?: string;
}) {
  const meta = pageMeta[page];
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
      <Menu />
      {children}
      <Footer />
      <Modal />
    </>
  );
}
