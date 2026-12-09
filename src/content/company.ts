import type { ContentImage } from "@/lib/legacy-assets";

// ─── Stats ───────────────────────────────────────────────────────────────────
// One source of truth; pages pick which ones to show (the legacy pages
// disagreed — home showed "Team Experts", about showed "Awards Won").

export const stats = {
  events: { value: "500+", label: "Events Managed" },
  clients: { value: "100+", label: "Happy Clients" },
  years: { value: "8+", label: "Years Experience" },
  team: { value: "50+", label: "Team Experts" },
  awards: { value: "15+", label: "Awards Won" },
  satisfaction: { value: "100%", label: "Client Satisfaction" },
} as const;

export const homeStats = [stats.events, stats.clients, stats.years, stats.team];
export const aboutStats = [stats.events, stats.clients, stats.years, stats.awards];

// ─── Team (about page) ───────────────────────────────────────────────────────
// TODO(owner): names below are placeholders carried over from the legacy site
// (e.g. "Bruce Wayne"); replace with real staff and add short bios (FR-5.2).

export interface TeamMember {
  name: string;
  role: string;
  bio?: string;
  photo: ContentImage;
}

export const team: TeamMember[] = [
  { name: "Bruce Wayne", role: "Lead Designer", photo: { src: "team-members/member1.png", alt: "Portrait of Bruce Wayne, Lead Designer" } },
  { name: "Zoe Parker", role: "Event Coordinator", photo: { src: "team-members/member2.png", alt: "Portrait of Zoe Parker, Event Coordinator" } },
  { name: "Liam Chen", role: "Creative Director", photo: { src: "team-members/member3.png", alt: "Portrait of Liam Chen, Creative Director" } },
  { name: "Sophia Rodriguez", role: "Project Manager", photo: { src: "team-members/member4.png", alt: "Portrait of Sophia Rodriguez, Project Manager" } },
  { name: "Ethan Nakamura", role: "Logistics Expert", photo: { src: "team-members/member5.png", alt: "Portrait of Ethan Nakamura, Logistics Expert" } },
  { name: "Olivia Singh", role: "Decor Specialist", photo: { src: "team-members/member6.png", alt: "Portrait of Olivia Singh, Decor Specialist" } },
  { name: "Noah Kim", role: "Marketing Lead", photo: { src: "team-members/member7.png", alt: "Portrait of Noah Kim, Marketing Lead" } },
  { name: "Emma Patel", role: "Client Relations", photo: { src: "team-members/member8.png", alt: "Portrait of Emma Patel, Client Relations" } },
];

// ─── Testimonials (home page) ────────────────────────────────────────────────
// clients/*.png are photos of the people quoted, not company logos (D-13).

export interface Testimonial {
  name: string;
  title: string;
  quote: string;
  tags: string[];
  rating: 1 | 2 | 3 | 4 | 5;
  photo: ContentImage;
}

export const testimonials: Testimonial[] = [
  {
    name: "Fahim Ahmed",
    title: "Founder, Morphex",
    quote:
      "Memorica turned our wedding into a fairy tale. Every detail was perfect — the decor, timing, everything. We couldn't have asked for more.",
    tags: ["Wedding", "Reception"],
    rating: 5,
    photo: { src: "clients/client1.png", alt: "Fahim Ahmed" },
  },
  {
    name: "Sara Khan",
    title: "CEO, BrightPath Corp",
    quote:
      "Our annual corporate conference was a massive success. Memorica's professionalism and attention to detail exceeded all our expectations.",
    tags: ["Corporate", "Conference"],
    rating: 5,
    photo: { src: "clients/client2.png", alt: "Sara Khan" },
  },
  {
    name: "Rajiv Sharma",
    title: "Director, Summit Group",
    quote:
      "The birthday celebration they arranged for my daughter was absolutely magical. The team went above and beyond to make it truly special.",
    tags: ["Private Event", "Birthday"],
    rating: 5,
    photo: { src: "clients/client3.png", alt: "Rajiv Sharma" },
  },
];

// ─── Values (about page) & "Why Memorica" (home page) ────────────────────────

export const values = [
  {
    icon: "layers",
    title: "Innovation",
    text: "We constantly push the boundaries of what's possible, embracing new technologies and creative solutions to craft unforgettable experiences.",
  },
  {
    icon: "shield",
    title: "Excellence",
    text: "Every detail matters. We are committed to delivering the highest quality in every aspect of our work, ensuring each memory we create is perfect.",
  },
  {
    icon: "heart",
    title: "Passion",
    text: "Our love for what we do drives us every day. We pour our hearts into every project, treating each memory as if it were our own.",
  },
] as const;

export const whyMemorica = [
  {
    icon: "layers",
    title: "End-to-End Management",
    text: "From planning to post-event, we handle every detail so you can simply enjoy the celebration.",
  },
  {
    icon: "users",
    title: "Expert Team",
    text: "Our experienced professionals bring creativity and precision to every project they undertake.",
  },
  {
    icon: "clock",
    title: "Always On Time",
    text: "We respect your timeline and deliver flawless execution without any delays or surprises.",
  },
  {
    icon: "pen",
    title: "Tailored to You",
    text: "Every event is uniquely crafted to reflect your personal vision, style, and personality.",
  },
] as const;

export const vision = {
  intro:
    "At Memorica, we believe that every event is a story waiting to be told. Since our founding, we have dedicated ourselves to transforming ordinary occasions into extraordinary experiences, crafting moments that live in the hearts of our clients forever.",
  statement:
    "To become the most trusted name in event management, recognized for our unwavering commitment to excellence, creativity, and client satisfaction.",
  imageTitle: "Passion Led Us Here",
  imageText: "Every event we create is driven by our passion for creating moments that matter.",
  image: { src: "vision.png", alt: "A Memorica event venue prepared for guests" } satisfies ContentImage,
};

// ─── Journey milestones ──────────────────────────────────────────────────────
// The journey page (2017→2024) is the source of truth; the home-page teaser
// previously showed unrelated years (2021/2023/2025) and now derives from this (D-14).

export interface Milestone {
  year: string;
  title: string;
  text: string;
  current?: boolean;
}

export const milestones: Milestone[] = [
  {
    year: "2017",
    title: "The Beginning",
    text: "Memorica was founded by a small team of passionate event enthusiasts with a dream to create events that people would remember forever. Our first event was a small but perfectly executed wedding reception.",
  },
  {
    year: "2018",
    title: "First Corporate Client",
    text: "We secured our first major corporate contract — a 500-person annual conference for a leading tech company. This marked our entry into the corporate events space and proved our versatility.",
  },
  {
    year: "2020",
    title: "Pivot to Virtual Events",
    text: "During the global pandemic, we innovated and adapted by launching our virtual event services. We successfully hosted over 50 virtual events, helping organizations stay connected during challenging times.",
  },
  {
    year: "2022",
    title: "100+ Events Milestone",
    text: 'We celebrated managing our 100th event and expanded our team to 30+ professionals. This year also saw us win our first industry award for "Best Event Management Company of the Year."',
  },
  {
    year: "2024",
    title: "500+ Events & Growing",
    text: "Today, Memorica stands as one of the most trusted event management companies, having delivered 500+ events across 8+ categories with a team of 50+ passionate professionals. Our journey continues!",
    current: true,
  },
];

export const journeyPhotos: ContentImage[] = [
  { src: "journey/journey1.png", alt: "Memorica team at an early event" },
  { src: "journey/journey2.png", alt: "Memorica team at work" },
  { src: "journey/journey3.png", alt: "Event planning session" },
  { src: "journey/journey4.png", alt: "Celebration moment at a Memorica event" },
];

// ─── FAQ (home page) ─────────────────────────────────────────────────────────

export const faqs = [
  {
    q: "Why is Memorica different from other event management agencies?",
    a: "Unlike traditional agencies, Memorica offers a completely personalized experience. We treat every event as our own, combining cutting-edge creativity with meticulous planning. Our team ensures every detail is perfect — from first consultation to final farewell.",
  },
  {
    q: "What types of events does Memorica specialize in?",
    a: "We specialize in weddings, corporate conferences, festive celebrations, academic events, charity galas, government ceremonies, private parties, and virtual events. No event is too big or too small for our team.",
  },
  {
    q: "How far in advance should I book Memorica?",
    a: "We recommend booking 3–6 months in advance for large events like weddings and conferences. However, we also handle last-minute requests for smaller events. The earlier you book, the more time we have to craft a truly extraordinary experience.",
  },
  {
    q: "Can Memorica work within my budget?",
    a: "Absolutely! We believe every dream event deserves to come true, regardless of budget. Our team works transparently to create the most impactful experience within your financial parameters, with flexible packages tailored to your needs.",
  },
] as const;

// ─── Hero ────────────────────────────────────────────────────────────────────

export const heroSlides: ContentImage[] = [
  { src: "hero/hero1.png", alt: "Memorica event highlight" },
  { src: "hero/hero2.png", alt: "Memorica event highlight" },
  { src: "hero/hero3.png", alt: "Memorica event highlight" },
  { src: "hero/hero5.png", alt: "Memorica event highlight" },
];

export const heroAvatars: ContentImage[] = [
  { src: "welcome-section/female1.png", alt: "" },
  { src: "welcome-section/male1.png", alt: "" },
  { src: "welcome-section/female2.png", alt: "" },
];
