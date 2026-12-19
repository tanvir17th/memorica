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

## End-to-end tests

`npx playwright install chromium` once, then `npm run test:e2e`. Playwright starts two servers: `legacy/` on port 4401, and on port 4402 a production build made from a freshly migrated and seeded local test database (`<TEST_DATABASE_URL>_e2e`, see `tests/e2e/next-server.ts`). Then it compares them:

- `parity-dom`: with JavaScript off, the status code, `<head>`, body markup and visible text must match the legacy page.
- `parity-visual`: screenshots at mobile (375), tablet (768) and desktop (1440). For each it takes a full page with reduced motion and the first screen with animations running, and fails above 0.05 % differing pixels. On failure, the legacy, next and diff PNGs are written to `test-results/visual/`.
- `behaviour`: the same checks on both sites (preloader, GSAP/Lenis, curtain, header, menu, drawer, accordion, gallery, lightbox, counters, reviews, contact form, 404, the `/index.html` redirect).

If a server from an earlier run is still on port 4401 or 4402, Playwright reuses it, so stop it first after changing code.
