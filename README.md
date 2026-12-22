# Memorica

The Memorica website is being moved from a static site to Next.js, Neon Postgres and Cloudinary, without changing how any page looks.

- `legacy/` holds the original static site. Don't edit it: it is the visual reference for regression tests and the rollback copy.
- `docs/DECISIONS.md` records the decisions (SRS open questions, sprint choices).
- `docs/ERD.md` has the database diagram and explains how publishing works.

## Local setup

1. Copy `.env.example` to `.env.local`. `DATABASE_URL` is the site's database: Neon's pooled URL (with `DATABASE_URL_UNPOOLED` set to Neon's direct URL for migrations and the seed), or a local Postgres 16. `TEST_DATABASE_URL` must always be a **local** Postgres: tests create and drop databases there.
2. `npm install`
3. `npm run db:up` applies the migrations; `npm run db:status` shows what is applied. Both use `DATABASE_URL_UNPOOLED` when it is set.
4. `npm run db:seed` imports everything from `legacy/`. It runs once; later runs do nothing.
5. `npm test` runs the test suite. Each test file creates its own `*_test_*` database. `tests/db/pages.test.tsx` changes content in a rolled-back transaction and checks the rendered pages follow it.

`npm run db:down` reverts the latest migration (`-- --all` reverts all of them). It refuses non-local databases.

## Running the site

- Pages are built from the database in `DATABASE_URL` (run `db:up` and `db:seed` first). Loaders are in `src/data/`, content schemas in `src/db/content.ts`.
- `npm run dev` serves the Next.js site on http://localhost:3000. Before it starts, `sync-assets` copies images and the GSAP/Lenis files from `legacy/` and `node_modules` into `public/` (those folders are gitignored).
- `npm run build && npm start` runs the production build. Public pages send no Next.js JavaScript, only the four legacy scripts.
- The page markup in `src/views/` and `src/components/site/chrome.tsx` was first generated from `legacy/*.html` by `scripts/legacy-to-jsx.ts`. It is maintained by hand now, and the converter refuses to run without `--force`.

## Media (Cloudinary, YouTube)

Images and short videos are served from Cloudinary, under the `memorica/site/` folder of the owner's account (the rest of `memorica/` holds an earlier attempt's files, which are left alone); the long films play from YouTube (unlisted). `src/data/media.ts` is the only code that builds media URLs.

- The site build needs only `CLOUDINARY_CLOUD_NAME`. The images imported from `legacy/` are delivered unchanged (no transformation in the URL), so pages are byte-for-byte what they were.
- `src/seed/media-manifest.json` lists every uploaded file (public id, version, size, SHA-256) and the YouTube ids. It holds no secrets.
- `npm run media:upload -- --check` shows the Cloudinary plan, limits and what is under `memorica/`, and uploads nothing. It stops if `memorica/site/` holds anything this project did not upload. Without `--check` it uploads `legacy/assets/img` and the compressed videos (`-- --videos <dir>`), never replacing anything, and writes the manifest. It needs `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`.
- `scripts/compress-video.sh <in> <out.mp4>` prepares a video: H.264/AAC, at most 1920 px, metadata (GPS) stripped, under 95 MB.
- `npm run media:verify` downloads what Cloudinary serves and checks it against the manifest and `legacy/`.
- `npm run media:switch` points the database at the manifest; `-- --revert` points it back to the legacy files and Drive ids. Both are one audited transaction and safe to repeat. Rebuild afterwards.

## End-to-end tests

`npx playwright install chromium` once, then `npm run test:e2e`. Playwright starts two servers: `legacy/` on port 4401, and on port 4402 a production build made from a freshly migrated and seeded local test database (`<TEST_DATABASE_URL>_e2e`, see `tests/e2e/next-server.ts`). Then it compares them:

- `parity-dom`: with JavaScript off, the status code, `<head>`, body markup and visible text must match the legacy page.
- `parity-visual`: screenshots at mobile (375), tablet (768) and desktop (1440). For each it takes a full page with reduced motion and the first screen with animations running, and fails above 0.05 % differing pixels. On failure, the legacy, next and diff PNGs are written to `test-results/visual/`.
- `behaviour`: the same checks on both sites (preloader, GSAP/Lenis, curtain, header, menu, drawer, accordion, gallery, lightbox, counters, reviews, contact form, 404, the `/index.html` redirect).

Media: the e2e database is switched to Cloudinary with `src/seed/media-manifest.json` (or a made-up manifest before the first upload). The browser's Cloudinary requests are answered from the legacy files and the video players are stubbed, so the suite needs no network; `media:verify` checks the real CDN. `E2E_LIVE_MEDIA=1 npm run test:e2e` loads everything from Cloudinary instead. DOM parity maps each media URL back to the legacy path or Drive id; nothing else may differ.

If a server from an earlier run is still on port 4401 or 4402, Playwright reuses it, so stop it first after changing code.
