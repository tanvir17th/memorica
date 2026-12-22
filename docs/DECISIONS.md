# Decision log

Newest entries at the bottom. Reference: `SRS_Dynamic_Upgrade` v2.0 (18 Dec 2026). `SRS_AsIs.docx` was not available; the code in `legacy/` is the as-is baseline.

## 2026-12-20: Sprint 0 (approved by the owner)

**Ground rules**
- No change to the public UI or UX. If any recommendation would change how a page looks, it is flagged to the owner *before* it is implemented.
- New cloud resources only: a **new** Neon database or project and a **new** Vercel project. Nothing from the earlier attempt (old Vercel project, old Neon database) is dropped or reused.
- **Cloudinary:** reuse the owner's existing account. Everything goes under a dedicated `memorica/` folder, and existing assets are never touched.
- `legacy/` stays untouched as the visual reference for regression tests and as the rollback copy.

**Open questions from the SRS (§8.3)**

| ID | Decision |
|---|---|
| OQ-101 | No event detail pages for now (they would be new public UI). The data model supports them. |
| OQ-102 | Option C: Next.js (App Router) on Vercel, Neon Postgres, Cloudinary. |
| OQ-103 | Secret admin path from the `ADMIN_PATH` env variable, rewritten internally. The internal route returns 404 when opened directly. No IP allowlist. |
| OQ-104 | MFA is mandatory for all admins. Editors may publish, and every publish is audited. |
| OQ-105 | Cloudinary for reels and short films. Long films go to a paid plan or YouTube unlisted, depending on file sizes (pending: the owner sends the Drive files before Sprint 4). |
| OQ-106 | Images up to 25 MB and 12,000 px. Video limits follow the Cloudinary plan. Alert at 80 % of quota. |
| OQ-107 | 30-day trash, 1-year audit retention. |
| OQ-108 | Dynamic home sections: hero slides, highlights, reviews, stats. |
| OQ-109 | Consent is recorded per asset (`consent_recorded_at`, `consent_note`). Images flagged `shows_minor` can't be published without it. |
| OQ-110 | No scheduled publishing in phase 1. Daily jobs only: trash purge and integrity scan. |
| OQ-111 | Canonical host: `https://memorica.events` without `www`, pending the owner's confirmation before Sprint 4. |
| OQ-112 | The contact form moves to our backend in Sprint 6. |

**Other decisions**
- **D-1 URLs:** the existing `*.html` URLs stay canonical, and `/index.html` redirects 301 to `/`. `site.js` stays unchanged.
- **D-2 Editable content:** every list-like piece of content is editable. Headings with design markup (`<em>`, `data-split`) stay in the templates.
- **D-3 Unused images:** the 7 unused images are imported into the media library, unattached. Brand files (logo, feather, favicon) stay static files.
- **ORM: Drizzle.** Schema in TypeScript, plain SQL migrations, a light serverless driver. Down migrations are hand-written in `drizzle/down/` and tested.
- **Auth: Better Auth**, with the Drizzle adapter, the twoFactor plugin, sign-up disabled and argon2id configured in Sprint 5.
- **SEO-113 vs the no-UI-change rule:** the 2.3 s preloader stays, so the performance bar is "no worse than legacy" rather than LCP ≤ 2.5 s.
- **Video player:** replacing the Drive iframes changes the player controls *inside* the lightbox. The frame size and position stay the same. The owner accepted this by asking for Drive to be replaced.

## 2026-12-20: Sprint 1 (database)

- **Publishing model:** typed live columns, a `pending` jsonb for unpublished edits, and a single generic `revisions` table of JSON snapshots plus `media_ids`. This replaces the SRS's per-entity `event_revisions` and `published_revision_id`. It is simpler, works for every content type, and still meets BR-102, BR-105, BR-113 and BR-114.
- **No `media_variants` table:** Cloudinary builds variants from the URL (BR-111). Legacy `xl/` files are kept in `media_assets.legacy_variants` until Sprint 4.
- **Per-placement `alt` columns:** the static site uses different alt text for the same file on different pages. See [ERD.md](ERD.md).
- **Derived labels:** chapter numbers, "No. 01 · Pawn — The Opening Move", "Chapter 01 · Wedding", "Queen · Chapter 05", "Eight", gallery tab counts and "10 services" are computed from the data, not stored. The seed checks every one against the legacy text.
- **Seed events:** the five "first moves" on the journey page become the first five portfolio `events` (published), linked to their journey entries.
- **Audit log:** append-only, enforced by a trigger. UPDATE and TRUNCATE are always refused. DELETE is allowed only for entries older than 365 days (retention).
- **Migration safety:** the runner records a checksum for every applied file and refuses to run if a file changed afterwards. `down` refuses non-local databases unless `ALLOW_DESTRUCTIVE=1` is set.
- **Seed safety:** the seed runs once, in one transaction. A `site_settings.seed` marker makes later runs a no-op, and it refuses to touch a database that has content without the marker.
- **Better Auth schema:** generated with `@better-auth/cli` 1.4 (deprecated) while the library is 1.7. The schema is to be re-verified in Sprint 5, adding a migration if the library expects more columns.

## 2026-12-20: Sprint 2 (Next.js port)

- **Pages Router, no runtime JS (approved by the owner):** public pages export `config = { unstable_runtimeJS: false }`, so production HTML has no Next.js/React scripts, only `gsap`, `ScrollTrigger`, `lenis` and `site.js`, in the legacy order. With hydration, React would fight `site.js` over the DOM (split text, menu, drawer). The admin panel (Sprint 5) uses the App Router, which is unaffected. `unstable_runtimeJS` is no longer in Next 16's type but is still honoured by the renderer. The DOM parity test fails if that ever changes and Next scripts appear.
- **Markup port:** generated by `scripts/legacy-to-jsx.ts` (a mechanical converter that fails on inline `on*` handlers), not rewritten by hand. The nav `aria-current` comes from a prop instead of being copied per page.
- **Known differences from legacy, excluded from the DOM comparison and documented in the test:**
  - the `<div id="__next">` wrapper around the body content. It has no styles, and the CSS uses no child combinators on `body`.
  - Next's empty `<noscript data-n-css>` in the head.
  - React 19's `<link rel="preload" as="image">` for eager images. The test checks that each one points at an image the legacy page also loads eagerly, so they only make it faster.
- **Vendor scripts self-hosted:** `gsap` 3.12.5 and `lenis` 1.1.13 come from npm and are byte-identical to the CDN files legacy uses. This removes a third-party dependency. In tests the legacy CDN URLs are routed to the same files.
- **Dev mode:** `next dev` always hydrates, so in development `_document` loads the legacy scripts only after hydration. Production doesn't need this.
- **`/index.html`** → 301 to `/` (Next's default would be 308).
- **404 page** keeps legacy's `<base href="/">`, so its relative asset URLs work at any depth. It returns status 404.
- **Not tested in Sprint 2:** browsers other than Chromium (WebKit/Firefox aren't installed), and real Drive/FormSubmit requests (both are mocked; the Drive iframe goes away in Sprint 4 and FormSubmit in Sprint 6).

## 2026-12-20: Sprint 3 (pages read from the database)

- **Where data comes from:** every list the extractor imports (chapters, sub-events, chapter services, home sections, gallery, services, journey, reviews, FAQ, team, small lists) and every image placement is read from Postgres. Contact details, footer quote and page titles/descriptions come from `site_settings`. Headings with design markup (`<em>`, `data-split` lines), section intros and the gallery filter buttons stay in the templates (D-2).
- **Rendering:** `getStaticProps` at build time, still no runtime JS. Sprint 5's publish action will call on-demand revalidation. If a refresh fails, Next keeps serving the last good page.
- **What is shown:** `status = 'published'` and `deleted_at is null`, ordered by `sort_order` then `id`. `pending` (unpublished edits) is ignored until the Sprint 5 preview. Items pointing at an unpublished chapter (home cards, journey entries) are hidden, because their chapter number and colour would not exist.
- **Derived, not stored:** chapter numbers, "Chapter 01 of Eight", "No. 01 · Pawn — …", the drawer label, "Queen · Chapter 05", "Eight Event Chapters" (footer), "See all 8 events", the gallery tab counts, "10 services", "01 / 05" counters, "Option 01", the `flip` class on every second chapter, and the contact form's event types (chapter types + "Social Media Marketing" + "Other", BR-120). Fixed copy that mentions counts in prose ("Eight chapters.", "Twenty-two services") stays in the templates; changing it is a copy edit.
- **Fail loudly:** content JSON and settings are validated with zod (`src/db/content.ts`). A placement pointing at a missing, trashed or unready image, or a missing image slot, throws. A bad edit therefore fails the build (or keeps the last good page) instead of shipping a broken page.
- **Images:** `src/data/media.ts` is the only code that turns an asset into a URL (today the legacy files; Cloudinary in Sprint 4). `srcset` is built from the asset width plus `legacy_variants` and reproduces the legacy strings exactly.
- **Inline drawer JSON:** serialized with the legacy `", "` / `": "` separators, so it is byte-identical to legacy (checked by a test). `</` is escaped.
- **Seed additions:** the `about.cta` image slot (the only CTA image that wasn't a slot) and `contact.addressShort` (the one-line address in the mobile menu and on the map pin). The local dev database got these two rows added in place; nothing was dropped. The map embed URL still contains the address in the template.
- **Database driver:** node-postgres (`pg`) for everything. It works with Neon's pooled connection string, so `@neondatabase/serverless` is not needed. It was uninstalled on 2026-12-22 with the owner's approval, together with the unused `src/content/page-meta.json` (page meta has been read from `site_settings` since Sprint 3).
- **Tests:** the e2e Next server now builds from a freshly migrated and seeded local test database (`<TEST_DATABASE_URL>_e2e`). New Vitest tests change rows in a rolled-back transaction and check the rendered pages: edits, unpublish, trash, reorder, pending ignored, drafts hidden, chapter removal (numbering), settings, and failures on bad data.
- **Converter:** `scripts/legacy-to-jsx.ts` now refuses to run without `--force`, because it would overwrite the hand-maintained views.

## 2026-12-20: Neon database (production data store)

The owner asked Claude to create the Neon project, set the URL and finish the database setup.
- **Project:** `memorica` (id `raspy-band-18608525`) in the owner's Neon organization, Free plan. A new project; no existing Neon project was touched (the account had none).
- **Region:** `aws-ap-southeast-1` (Singapore), the closest Neon region to Bangladesh. The Vercel functions should use the same region (`sin1`) in Sprint 7, so database round trips stay short.
- **Postgres 16:** the version every DB test and parity test runs on locally. A later major upgrade is a quick dump and restore at this data size.
- **Database `memorica`, owner role `memorica_owner`, branch `main`.** The app uses the owner role for now; a least-privilege runtime role is a Sprint 5/7 hardening item.
- **Two URLs** (same names as Vercel's Neon integration): `DATABASE_URL` is the pooled connection the site uses. `DATABASE_URL_UNPOOLED` is the direct connection that `db:up`, `db:seed` and drizzle-kit use (Neon advises against running schema changes through the pooler).
- **TLS:** both URLs use `sslmode=verify-full` (node-postgres already treats `require` as verify-full, and warns about it) and `channel_binding=require`. Checked: TLS 1.3, certificate verified.
- **Set up 2026-12-20:** migrations 0000 and 0001 applied, then the seed (20.5 s; same counts as locally: 88 media assets, 54 gallery items, 21 image slots, 194 revisions). A second seed run is a no-op. The audit-log guard refuses UPDATE on Neon.
- **Verified:** the 8 site pages built from Neon are byte-identical to the pages built from a freshly seeded local database, and the 83 parity tests pass against the Neon build.
- **Tests never use Neon:** test databases come from `TEST_DATABASE_URL` and must be local (`tests/db/helpers.ts` refuses anything else). `db:down` refuses non-local databases unless `ALLOW_DESTRUCTIVE=1`.
- **Local work:** `.env.local` keeps the old local URL as a comment; put it back in `DATABASE_URL` to work offline.
- **Later:** once the site is live, local development should use a Neon branch (or the local database), so local work never writes to live data.
