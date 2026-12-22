/** Scripts every public page loads at the end of <body>, in this order (as in legacy). */
export const LEGACY_SCRIPTS = [
  "assets/vendor/gsap.min.js", // gsap@3.12.5, byte-identical to the cdnjs file legacy used
  "assets/vendor/ScrollTrigger.min.js",
  "assets/vendor/lenis.min.js", // lenis@1.1.13
  // Sprint 4 changed one line (the lightbox also takes a full player URL) and Sprint 6 where the
  // contact form sends to, so the token is new: the first 8 hex digits of the file's SHA-256
  // (checked by tests/db/assets.test.ts).
  "assets/js/site.js?v=b6058a8a",
];
