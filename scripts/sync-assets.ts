/**
 * Copies files that are served from public/ but not committed there:
 * - legacy/assets/img -> public/assets/img. Pages load their images from Cloudinary since
 *   Sprint 4, but og:image still points at a legacy file, and `media:switch --revert`
 *   (rollback) serves these copies again.
 * - GSAP + Lenis from node_modules -> public/assets/vendor (pinned, byte-identical to the
 *   CDN files the legacy site loads)
 * Runs automatically before `dev` and `build`.
 */
import { cpSync, mkdirSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
cpSync(path.join(root, "legacy/assets/img"), path.join(root, "public/assets/img"), { recursive: true });
const vendor = path.join(root, "public/assets/vendor");
mkdirSync(vendor, { recursive: true });
for (const f of ["node_modules/gsap/dist/gsap.min.js", "node_modules/gsap/dist/ScrollTrigger.min.js", "node_modules/lenis/dist/lenis.min.js"]) {
  cpSync(path.join(root, f), path.join(vendor, path.basename(f)));
}
console.log("assets synced");
