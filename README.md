# Memorica

The Memorica website is being moved from a static site to Next.js, Neon Postgres and Cloudinary, without changing how any page looks.

- `legacy/` holds the original static site. Don't edit it: it is the visual reference for regression tests and the rollback copy.
- `docs/DECISIONS.md` records the decisions (SRS open questions, sprint choices).
- `docs/ERD.md` has the database diagram and explains how publishing works.

## Local setup

1. Copy `.env.example` to `.env.local`, and point `DATABASE_URL` and `TEST_DATABASE_URL` at a **local** Postgres 16.
2. `npm install`
3. `npm run db:up` applies the migrations; `npm run db:status` shows what is applied.
4. `npm run db:seed` imports everything from `legacy/`. It runs once; later runs do nothing.
5. `npm test` runs the test suite. Each test file creates its own `*_test_*` database.

`npm run db:down` reverts the latest migration (`-- --all` reverts all of them). It refuses non-local databases.

## Running the site

- `npm run dev` serves the Next.js site on http://localhost:3000. Before it starts, `sync-assets` copies images and the GSAP/Lenis files from `legacy/` and `node_modules` into `public/` (those folders are gitignored).
- `npm run build && npm start` runs the production build. Public pages send no Next.js JavaScript, only the four legacy scripts.
- The page markup in `src/views/` and `src/components/site/chrome.tsx` was generated from `legacy/*.html` by `npx tsx scripts/legacy-to-jsx.ts`. Sprint 3 replaces the hard-coded lists with database reads, so don't re-run the converter after that.

## End-to-end tests

`npx playwright install chromium` once, then `npm run test:e2e`. Playwright starts two servers: `legacy/` on port 4401 and a fresh production build on port 4402. Then it compares them:

- `parity-dom`: with JavaScript off, the status code, `<head>`, body markup and visible text must match the legacy page.
- `parity-visual`: screenshots at mobile (375), tablet (768) and desktop (1440). For each it takes a full page with reduced motion and the first screen with animations running, and fails above 0.05 % differing pixels. On failure, the legacy, next and diff PNGs are written to `test-results/visual/`.
- `behaviour`: the same checks on both sites (preloader, GSAP/Lenis, curtain, header, menu, drawer, accordion, gallery, lightbox, counters, reviews, contact form, 404, the `/index.html` redirect).

If a server from an earlier run is still on port 4401 or 4402, Playwright reuses it, so stop it first after changing code.
