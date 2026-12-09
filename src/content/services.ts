import type { ContentImage } from "@/lib/legacy-assets";

/** Icon keys rendered by the shared <Icon> component (Phase 2). */
export type ServiceIcon = "users" | "play" | "activity" | "monitor" | "truck" | "utensils" | "check";

export interface Service {
  /** Anchor id on /services, e.g. /services#planning */
  slug: string;
  title: string;
  /** Detailed services show the benefit + offer list + imagery; compact ones show a card. */
  layout: "detailed" | "compact";
  description: string;
  offerings: string[];
  images: (ContentImage & { wide?: boolean })[];
  icon?: ServiceIcon;
}

/** All 10 services from the legacy services.html, in their original order (D-02). */
export const services: Service[] = [
  {
    slug: "planning",
    title: "Event Planning & Strategy",
    layout: "detailed",
    description:
      "A well-planned event is a successful event. Our strategic planning service ensures every aspect of your event is meticulously organized — from concept to execution — leaving nothing to chance.",
    offerings: [
      "Concept Development & Theme Creation",
      "Event Objectives & Goals Setting",
      "Budget Planning & Management",
      "Timeline Creation & Scheduling",
      "Venue Sourcing & Booking",
    ],
    images: [{ src: "services/service1.png", alt: "Elegantly planned event table setting", wide: true }],
  },
  {
    slug: "design",
    title: "Design & Decor",
    layout: "detailed",
    description:
      "Transform any venue into a breathtaking experience. Our creative design team crafts stunning visual environments that perfectly reflect your theme and leave guests in awe.",
    offerings: [
      "Event Design & Theme Decor",
      "Venue Layout & Seating Arrangements",
      "Floral Arrangements, Lighting & Ambiance",
      "Stage Setup & Custom Displays",
      "Branding Materials, Banners & Signboards",
    ],
    images: [
      { src: "services/service2.png", alt: "Decorated event venue", wide: true },
      { src: "services/service3.png", alt: "Floral arrangement for an event" },
    ],
  },
  {
    slug: "vendor",
    title: "Vendor Management",
    layout: "detailed",
    description:
      "We coordinate with the best vendors in the industry, ensuring seamless collaboration and top-quality service delivery. From caterers to photographers — we manage it all.",
    offerings: [
      "Caterers, Decorators & Photographers",
      "AV & Technical Setup Providers",
      "Transportation & Logistics Crew",
      "Rentals — Furniture, Tent, Linen, Vehicles",
    ],
    images: [
      { src: "services/service4.png", alt: "Live entertainment at an event" },
      { src: "services/service5.png", alt: "Audio-visual stage setup", wide: true },
    ],
  },
  {
    slug: "guest",
    title: "Guest & Audience Management",
    layout: "compact",
    icon: "users",
    description:
      "RSVP tracking, seating arrangements, crowd management, VIP hospitality, and on-site guest coordination for seamless experiences.",
    offerings: [],
    images: [],
  },
  {
    slug: "entertainment",
    title: "Entertainment & Activities",
    layout: "compact",
    icon: "play",
    description:
      "Live bands, DJs, performers, photo booths, interactive games, team-building activities, and custom entertainment packages.",
    offerings: [],
    images: [],
  },
  {
    slug: "marketing",
    title: "Marketing & Promotion",
    layout: "compact",
    icon: "activity",
    description:
      "Social media campaigns, email marketing, press releases, event registration portals, and targeted digital promotion strategies.",
    offerings: [],
    images: [],
  },
  {
    slug: "av",
    title: "Audio-Visual & Technical Support",
    layout: "compact",
    icon: "monitor",
    description:
      "Professional sound systems, lighting rigs, LED screens, streaming setup, and on-site technical support throughout the event.",
    offerings: [],
    images: [],
  },
  {
    slug: "logistics",
    title: "Logistics & Transportation",
    layout: "compact",
    icon: "truck",
    description:
      "Guest shuttles, cargo logistics, parking management, and complete transportation coordination for crew and attendees.",
    offerings: [],
    images: [],
  },
  {
    slug: "food",
    title: "Food & Beverage Coordination",
    layout: "compact",
    icon: "utensils",
    description:
      "Menu planning, catering selection, dietary accommodations, bar services, and beverage management for events of all sizes.",
    offerings: [],
    images: [],
  },
  {
    slug: "post",
    title: "Post-Event Services",
    layout: "compact",
    icon: "check",
    description:
      "Venue teardown, guest thank-you communications, event analytics, photography delivery, and comprehensive post-event reports to measure success.",
    offerings: [],
    images: [],
  },
];

/** The six image tiles in the home page "Services, Made for You" grid. */
export const homeServiceTiles: (ContentImage & { label: string; wide?: boolean; href: string })[] = [
  { label: "Event Planning & Design", src: "services/service1.png", alt: "Elegantly planned event table setting", wide: true, href: "/services#planning" },
  { label: "Decor & Ambiance", src: "services/service2.png", alt: "Decorated event venue", href: "/services#design" },
  { label: "Floral Arrangements", src: "services/service3.png", alt: "Floral arrangement for an event", href: "/services#design" },
  { label: "Entertainment", src: "services/service4.png", alt: "Live entertainment at an event", href: "/services#entertainment" },
  { label: "Audio-Visual & Tech Support", src: "services/service5.png", alt: "Audio-visual stage setup", wide: true, href: "/services#av" },
  { label: "Food & Catering", src: "services/service6.png", alt: "Catered food presentation", href: "/services#food" },
];
