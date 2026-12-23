/**
 * Per-page props, built from the loaded content. Everything returned here is
 * plain JSON (getStaticProps requires it).
 */
import type { PageKey } from "@/db/content";
import type { Content } from "./load";
import { FIXED_EVENT_TYPES } from "@/admin/contact-form";
import { seoFor } from "./seo";

/** Data every page needs for its <head>, header, menu and footer. */
function site(c: Content, page: PageKey) {
  return { meta: c.pageMeta[page], seo: seoFor(c, page), contact: c.contact, footer: c.footer, chapterCount: c.chapters.length };
}
export type SiteProps = ReturnType<typeof site>;

export const pages = {
  index: (c: Content) => ({
    site: site(c, "index"),
    ...c.home,
    chapterCount: c.chapters.length,
    slots: { manifesto: c.slot("home.manifesto"), why: c.slot("home.why"), story: c.slot("home.story"), cta: c.slot("home.cta") },
  }),

  events: (c: Content) => ({
    site: site(c, "events"),
    chapters: c.chapters,
    slots: { hero: c.slot("events.hero"), drawer: c.slot("events.drawer_placeholder"), cta: c.slot("events.cta") },
  }),

  services: (c: Content) => ({
    site: site(c, "services"),
    switches: c.items("services.switch").map((x) => ({ ...x, count: c.services[x.href === "#social" ? "social" : "events"].length })),
    social: c.services.social,
    events: c.services.events,
    slots: {
      hero: c.slot("services.hero"), introSocial: c.slot("services.intro_social"),
      introEvents: c.slot("services.intro_events"), cta: c.slot("services.cta"),
    },
  }),

  gallery: (c: Content) => ({
    site: site(c, "gallery"),
    ...c.gallery,
    slots: { hero: c.slot("gallery.hero"), cta: c.slot("gallery.cta") },
  }),

  journey: (c: Content) => ({
    site: site(c, "journey"),
    ...c.journey,
    slots: { hero: c.slot("journey.hero"), story: c.slot("journey.story"), cta: c.slot("journey.cta") },
  }),

  about: (c: Content) => ({
    site: site(c, "about"),
    figures: c.items("about.figures"),
    values: c.items("about.values"),
    leads: c.team.filter((t) => t.isLead),
    members: c.team.filter((t) => !t.isLead),
    slots: {
      hero: c.slot("about.hero"), c1: c.slot("about.collage_1"), c2: c.slot("about.collage_2"),
      c3: c.slot("about.collage_3"), cta: c.slot("about.cta"),
    },
  }),

  contact: (c: Content) => ({
    site: site(c, "contact"),
    promises: c.items("contact.promises"),
    /** BR-120: the "What are you planning?" options are the chapter types plus two fixed ones. */
    eventTypes: [...c.chapters.map((x) => x.type), ...FIXED_EVENT_TYPES],
  }),

  "404": (c: Content) => ({ site: site(c, "404") }),
} satisfies Record<PageKey, (c: Content) => { site: SiteProps }>;

export type PageProps<K extends PageKey> = ReturnType<(typeof pages)[K]>;
