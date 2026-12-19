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
