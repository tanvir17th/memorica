/**
 * The static site's raster images, uploaded once to Cloudinary by
 * `npm run assets:upload` under deterministic public IDs, so code-managed
 * content (services, team, …) can reference them without a database lookup.
 *
 *   "hero/hero1.png"  →  "memorica/legacy/hero/hero1"
 *
 * Not listed on purpose (docs/DECISIONS.md D-12):
 *   - logo.svg, feather.svg, icon.png — brand marks served from /public and src/app/icon.png
 *   - welcome.svg — 15 MB raster wrapped in SVG, unused by any page, over Cloudinary's
 *     10 MB free-plan limit
 *   - hero/hero4.png — byte-identical duplicate of hero1.png
 */
export const CLOUDINARY_ROOT = "memorica";

export const LEGACY_ASSETS = [
  "hero/hero1.png",
  "hero/hero2.png",
  "hero/hero3.png",
  "hero/hero5.png",
  "events/wedding.png",
  "events/corporate.png",
  "events/festive.png",
  "events/academic.png",
  "events/charity.png",
  "events/government.png",
  "events/private.png",
  "events/virtual.png",
  "events-page/wedding-1.png",
  "events-page/wedding-2.png",
  "events-page/wedding-3.png",
  "events-page/wedding-4.png",
  "events-page/wedding-5.png",
  "services/service1.png",
  "services/service2.png",
  "services/service3.png",
  "services/service4.png",
  "services/service5.png",
  "services/service6.png",
  "journey/journey1.png",
  "journey/journey2.png",
  "journey/journey3.png",
  "journey/journey4.png",
  "team-members/member1.png",
  "team-members/member2.png",
  "team-members/member3.png",
  "team-members/member4.png",
  "team-members/member5.png",
  "team-members/member6.png",
  "team-members/member7.png",
  "team-members/member8.png",
  "clients/client1.png",
  "clients/client2.png",
  "clients/client3.png",
  "welcome-section/male1.png",
  "welcome-section/female1.png",
  "welcome-section/female2.png",
  "whywork.png",
  "vision.png",
] as const;

export type LegacyAsset = (typeof LEGACY_ASSETS)[number];

export function legacyPublicId(path: LegacyAsset): string {
  return `${CLOUDINARY_ROOT}/legacy/${path.replace(/\.[a-z0-9]+$/i, "")}`;
}

/** An image referenced from code-managed content. */
export interface ContentImage {
  src: LegacyAsset;
  alt: string;
}
