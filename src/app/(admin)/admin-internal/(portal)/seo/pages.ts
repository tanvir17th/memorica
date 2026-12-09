import type { StaticPageKey } from "@/db/schema";

export const PAGE_LABELS: Record<StaticPageKey, { label: string; path: string }> = {
  home: { label: "Home", path: "/" },
  events: { label: "Events", path: "/events" },
  services: { label: "Services", path: "/services" },
  gallery: { label: "Gallery", path: "/gallery" },
  journey: { label: "Our Journey", path: "/journey" },
  about: { label: "About Us", path: "/about" },
  contact: { label: "Contact", path: "/contact" },
};
