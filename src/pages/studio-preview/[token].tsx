/**
 * Preview of one saved version of one item on the real page templates
 * (FR-131, SEC-119), served at /preview/<token> (see src/proxy.ts; this
 * internal address itself answers 404). Anyone holding a valid link may view
 * it, signed in or not; forged links are turned away by the proxy, withdrawn
 * or expired ones get the site's 404 page here. Never cached, never indexed.
 */
import type { GetServerSideProps } from "next";
import Head from "next/head";
import type { ReactNode } from "react";
import { PAGE_NAMES, type PageKey } from "@/admin/types";
import { SiteLayout } from "@/components/site/SiteLayout";
import type { NavKey } from "@/components/site/chrome";
import { db } from "@/db/client";
import { loadContent } from "@/data/load";
import { pages, type PageProps } from "@/data/pages";
import { renderPreview } from "@/server/content/preview";
import AboutView from "@/views/about";
import ContactView from "@/views/contact";
import EventsView from "@/views/events";
import GalleryView from "@/views/gallery";
import HomeView from "@/views/home";
import JourneyView from "@/views/journey";
import NotFoundView from "@/views/not-found";
import ServicesView from "@/views/services";

/** Like the public pages: plain HTML plus the legacy scripts, no Next.js runtime. */
export const config = { runtime: "nodejs", unstable_runtimeJS: false };

const BODY: Record<PageKey, string> = {
  index: "page-home", events: "page-events", services: "page-services", gallery: "page-gallery",
  journey: "page-journey", about: "page-about", contact: "page-contact", "404": "page-404",
};

type Banner = { label: string; page: PageKey; pages: PageKey[]; expiresAt: string; token: string; bare: boolean };
type Props =
  | { bodyClass: string; ok: true; page: PageKey; props: PageProps<PageKey>; banner: Banner }
  | { bodyClass: string; ok: false; reason: string }
  | { bodyClass: string; ok: "gone"; props: PageProps<"404"> };

export const getServerSideProps: GetServerSideProps<Props> = async ({ params, query, res }) => {
  res.setHeader("Cache-Control", "private, no-store, max-age=0");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  const token = typeof params?.token === "string" ? params.token : "";
  const page = typeof query.page === "string" ? query.page : null;
  const result = await renderPreview(db, token, page);
  if (!result) {
    // Withdrawn or expired: the site's 404 page (Next's own would be the App Router's).
    res.statusCode = 404;
    return { props: { bodyClass: "page-404", ok: "gone", props: pages["404"](await loadContent(db)) as PageProps<"404"> } };
  }
  if (!result.ok) {
    res.statusCode = 422;
    return { props: { bodyClass: "page-404", ok: false, reason: result.reason } };
  }
  return {
    props: {
      bodyClass: BODY[result.page], ok: true, page: result.page, props: result.props,
      banner: { label: result.label, page: result.page, pages: result.pages, expiresAt: result.expiresAt, token, bare: query.bare === "1" },
    },
  };
};

const NAV: Partial<Record<PageKey, NavKey>> = { index: "index", events: "events", services: "services", gallery: "gallery", journey: "journey", about: "about", contact: "contact" };

function view(page: PageKey, p: PageProps<PageKey>): ReactNode {
  switch (page) {
    case "index": return <HomeView {...(p as PageProps<"index">)} />;
    case "events": return <EventsView {...(p as PageProps<"events">)} />;
    case "services": return <ServicesView {...(p as PageProps<"services">)} />;
    case "gallery": return <GalleryView {...(p as PageProps<"gallery">)} />;
    case "journey": return <JourneyView {...(p as PageProps<"journey">)} />;
    case "about": return <AboutView {...(p as PageProps<"about">)} />;
    case "contact": return <ContactView {...(p as PageProps<"contact">)} />;
    case "404": return <NotFoundView />;
  }
}

const bar: React.CSSProperties = {
  position: "fixed", left: 12, right: 12, bottom: 12, zIndex: 2147483000, display: "flex", flexWrap: "wrap", alignItems: "center",
  gap: "6px 14px", padding: "10px 14px", background: "rgba(12, 9, 7, 0.94)", color: "#f3ece1", border: "1px solid rgba(212, 174, 110, 0.55)",
  borderRadius: 10, font: "400 13px/1.45 Jost, system-ui, sans-serif", letterSpacing: "0.01em", boxShadow: "0 8px 30px rgba(0, 0, 0, 0.45)", cursor: "auto",
};
const link: React.CSSProperties = { color: "#d4ae6e", textDecoration: "underline", cursor: "pointer" };

function PreviewBar({ b }: { b: Banner }) {
  const until = new Date(b.expiresAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });
  const href = (page: PageKey, bare = false) => `/preview/${b.token}?page=${page}${bare ? "&bare=1" : ""}`;
  return (
    <div role="status" style={bar} data-preview-bar="">
      <strong style={{ color: "#d4ae6e", fontWeight: 500 }}>Preview, not live</strong>
      <span>{b.label}</span>
      <span>Link valid until {until} (Dhaka)</span>
      {b.pages.length > 1 ? (
        <span>
          Shown on:{" "}
          {b.pages.map((p, i) => (
            <span key={p}>
              {i ? " · " : ""}
              {p === b.page ? <b style={{ fontWeight: 500 }}>{PAGE_NAMES[p]}</b> : <a style={link} href={href(p)}>{PAGE_NAMES[p]}</a>}
            </span>
          ))}
        </span>
      ) : null}
      <a style={link} href={href(b.page, true)}>Hide this bar</a>
    </div>
  );
}

export default function PreviewPage(props: Props) {
  if (props.ok === "gone") {
    return (
      <SiteLayout site={props.props.site} baseHref="/">
        <NotFoundView />
      </SiteLayout>
    );
  }
  if (!props.ok) {
    return (
      <main style={{ maxWidth: 640, margin: "15vh auto", padding: 24, font: "400 16px/1.6 Jost, system-ui, sans-serif", color: "#f3ece1" }}>
        <Head>
          <title>Preview unavailable | Memorica</title>
          <meta name="robots" content="noindex, nofollow" />
        </Head>
        <h1 style={{ fontWeight: 400 }}>This preview can&rsquo;t be shown</h1>
        <p>The saved version couldn&rsquo;t be rendered on the page: {props.reason}</p>
        <p>Fix the item in the admin and make a new preview link.</p>
      </main>
    );
  }
  const site = (props.props as { site: PageProps<"index">["site"] }).site;
  return (
    <>
      <Head>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <SiteLayout site={site} active={NAV[props.page]} baseHref="/">
        {view(props.page, props.props)}
      </SiteLayout>
      {props.banner.bare ? null : <PreviewBar b={props.banner} />}
    </>
  );
}
