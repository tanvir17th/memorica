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

## 2026-12-22: Sprint 5 (admin panel)

- **Settings (owner chose "generate"):** `ADMIN_PATH` (22 random characters) and `AUTH_SECRET` were generated into `.env.local` and never printed; `SITE_URL=http://localhost:3000` locally. `.env.example` says what each does (changing `AUTH_SECRET` withdraws preview links and breaks every authenticator, but not sessions).
- **Email (owner: Sprint 6):** password reset, invitations and lockout alerts are written to an outbox table that Owners can read in the admin. Sprint 6 connects an email provider together with the contact form; until then nothing is sent.
- **Upload limits (owner: Free plan):** images up to 10 MB, videos up to 100 MB MP4, played as uploaded (no streaming conversion, which costs credits). Long films go to YouTube. This replaces OQ-106's 25 MB, which the Free plan does not allow. Pictures may be at most 12,000 px per side (BR-110); empty files and larger pictures are refused before anything is sent (TC-020).
- **Sprint 4 follow-ups:** none of the 92 image files the site uses carries EXIF, XMP or GPS data, so the byte-identical upload exposed nothing. The Lighthouse comparison was missing from the Sprint 4 report:
  - Setup: Lighthouse 13.9.1, performance only, 3 runs per page, medians; the static site from `legacy/` and the Next production build (images from Cloudinary), both on this Mac and both gzip-compressed (the live Hostinger site compresses too; a first run without compression on the static side flattered Next and was discarded).
  - Mobile score, static → Next: home 98 → 100, about 87 → 94, services 90 → 96, events 85 → 94, gallery 79 → 92, journey 92 → 95, contact 99 → 100. Largest paint is faster on every page (gallery 5.5 s → 3.4 s), mostly because images now come from Cloudinary's CDN. Blocking time is 4–29 ms higher on five pages and still far below the 200 ms limit; layout shift is unchanged.
  - Desktop score: equal on five pages, events 99 → 100 and gallery 98 → 99, services 81 → 80 (one point; its layout shift of 0.41 is the same on the static site).
  - Already true of the static site and left for Sprint 7 (fixing them may change how pages look, so they will be flagged first): mobile largest paint over 2.5 s on five pages, and desktop layout shift above 0.1 on services (0.41), journey (0.20) and about (0.12).
- **Own sign-in code instead of Better Auth:** Better Auth was planned in Sprint 0, but in Sprint 5 it fell short of the SRS: it stores session tokens as they are (a database leak would hand out live sessions), its session refresh hides idle time (BR-118), its rate limits and error messages can't express BR-119, reset tokens are stored in plain form by default, and it sends telemetry. The admin now has its own small auth module (`src/server/auth/`), built on the existing tables: argon2id passwords (`@noble/hashes`; OWASP settings, 19 MiB and 2 passes), session and one-time tokens stored only as SHA-256 hashes, TOTP (RFC 6238, checked against the RFC's vectors) with a replay guard, authenticator secrets encrypted with AES-256-GCM, and per-purpose keys derived from `AUTH_SECRET` (HKDF). `src/lib/auth.ts` and the `better-auth` package are now unused; removing them waits for the owner's OK (removed in Sprint 6).
- **Sessions (BR-118, SEC-103):** cookie `__Secure-mm_s` in production (`mm_s` locally), HttpOnly, `SameSite=Strict`, limited to the admin's path; 12 hours at most, never extended, and 30 minutes idle. Signing out, disabling a user, a password reset or a role change ends sessions at once.
- **Sign-in:** password, then a code from an authenticator app, for everyone (MFA is not optional). The first sign-in sets the app up and shows 10 one-time backup codes. 5 wrong tries for one email or 20 from one address within 15 minutes lock sign-in for 15 minutes and alert the Owners (BR-119); the error never says whether the email exists. No CAPTCHA (the lockout covers it). New passwords: 12+ characters, not among the 1,197 passwords of 12+ characters in the NCSC list of 100,000 most breached ones (checked offline), and not built from the person's name or email. `npm run admin:create-owner` makes the first Owner; `npm run admin:recover` resets an admin's authenticator from the command line; both show which database they are about to change and ask for the host name if it isn't this computer.
- **Hidden address (FR-101, SEC-101, SEC-107):** the admin is built as `/studio/…` (App Router) and reached only as `/<ADMIN_PATH>/…`, which `src/proxy.ts` rewrites at run time (the value isn't in any build file). `/studio…` itself answers 404. Admin responses carry `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store`, a Content-Security-Policy with a fresh nonce on every script, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, nosniff and `Referrer-Policy: same-origin`. Requests that change something need a same-origin `Origin` and a CSRF token tied to the session (SEC-104).
- **404 page kept (no UI change):** with the App Router present, Next answers every 404 with its own built-in page and even copies it over `404.html` at build time, which would have changed the site's 404 page. The proxy now sends every address that isn't a page, an asset or the admin to `/not-found`, the site's own 404 page (static, no Next.js runtime), with status 404. Public pages, `/assets/` and Next's files don't pass through the proxy at all. Files added later at the top level (Sprint 7: `robots.txt`, `sitemap.xml`) must be added to the proxy's exceptions. To check on the Vercel preview in Sprint 7: unknown addresses still return status 404.
- **Roles (OQ-104):** Editors may publish. Chapters, site settings, users, the audit log, the outbox and deleting for good are Owner-only; every refused request is audited (TC-004).
- **Publishing (FR-110 to FR-113, FR-130, FR-133):** new items are drafts; changes to a published item wait (`pending`) until published, so the site never shows half-finished edits. Saves carry the version they started from: a stale save gets 409 with who saved in between and can then overwrite on purpose (TC-012); a save without a version gets 428. History keeps the last 50 versions plus the latest published one; restoring makes a new draft (TC-031). Reordering applies at once and is audited. Every change that touches the live site is first rendered against all public pages inside its transaction; if any page would fail, nothing is saved. After a change the site's pages are refreshed on demand (`/api/revalidate`, signed); if that fails, the last good pages stay up and the overview offers a "Refresh" button.
- **Preview links (FR-131, SEC-119):** `/preview/<id>_<signature>`, outside the admin address so sharing one doesn't reveal it; valid 24 hours, can be withdrawn, never cached or indexed. The saved version is written as if published inside a transaction that is rolled back, so the preview uses exactly the live page code and nothing is saved. Forged links are refused by the proxy before any database lookup; expired or withdrawn ones get the site's 404 page.
- **Media uploads (FR-120, SEC-109, BR-112):** the browser sends the file straight to Cloudinary with parameters the server signed for that one file: a random name under `memorica/site/uploads/`, never overwriting, only the allowed formats, and for pictures a re-encode on arrival (`c_limit,w_4000,h_4000,q_90`) that drops EXIF/XMP/GPS data. Then the server asks Cloudinary what was stored and checks type, size, pixels, duration, the file's first bytes (an HTML file named .jpg is refused) and its metadata; anything wrong is deleted and listed as failed with the reason. Uploads not confirmed within 2 hours are marked failed; 300 uploads per person per hour.
- **Deviations from the SRS in uploads, owner please confirm:** (1) the untouched original is not kept (BR-112 asks to store it privately): the stored copy is the re-encoded one (at most 4000 px, larger than the site ever shows), which keeps location data out of Cloudinary and saves Free-plan storage. (2) Cloudinary's upload signatures last 1 hour and can't be shortened (SEC-109 asks for 10 minutes); each signature allows only its own new file name, and never overwriting, so it can't be reused for anything else. (3) Videos are not re-encoded (that costs credits): location data is looked for in the browser and again on the server, and such a video is refused with a hint to export it without location. (4) HEIC (iPhone) photos are not accepted; JPEG, PNG, WebP and AVIF are.
- **Serving uploaded pictures (BR-111):** automatic format and quality (`f_auto,q_auto`) at 480, 800, 1200, 1800 and 2560 px wide, never larger than the file. The site's existing pictures stay byte-identical as decided in Sprint 4.
- **Media library (FR-122 to FR-125, BR-105 to BR-108):** a file's uses are found across live items, waiting changes, drafts, Trash and history. A file in current use can't go to Trash (TC-025, the answer lists the uses); anything at all, history included, blocks deleting it for good, which is Owner-only, asks for the file name, and deletes the Cloudinary files too (only ever under `memorica/site/`). "Replace file" keeps the id, alt text and every use; the old files are kept until the asset is deleted for good, and "Use this file again" brings one back (FR-122 AC2, done per file rather than by rolling content back). Alt text: a placement uses the file's own, its own, or marks the picture decorative; publishing is blocked while a picture has none (TC-028), and a published picture's alt text can't be emptied. Captions and alt text are always shown as text (TC-027). A focal point column exists but isn't editable, since no page uses it. FR-125's category filter became usage filters (unused, missing alt text, in use, uploaded), because files have no categories.
- **YouTube (FR-121):** links in the usual forms (watch, youtu.be, shorts, embed, live) are checked with YouTube's oEmbed: private, removed or non-embeddable videos are refused (TC-023); Shorts are portrait. Players use `youtube-nocookie.com`.
- **Small fixes found by the Sprint 5 tests:** the page check inside a transaction ran its queries side by side on the transaction's single connection (pg warns; pg 9 refuses), so inside transactions they now run one after another; "Use this file again" now also restores the earlier file's name, type and length.
- **Tests:** Vitest 185 (auth 19, content 19, media 25, building blocks 18, plus the earlier database suites); the parity suite unchanged (80 passed; 3 screenshots flaky as recorded in Sprint 4, identical text with different anti-aliasing); a new browser suite for the admin, `npm run test:e2e:admin` (9: TC-001, TC-002, TC-006, TC-008, TC-010 for a question, TC-013, TC-030, the CSP nonce, the first sign-in). It builds from its own test database with test-only settings, into `.next` like the parity suite, so the two run one after the other.

## 2026-12-23: Sprint 6 (contact form backend)

- **Owner's decisions (2026-12-22):** Sprint 6 approved, the Resend key to follow. Uploads approved as built: Cloudinary keeps the files, Postgres the details, and the four upload deviations listed under Sprint 5 stand. Better Auth may go once nothing uses it. A live Cloudinary test with made-up location data. A new admin address. Neon migrations only after the SQL is shared and a backup is confirmed. Production changes are kept apart from local testing and reviewed by the owner first.
- **Contact form (As-Is FR-016–FR-018, OQ-112):** the page now posts to the site's own `/api/contact` instead of FormSubmit. `site.js` changed only in what it posts and where; its checks, button states, success panel and email fallback are the legacy code (a test compares them). The answer is `{ success: true }`, as FormSubmit's was, so the page behaves exactly as before. Only same-origin JSON up to 32 KB is accepted.
- **Stored:** every request goes into `contact_submissions` (states: new, read, archived, spam) with the page it was sent from and the browser's user agent. The IP address is kept only as a keyed hash (HMAC with its own key derived from `AUTH_SECRET`).
- **Rules:** the form's own. Name, email, Event Type and message are required; Event Type must be one of the page's options, which are the categories' types plus "Social Media Marketing" and "Other" (BR-120). Optional fields that make no sense (a date that isn't a date, guests that aren't a whole number from 1 to 100,000, an unknown call time) are left out rather than refused, so nobody who passes the page's checks is turned away.
- **Spam and limits (SEC-109):** if the page's hidden field is filled in, the bot is told "success" and the request is kept as spam, with no emails. Limits: 5 requests in 10 minutes and 20 a day per IP address, 3 an hour per email address, and at most 3 confirmations a day to one address, so the form can't be used to flood someone's inbox. Over a limit the page shows its usual "couldn't be sent" box with the email link. No CAPTCHA: it would change the page.
- **Emails:** the team gets the legacy subject ("New booking request — <type> — <name>"), every field and the visitor as reply-to; the visitor gets the legacy auto-response word for word, signed with the email address and first phone number from the site settings. Plain text plus a simple HTML version, every value escaped. They look different from FormSubmit's table template (owner told).
- **Sending (Resend, no SDK):** each email is posted with a User-Agent and `memorica-outbox/<id>` as Idempotency-Key, so a retry can't send it twice. Emails are claimed with `FOR UPDATE SKIP LOCKED`, so two runs never send the same one. Temporary failures (429, 5xx, no answer, a concurrent duplicate) are retried after 1, 5, 15, 60 and 180 minutes, six tries in all. Refusals (bad address, unverified domain) are final, and an Owner can send one again, once. Reset links that expired while waiting are never sent. The API key is removed from stored errors, and email text stays encrypted at rest. Admin emails (invitations, reset links, lockout alerts) are now sent too.
- **When emails go out:** right after the response (Next's `after`), which is best effort. Until the Sprint 7 schedule exists, waiting emails also go out after any admin change, the next contact request, opening Requests or the Outbox, and with "Send now". `after` exists only in the App Router; the preview page (Pages Router) imports the outbox through the auth code, so this lives in its own module (`src/server/deliver-soon.ts`).
- **Admin, Requests:** a list (Inbox, New, Archived, Spam, All, with counts; search; "Older requests"), and a page per request with every field, the message, what happened to its two emails, "Reply by email", the state buttons (mark as new, archive, back to the inbox, spam, not spam) and "Send again". Owners and Editors read and manage requests; deleting one for good is Owner-only and needs DELETE typed. Every change is audited without the visitor's details. The menu shows how many are new, and the overview has a Requests card.
- **Admin, Outbox:** shows each email's state, the error, the number of tries and the next try, with "Send now" and "Send again" buttons. Without a key it says that sending isn't set up yet, and links can still be copied by hand.
- **Admin dates:** always in Dhaka time and built from numbers, so the server's first render and the browser agree. Vercel runs in UTC, which would otherwise have caused hydration warnings.
- **Migration `0005_contact_requests`:** indexes for the limits; outbox columns for delivery (`reply_to`, `submission_id`, which is removed with its request, `attempts`, `next_attempt_at`, `last_attempt_at`, `provider_id`); the two new email kinds. It has a down migration. Applied to the local database only.
- **Live Cloudinary test (owner-approved, made-up GPS data):** 5 uploads (3 pictures, 2 videos), all deleted afterwards; the folder was empty before and after. It found two faults in Sprint 5's upload checks, both fixed:
  1. The re-encode on arrival kept EXIF and GPS in the stored file: Cloudinary keeps metadata unless `fl_force_strip` is given. Every photo with location data was therefore refused. Now `fl_force_strip` is set, and the server reads the stored file back (HTTP Range) and checks its bytes for GPS: EXIF/TIFF in any container, XMP, and PNG text chunks.
  2. Cloudinary's video details have no location tags, so a phone video with GPS passed the server check; only the browser's check guarded it. Now the browser blanks the MP4's metadata boxes before uploading (`udta` and `meta` become `free` boxes of the same size). There is no re-encode, and the frames are unchanged (checked with framemd5). The server then reads the stored file and refuses any remaining location (`©xyz`, `loci`, ISO 6709 text) or GPS track (`gpmd`, `camm`, `mebx`).
- **Better Auth removed (owner's OK):** `src/lib/auth.ts` deleted and `better-auth` uninstalled after checking that nothing imported them; the auth tests pass. The tables (`src/db/auth-schema.ts`) stay.
- **Admin address changed:** a new 22-character `ADMIN_PATH` is in `.env.local` (never printed), and the old address answers 404.
- **Neon backup:** `backups/neon-memorica-2026-12-22T18-06-31Z.dump` (pg_dump custom format, read-only, 175 KB). It is not committed: `/backups/` is git-ignored. Restored into a local copy, it matched Neon (27 tables, 595 rows), and migrations 0003 and 0004 ran on that copy without errors. Neon itself is unchanged (still at 0002).
- **Tests never reach Neon or send email:** Vitest points `DATABASE_URL` at the test database and drops the email settings. The two browser-test servers set `RESEND_API_KEY` and the other email settings to empty values, which also stops Next from loading them from `.env.local`. The parity server now also uses a test admin address and secret.
- **Fixed during the sprint (found by its tests):** "Send again" compared times at millisecond precision, so an email counted as its own newer copy; the check is now done in the database. Emails of one request are listed in a fixed order. The production build refused `after` in a module the preview page imports (see "When emails go out").
- **Tests:** Vitest 244, all on local test databases (new: contact form 18, sending through a local stand-in for Resend 12, Requests 9, location checks 14). Parity suite 83 passed, with no flaky screenshots this time: the new site's contact test now posts to the real `/api/contact` and checks what is sent, and the failure test answers 503 in its place. Admin browser suite 10 passed (new: a request through Requests, the Outbox and deleting it). Migrations 0003 to 0005 also ran on a local copy of the Neon backup without errors (29 tables; 88 media, 33 content items and 194 history entries kept).

## 2026-12-23: Sprint 7 (search, security, jobs, accessibility), local part

- **Owner's decisions (2026-12-23):** Sprint 7 approved. The owner put a Resend key in `.env.local`. `memorica.events` was added to Resend (region Tokyo); its DNS records were shared with the owner and nothing was changed at Hostinger. Sender `Memorica <hello@memorica.events>` and receiver `hello@memorica.events` approved (the defaults already). The local test database was moved to `~/memorica-local-db`: every database was compared table by table before and after, and the tests pass. A fresh Neon backup was taken. Migrations 0003 to 0005 ran on a restored copy of it without changing any existing row. Applying them to Neon waits for the owner's final OK. The YouTube links are still to come.
- **Search engines (SEO-101 to SEO-111):** each page keeps every head tag it had (the parity test compares them) and gains:
  - a canonical address, `og:url`, `og:type`, `og:site_name` and `og:locale`;
  - `og:image` as a full address: the page's own share picture, cut to 1200×630 by Cloudinary, with its size;
  - `twitter:card` (large picture);
  - JSON-LD: the business on every page (`LocalBusiness`, since schema.org has no EventPlanner type, with address, phone, email, logo and social profiles), the site on the home page, and the gallery's photos on the gallery page.
  - The 404 page is unchanged.
  - Not added:
    - breadcrumbs: every page is one level deep;
    - `Event`: there are no upcoming public events;
    - `VideoObject`: waits for the YouTube films, which give the upload date and length.
- **`/sitemap.xml`** lists the 7 pages and the gallery's photos. Its date is the last time the live site changed: publishing, unpublishing, Trash, reordering, settings or a file. Saving a draft doesn't move it, so search engines aren't sent back for nothing. Cached for 60 seconds.
- **`/robots.txt`** allows everything and names the sitemap. Neither file mentions the admin (TC-001).
- **Security headers on public pages:**
  - A Content-Security-Policy:
    - the page's one inline script is allowed by its hash;
    - pictures and videos only from the site and Cloudinary; fonts from Google Fonts;
    - frames only from Google Maps, Google Drive, Cloudinary's player and YouTube's no-cookie player;
    - nobody may frame the site.
  - HSTS for 2 years, production only, without `includeSubDomains`, since other names on the domain aren't served by Vercel.
  - `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, and camera and microphone turned off.
  - A browser test opens every page with its lightbox, drawers and map and records any policy violation: none. A control test proves a violation would be caught. The admin keeps its own policy, with a fresh nonce per request.
- **Background jobs (Vercel Schedules, public beta):** `email` every 15 minutes (the Hobby plan's shortest interval) sends what waits in the Outbox. `daily` at 03:15 Dhaka time:
  - ends expired sessions;
  - removes preview links more than a day past their end;
  - runs the site check.

  Both are private functions with no public address; the proxy answers 404 for `/api/jobs/…`. Commands are in `docs/RUNBOOK.md`.
- **Site check (FR-127):** reports only, never deletes:
  - live or draft content using a file that is gone, in Trash, failed or still processing;
  - uploads that failed or never finished;
  - files missing in Cloudinary;
  - YouTube or Drive films that are private or removed;
  - files nothing uses;
  - Trash older than 30 days.

  The result is shown on the admin overview and kept in the audit log. A first run on the local database: 88 files, no problems, all four Drive films reachable. It found 7 pictures nothing uses: they were in the old site's image folder but on no page (`birthday/blue-wall`, `birthday/family`, `brand/mannequin`, `brand/sarees`, `catalogue/private-proposal`, `holud/aroni-arch`, `holud/aroni-green`).
- **Changed from the plan, owner to decide:** Trash older than 30 days is counted in the daily report, not deleted automatically. The SRS leaves the retention open (BR-106), and deleting for good can't be undone.
- **Accessibility (NFR-106):** the admin browser suite now runs axe's automatic WCAG 2.0, 2.1 and 2.2 A/AA checks on about 55 admin screens and states:
  - sign-in and authenticator steps, backup codes;
  - every content list, editor and new-item form;
  - media, requests, the outbox, the delete dialog, admins, the audit log and the account page.

  It found two things, both fixed in the admin's own stylesheet with its existing colours:
  - the menu's section headings, file placeholders and drag handles were 2.4:1 contrast; they now use the muted text colour, about 4.9:1;
  - a link inside a sentence was told apart by colour alone; such links are now underlined.

  Keyboard reordering keeps its own test (TC-013).
- **Public pages, report only (owner to decide, since fixing changes the look):** axe gives the new site exactly the same results as the old one on all 8 pages, at phone and desktop sizes. Already in the old design:
  - the words in the home and about pages' opening statement start faint and brighten while scrolling, so axe reads them at low contrast;
  - the gallery tab counters and the contact page's breadcrumb are low contrast;
  - the home page's sideways-scrolling strip can't be scrolled with a keyboard on phones.
- **Speed (SEO-113, TC-042), measured on this Mac:**
  - Method: Lighthouse 13.9.1, 3 runs per page, medians. The old site was served from `legacy/` with compression, like Hostinger; the new site from its production build, with pictures from Cloudinary.
  - Mobile score, old → new: home 98 → 100, events 84 → 94, services 90 → 96, gallery 78 → 92, journey 92 → 95, about 87 → 94, contact 98 → 100.
    - Largest paint is faster on every page (gallery 5.5 s → 3.3 s).
    - Layout shift is the same or lower.
    - Blocking time stays under 45 ms (limit 200 ms).
  - Desktop: equal or better on every page.
  - Accessibility, best-practice and SEO scores are the same or higher on every page; best practices and SEO are 100 on both.
- **Still short of the SRS budgets, as the old site was:** fixing these changes how pages look or load, so they are flagged to the owner, not done.
  - **Mobile largest paint above 2.5 s:** events 2.9 s, services 2.7, gallery 3.3, journey 2.8, about 2.7 (home and contact: 1.5 s).
    - On home, the largest paint is the heading. It is painted under the preloader, so the preloader's 2.3 seconds (SRS_AsIs NFR-005) aren't counted, and visitors see the page later than the number says.
  - **Desktop layout shift above 0.1:** services 0.42, journey 0.20, about 0.12.
  - **Pictures without width and height in the markup (SEO-110):** home 21, events 19, journey 11, about 8, services 7, gallery 5, contact 3. The old site has the same counts.
  - To be measured again on the Vercel preview, over a real network, before production.
- **A test run on a sleeping Mac:** two parity runs early on 2026-12-23 timed out on the old and the new site alike, one with a single test worker; that one took an hour instead of four minutes. The lid was closed and the Mac was on battery, so macOS kept it in maintenance sleep with only short wakes; even plain Node timers fired up to 9.5 seconds late. These runs say nothing about the code. The last full run with the Mac awake passed (96), and the only code changed after it is admin-only (`admin.css`, `ContentList.tsx`), covered by the admin suite (11 passed). Both browser suites are re-run with the Mac awake and on power before the Sprint 7 commit.
- **New packages:** `@vercel/schedules` 0.1.0 (pinned, beta), `@axe-core/playwright` (tests only).
- **GitHub (owner's request, 2026-12-23):** `tanvir17th/memorica` is public and was empty. Before the first push:
  - Every commit and every file to be committed was searched for the values in `.env.local`, common key formats and personal details. None were found.
  - `.gitignore` now covers every env file, database dumps and `AGENTS.md`.

  The history went to a `preview` branch only, and GitHub made `preview` the default branch because it was the only one. `main` was added later at the baseline commit (below).
- **Preview, separate from production (owner's request):**
  - **Neon:** branch `preview`, a copy of production, migrated to 0005 on its own. It went from 27 to 29 tables; every existing table kept its rows (595 in all). Production's `main` is still at 0002.
  - **Vercel:** project `memorica-preview` (team beta, Hobby): Next.js, Node 26.
    - It builds only the `preview` branch.
    - Variables are set for Preview only: the database, its own `ADMIN_PATH` and `AUTH_SECRET`, the site address and Cloudinary. There is no email key.
    - Vercel Authentication covers every deployment. "Protection Bypass for Automation" is on, so the admin's page refresh gets through (`src/server/content/revalidate.ts`).
  - Details are in `docs/RUNBOOK.md`, section 9.
- **Vercel plan (owner's decision, 2026-12-23):** the free Hobby plan only. No Pro plan, no Pro trial and nothing paid without the owner's explicit approval. The preview is for preview, testing and review only. Production goes to memorica.events later, separately, after the owner's review.
- **First deployment (owner approved, 2026-12-23):** Vercel makes every new project's first deployment a Production one, from GitHub too ("The first deployment of a new project is always a production deployment", Vercel docs, Environments). So the first deployment of `memorica-preview` is a blank page. It has no settings, no database, no site code and no address (`--skip-domain`). Later deployments of other branches are previews.
- **First preview (2026-12-23):** made from GitHub commit `286f014`, uploaded from the Mac, because Vercel's GitHub app can't see the repository yet; the owner has to grant it access. It was given the fixed preview address.

  Checks on the live preview: all 7 pages load with their Cloudinary pictures; an unknown address gets the site's 404 page; the security headers are present; the sitemap and robots.txt work; `/studio` and `/api/jobs/*` answer 404; and the preview admin address leads to its sign-in page.

  The contact form refuses other sites. One request marked as spam ("Preview check"), sent on purpose, was stored and emailed nothing. Signed out, every address sends visitors to Vercel's sign-in page.
- **GitHub connected (owner's request, 2026-12-23):** the owner gave Vercel's GitHub app access to `memorica` only, and `memorica-preview` is now connected to `tanvir17th/memorica`.
  - **Production branch `main`:** Vercel accepts only a branch that exists, so `main` was created on GitHub at the baseline commit `26ecde3`, the original static site. It holds none of the new work, which goes into `main` only with the owner's approval.
  - **Builds:** every push to `preview` deploys automatically as a Preview. The ignore rule skips every other branch, `main` included.
- **Vercel's terms:** Hobby is for "your personal or non-commercial use" (Terms, section 4). The preview stays within Hobby's features, limits and fair-use list, and a Hobby team is paused, not billed, when it goes over a limit. Whether a private preview of a business's site counts as non-commercial is Vercel's decision; we can't confirm it, and the owner has been told. The live site on memorica.events needs a plan decision before launch.
