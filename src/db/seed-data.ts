/**
 * Initial database content, transcribed from the legacy HTML (legacy/*.html).
 * The seed only fills gaps — re-running it never overwrites admin edits.
 */
import type { LegacyAsset } from "@/lib/legacy-assets";
import type { StaticPageKey } from "./schema";

export interface CategorySeed {
  slug: string;
  name: string;
  heading: string;
  description: string;
  coveredItems: string[];
  cardTags: string[];
  cover: LegacyAsset;
}

/** The 8 verticals, in the legacy display order. */
export const categorySeeds: CategorySeed[] = [
  {
    slug: "wedding",
    name: "Wedding",
    heading: "Wedding",
    description:
      "We craft the perfect wedding — from intimate ceremonies to grand receptions — with every detail thoughtfully planned to reflect your unique love story. Our team handles logistics so you can enjoy every moment.",
    coveredItems: ["Engagement", "Mehendi / Haldi Night", "Honeymoon Planning", "Wedding Ceremony", "Reception"],
    cardTags: ["Engagement", "Mehendi", "Honeymoon", "Reception"],
    cover: "events/wedding.png",
  },
  {
    slug: "corporate",
    name: "Corporate",
    heading: "Corporate Events",
    description:
      "Elevate your corporate gatherings with expert planning and flawless execution. We handle everything from venue selection to AV setup, ensuring your event leaves a lasting professional impression.",
    coveredItems: ["Conference & Seminar", "Team Building", "Award Ceremony", "Product Launch", "Executive Retreats"],
    cardTags: ["Seminar", "Product Launch", "Award Ceremony", "Trade Show"],
    cover: "events/corporate.png",
  },
  {
    slug: "festive",
    name: "Festive",
    heading: "Festive Events",
    description:
      "Create memorable celebrations that bring joy and excitement. Our team specializes in crafting unique festive experiences that capture the spirit of every occasion and leave guests with lasting memories.",
    coveredItems: ["Stage Show", "Cultural Event", "Comedy Show", "Sports Event"],
    cardTags: ["Stage Show", "Cultural Event", "Comedy Show"],
    cover: "events/festive.png",
  },
  {
    slug: "academic",
    name: "Academic",
    heading: "Academic Events",
    description:
      "From graduation ceremonies to academic conferences, we help educational institutions celebrate milestones with dignity and style. Every event is managed with precision and professionalism.",
    coveredItems: ["Graduation Ceremony", "Convocation", "Science & Cultural Fair", "Sports Meet"],
    cardTags: ["Graduation", "Convocation"],
    cover: "events/academic.png",
  },
  {
    slug: "charity",
    name: "Charity",
    heading: "Charity Events",
    description:
      "We help nonprofits and organizations host impactful charity events that inspire giving and create lasting community connections. Every detail is handled with care and professionalism.",
    coveredItems: ["Fundraising Gala", "Charity Auction", "Donation Drive", "Awareness Campaign"],
    cardTags: ["Fundraiser", "Gala Dinner"],
    cover: "events/charity.png",
  },
  {
    slug: "government",
    name: "Government",
    heading: "Government Events",
    description:
      "Professional management of government events, ensuring protocol, security, and logistics are handled with utmost precision. We bring dignity and excellence to every state occasion.",
    coveredItems: ["State Ceremony", "Public Forum", "National Day Celebration", "Policy Launch"],
    cardTags: ["State Ceremony", "Public Forum"],
    cover: "events/government.png",
  },
  {
    slug: "private",
    name: "Private",
    heading: "Private Events",
    description:
      "Your personal milestones deserve unforgettable celebrations. We bring your vision to life with personalized touches that make every moment uniquely special and deeply memorable.",
    coveredItems: ["Birthday Party", "Anniversary", "Family Reunion", "Baby Shower"],
    cardTags: ["Birthday", "Anniversary"],
    cover: "events/private.png",
  },
  {
    slug: "virtual",
    name: "Virtual",
    heading: "Virtual Events",
    description:
      "Bridge the physical divide with seamless virtual event experiences. We handle all technical aspects to ensure your online event is as engaging and professional as an in-person gathering.",
    coveredItems: ["Webinar", "Online Concert", "Virtual Conference", "Hybrid Event"],
    cardTags: ["Webinar", "Online Concert"],
    cover: "events/virtual.png",
  },
];

/**
 * The legacy events page showed five wedding photos as a "spotlight" strip.
 * They become a real, published event so the spotlight is CMS-managed (D-08).
 */
export const spotlightEventSeed = {
  categorySlug: "wedding",
  slug: "signature-wedding-showcase",
  title: "Signature Wedding Showcase",
  summary:
    "A look at the details we bring to every wedding — from the ceremony and mehendi night to the reception decor.",
  cover: "events-page/wedding-1.png" as LegacyAsset,
  media: [
    { src: "events-page/wedding-1.png", caption: "Wedding Reception" },
    { src: "events-page/wedding-2.png", caption: "Wedding Ceremony" },
    { src: "events-page/wedding-3.png", caption: "Mehendi Night" },
    { src: "events-page/wedding-4.png", caption: "Engagement Ceremony" },
    { src: "events-page/wedding-5.png", caption: "Wedding Decor" },
  ] satisfies { src: LegacyAsset; caption: string }[],
};

export interface GallerySeed {
  src: LegacyAsset;
  title: string;
  /** null = "Behind the Scenes" */
  category: string | null;
  layout?: "standard" | "wide" | "large";
}

/**
 * Legacy gallery.html in its original order, with filters corrected (D-15):
 * charity/private/academic/government/virtual photos were all filed under
 * "Festive". "Team at Work" (journey2.png) is dropped — it is byte-identical
 * to events/corporate.png, which already appears as "Corporate Event".
 */
export const gallerySeeds: GallerySeed[] = [
  { src: "events-page/wedding-1.png", title: "Wedding Reception", category: "wedding", layout: "large" },
  { src: "events-page/wedding-2.png", title: "Wedding Ceremony", category: "wedding" },
  { src: "events/corporate.png", title: "Corporate Event", category: "corporate" },
  { src: "events-page/wedding-3.png", title: "Mehendi Night", category: "wedding" },
  { src: "events/festive.png", title: "Festive Celebration", category: "festive" },
  { src: "journey/journey1.png", title: "Our Journey", category: null, layout: "large" },
  { src: "events-page/wedding-4.png", title: "Engagement Ceremony", category: "wedding" },
  { src: "services/service5.png", title: "Conference Setup", category: "corporate" },
  { src: "events/charity.png", title: "Charity Gala", category: "charity" },
  { src: "services/service1.png", title: "Elegant Table Setup", category: "corporate", layout: "large" },
  { src: "events-page/wedding-5.png", title: "Wedding Decor", category: "wedding" },
  { src: "journey/journey3.png", title: "Planning Session", category: null },
  { src: "events/private.png", title: "Private Party", category: "private" },
  { src: "journey/journey4.png", title: "Celebration Moment", category: null },
  { src: "services/service4.png", title: "Award Night", category: "corporate" },
  { src: "events/academic.png", title: "Academic Event", category: "academic" },
  { src: "services/service3.png", title: "Floral Arrangements", category: "wedding" },
  { src: "services/service2.png", title: "Venue Design", category: "corporate" },
  { src: "events/government.png", title: "Government Event", category: "government" },
  { src: "whywork.png", title: "Gathering & Celebration", category: "wedding", layout: "wide" },
  { src: "services/service6.png", title: "Catering & Food", category: "corporate" },
  { src: "events/virtual.png", title: "Virtual Event", category: "virtual" },
];

/** Default SEO per static page; editable later in the admin SEO panel. */
export const pageSeoSeeds: Record<StaticPageKey, { metaTitle: string; metaDescription: string }> = {
  home: {
    metaTitle: "Memorica — Crafting Moments, Creating Memories",
    metaDescription:
      "Memorica plans and manages weddings, corporate events, festive celebrations and private occasions with end-to-end design, decor and coordination.",
  },
  events: {
    metaTitle: "Events We Craft — Weddings, Corporate & More | Memorica",
    metaDescription:
      "Explore the eight event categories Memorica manages: weddings, corporate, festive, academic, charity, government, private and virtual events.",
  },
  services: {
    metaTitle: "Event Services — Planning, Decor, AV & Catering | Memorica",
    metaDescription:
      "Planning and strategy, design and decor, vendor management, entertainment, AV, logistics, catering and post-event services — all in one place.",
  },
  gallery: {
    metaTitle: "Event Gallery | Memorica",
    metaDescription:
      "A visual journey through weddings, corporate events and celebrations crafted by the Memorica team.",
  },
  journey: {
    metaTitle: "Our Journey Since 2017 | Memorica",
    metaDescription:
      "From a small passionate team to a full-service event management company — the milestones that shaped Memorica.",
  },
  about: {
    metaTitle: "About Us — Our Vision, Values & Team | Memorica",
    metaDescription:
      "Meet the Memorica team and learn the vision and values behind every event we create.",
  },
  contact: {
    metaTitle: "Book a Consultation | Memorica",
    metaDescription:
      "Tell us about your event and book a free consultation. We respond within 24 hours with a personalised plan.",
  },
};
