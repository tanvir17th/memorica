/**
 * Central business details. Everything a non-developer may need to update
 * (contact details, socials, address, hours) lives here and nowhere else —
 * every page, the footer, JSON-LD and the contact page read from this file.
 *
 * TODO(owner): values marked `null` are not known yet; the UI hides a field
 * while it is null, so nothing fake is shown to visitors.
 */
export const siteConfig = {
  name: "Memorica",
  tagline: "Crafting Moments, Creating Memories",
  description:
    "Memorica designs and manages weddings, corporate events, festive celebrations and private occasions — transforming special moments into lifelong memories.",
  /** Year the company was founded (journey timeline starts here). */
  foundedYear: 2017,

  contact: {
    // The legacy site used both memorica.event@ and memorica.events@ (D-14).
    // The footer variant appeared on every page, so it is used until confirmed.
    email: "memorica.event@gmail.com",
    phone: { display: "+880 123 456 7834", href: "tel:+8801234567834" },
    address: null as null | {
      street: string;
      city: string;
      region?: string;
      postalCode?: string;
      country: string;
    },
    /** e.g. [{ days: "Sat–Thu", hours: "10:00–19:00" }] */
    officeHours: null as null | { days: string; hours: string }[],
    /** Google Maps embed URL for the contact page (FR-7.3). */
    mapEmbedUrl: null as null | string,
  },

  /** Only entries with a real profile URL are rendered. */
  socials: [
    { platform: "facebook", label: "Facebook", url: null },
    { platform: "instagram", label: "Instagram", url: null },
    { platform: "linkedin", label: "LinkedIn", url: null },
    { platform: "x", label: "X (Twitter)", url: null },
  ] as { platform: "facebook" | "instagram" | "linkedin" | "x"; label: string; url: string | null }[],

  /** Client / partner logos for FR-1.4 and FR-5.3. Empty until real logos are supplied. */
  clientLogos: [] as { name: string; src: string; url?: string }[],

  legalLinks: [
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms & Conditions", href: "/terms" },
  ],
} as const;

export const mainNav = [
  { label: "Home", href: "/" },
  { label: "Events", href: "/events" },
  { label: "Services", href: "/services" },
  { label: "Gallery", href: "/gallery" },
  { label: "Our Journey", href: "/journey" },
  { label: "About Us", href: "/about" },
] as const;

export const primaryCta = { label: "Get Started", href: "/contact" } as const;
