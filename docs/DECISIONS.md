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

## 2026-12-22: Sprint 4 (Cloudinary)

- **Cleanup (owner approved):** the unused `src/content/page-meta.json` and `@neondatabase/serverless` were removed (commit 082a0eb).
- **OQ-105, decided:** the owner's Drive folder ("Website pictures & videos") holds all 13 site videos with the same Drive ids. The 9 short ones (reels, trailers, the advert and the 2-minute Civic Spark documentary, 21 s to 3 min 24 s) go to Cloudinary. The 4 long films (Wedding film 24 min and Holud film 25 min, 1.8–1.9 GB; HDSC event film 8 min; HDSC documentary 6 min) go to YouTube as **unlisted** videos, uploaded by the owner; until the links arrive they keep playing from Drive. The folder's photo originals (JPG/RAW) are not uploaded: the site keeps its own optimised WebP files.
- **OQ-111, decided:** the canonical host is `https://www.memorica.events`; `memorica.events` will redirect to it (301) in Sprint 7. Today both hosts serve the site from Hostinger, with no redirect.
- **Images, byte-identical:** every file in `legacy/assets/img` (75 pictures plus the 10 larger `xl/` copies) is uploaded unchanged to `memorica/site/img/<path>` and delivered without any transformation, so Cloudinary serves the same bytes and pages look exactly as before. Migration 0002 adds `media_assets.variants` for the `xl/` copies. Automatic format/quality (`f_auto,q_auto`: smaller files, but slightly different pixels) is left for the owner to decide in Sprint 7.
- **Videos:** compressed with `scripts/compress-video.sh`: H.264 High + AAC MP4 with faststart, at most 1920 px, metadata stripped (one phone clip carried GPS location), frame rate halved above 60 fps (120 → 60, 100 → 50), CRF 20 with a bitrate cap that keeps each file under 95 MB. 1.7 GB of originals became 526 MiB; durations are unchanged.
- **Player:** the lightbox keeps its iframe (size, position and classes unchanged); only the player inside changes, as accepted in Sprint 0. Cloudinary's hosted player, pinned to version 4.1.8, plays the uploaded MP4 as is (`source_types` mp4: no on-the-fly re-encoding that would cost credits), without seek-bar preview thumbnails (Cloudinary would generate a sprite from every video, costing credits), without the Cloudinary logo and with Cloudinary's viewer analytics off. Checked live in Chrome: opening the lightbox loads about 0.3 MB (player code and a poster image; the video's header only, `preload=metadata`), playback streams the plain uploaded MP4, and no analytics or thumbnail-sprite requests are made. Long films play from `youtube-nocookie.com`. `site.js` changes by one line (a `data-video` that is an https URL is used as the iframe src; Drive ids work as before) and gets a new `?v=` token, the first 8 hex digits of its SHA-256, so browsers that cached the legacy file fetch the new one.
- **Safety:** uploads never overwrite (`overwrite=false`), and stop if `memorica/site/` holds anything this project did not upload. `memorica/` already held 43 PNGs from an earlier attempt (`memorica/legacy/…`, uploaded 2026-12-09) and an empty `memorica/uploads/` folder; they are left untouched, and this project uses the new, empty `memorica/site/` folder so the two can never collide. The keys live only in `.env.local`. The manifest (`src/seed/media-manifest.json`) holds no secrets. `media:switch` changes a database in one audited transaction, and `--revert` restores the seed's rows exactly.
- **Upload (owner approved after the read-only check):** the account is on the Free plan (25 credits a month; 0.6 used before the upload), in dynamic folder mode, with per-file limits of 10 MB per image and 100 MB per video. 85 images (12.3 MB) and 9 videos (525.7 MiB) were uploaded to `memorica/site/`, tagged `memorica` and `memorica-legacy-site`. `media:verify`: 85/85 images byte-identical to `legacy/`; 9/9 videos served with the recorded size and the same first MiB as the compressed files; every player page loads. A second read-only check afterwards: 43 files elsewhere under `memorica/` (unchanged), 94 under `memorica/site/`, all from this project.
- **Neon switched (owner approved):** migration 0002 applied to Neon, then `media:switch`: 75 images and 9 videos now point at Cloudinary (audit entry `media.switch`); the 4 long films stay on Drive until their YouTube links arrive (`media:switch` again then). `npm run build` from Neon produces public pages byte-identical to the build the parity suite tested (only Next's default 500 page differs, by its random build id).
- **`npm run dev` fixed (a Sprint 2 bug):** in dev the pages stayed on the preloader. Dev mode hydrates the pages, so the legacy scripts were meant to load after hydration, but the loader waited for `window.__NEXT_HYDRATED_CB`, which Next.js only calls in its internal test mode. `_app.tsx` now adds them from an effect that runs after hydration. Dev only: production ships no Next.js runtime and keeps the plain script tags, and the parity suite (production builds) passes unchanged. The round "N" button that dev mode shows is Next's dev indicator, never part of the site.
- **Free plan budget:** 1 credit = 1 GB of storage or delivery, or 1,000 transformations. The upload adds about 0.53 GB of storage. Delivery is the real cost: a home page view loads up to about 4 MB of images (gallery 5.6 MB), and a played video streams most of its file (58 MB on average). Roughly 3,000 page views plus 200 full plays a month fit. Cloudinary's limits are soft, but if usage stays over them the account can be disabled, and the account also holds the owner's other assets. If traffic grows: the Plus plan, or `f_auto,q_auto` (smaller files, slightly different pixels; for the owner to decide in Sprint 7).
- **Posters:** before play, the player shows a frame from the middle of the video, generated once by Cloudinary. It is a good frame for 8 of the 9 videos; the birthday reel's is a blurry white transition. Choosing a poster per video fits the Sprint 5 admin.
- **Tests:** `media.test.ts` checks signing against Cloudinary's published examples and the URL formats; `media-switch.test.tsx` checks that every page renders the same HTML as before except for media URLs, that a second run changes nothing, that revert restores the rows exactly, and that a mismatched manifest is refused; `assets.test.ts` checks that `site.js` differs from legacy by that one line only. The parity suite builds from a database switched to Cloudinary and answers Cloudinary requests from the legacy files (DOM parity maps each media URL back to the legacy path or Drive id; nothing else may differ); `media:verify` checks the real CDN.
- **Visual test flakiness (pre-existing):** a few screenshots occasionally land in a second rendering of small text (e.g. the mobile journey full page, always exactly 3630 px apart). It reproduced on a build with the legacy images too (1 in 30 runs), so it predates this sprint. Waiting longer before capture made it worse and was dropped. The visual spec allows retries; a real difference fails every attempt, and a passed retry is reported as "flaky". On a busy machine the rate rises (2–5 of 48 captures per run on 2026-12-22, and once the same capture twice in a row), and an A/B run with the local-images build flaked just as often, so the spec now allows two retries instead of one.
