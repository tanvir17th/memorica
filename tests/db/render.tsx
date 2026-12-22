/** Renders a public page from loaded content, the way the site does (shared by the DB tests). */
import * as cheerio from "cheerio";
import { renderToStaticMarkup } from "react-dom/server";
import type { Content } from "@/data/load";
import { pages } from "@/data/pages";
import { SiteLayout } from "@/components/site/SiteLayout";
import HomeView from "@/views/home";
import EventsView from "@/views/events";
import GalleryView from "@/views/gallery";
import ServicesView from "@/views/services";
import JourneyView from "@/views/journey";
import AboutView from "@/views/about";
import ContactView from "@/views/contact";

export const VIEWS = {
  index: HomeView, events: EventsView, gallery: GalleryView, services: ServicesView,
  journey: JourneyView, about: AboutView, contact: ContactView,
} as const;
export type ViewKey = keyof typeof VIEWS;

/** Page markup (header, menu, content, footer). */
export function renderHtml(page: ViewKey, c: Content): string {
  const props = pages[page](c);
  const View = VIEWS[page] as (p: typeof props) => React.ReactNode;
  return renderToStaticMarkup(<SiteLayout site={props.site}><View {...props} /></SiteLayout>);
}

export const render = (page: ViewKey, c: Content) => cheerio.load(renderHtml(page, c));
