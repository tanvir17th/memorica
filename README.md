# Memorica

The web platform for an event-management company: public site, hidden admin portal,
Neon PostgreSQL database and Cloudinary media.

- Architecture and content decisions: [docs/DECISIONS.md](docs/DECISIONS.md)
- Original static site (reference only, not served): [legacy/](legacy/)

## Stack
Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 3.4 · Drizzle ORM ·
Neon PostgreSQL · Cloudinary · Vercel

## Project layout
```
src/
  app/            Next.js routes
  config/site.ts  Business details: contact, socials, nav (edit here)
  content/        Code-managed content: services, team, testimonials, milestones, FAQ, stats
  db/             Drizzle schema, relations, client, seed data
  lib/            env validation, password hashing, legacy asset map
scripts/          migrate, upload assets, seed, create owner, local verification
drizzle/          Generated SQL migrations (commit these)
legacy/           The original HTML site
```

## First-time setup

1. **Install:** run `npm install` (Node 22 or newer).
2. **Create the services:**
   - A Neon project. Copy both the pooled and the direct connection strings.
   - A Cloudinary account. Copy the cloud name, API key and API secret.
3. **Configure:** copy `.env.example` to `.env.local` and fill it in.
4. **Database and content, in this order:**
   ```bash
   npm run db:migrate          # create tables
   npm run assets:upload       # upload legacy images to Cloudinary (idempotent)
   npm run db:seed             # categories, gallery, spotlight event, page SEO (idempotent)
   npm run admin:create-owner  # owner login from OWNER_* vars; then remove OWNER_PASSWORD
   ```
5. **Run:** `npm run dev`

## Admin portal (Memorica Studio)
- **Address:** `https://<your-site>/<ADMIN_PATH>`. It is linked from nowhere, and every
  other admin-looking URL returns 404. Keep `ADMIN_PATH` private, like a password.
- **Production:** set `ADMIN_PATH` and `IP_HASH_SECRET` in the Vercel project's
  environment variables. If either is missing or invalid, the portal is unreachable.
- **Changing the address:** change `ADMIN_PATH` and redeploy. Existing sessions end,
  because the cookie is scoped to the old path.
- **Locked out or forgotten password:** set `OWNER_PASSWORD` temporarily, run
  `npm run admin:create-owner -- --reset`, then remove it again. This also signs out
  every device.

## Managing content
Sign in at `/<ADMIN_PATH>`. The studio has these sections:
- **Events:** create an event (it starts as a draft), write its story in Markdown, choose
  a cover, add photos and videos with captions and alt text, then **Publish**. Use
  **Preview** to see a draft on the real site; only your browser sees it.
  - **Editing a live event:** your edits are kept as *pending changes*, and the live page
    stays as it is. Click **Publish changes** to make them live, or **Discard changes**.
    You can preview pending changes first.
  - **History:** at the bottom of the editor. **Undo last publish** puts the previous
    version back. **Restore** loads any older version as pending changes for you to
    check and publish.
  - **Changing the address:** if you change a live event's slug or category, the old
    address redirects to the new one.
- **Gallery:** add photos and videos (new items are drafts), set their order, filter
  and tile size, then publish.
- **Categories:** edit the copy, cover and SEO for the eight category pages.
- **Inquiries:** requests from the contact form. Reply by email, keep private notes and
  move each one through New → Contacted → Closed. Suspected spam is kept under **Spam**
  for 30 days, in case a real request was caught. **Delete permanently** removes
  someone's data on request.
- **Media:** every uploaded file and where it's used. You can delete a file only when
  nothing uses it. Deleting also removes it from Cloudinary. Use the **Unused** filter
  to tidy up.
- **SEO:** set search titles, descriptions and share images for the main pages. Events
  and categories have their own SEO section.

Published changes appear on the site immediately.

## Inquiry emails
New inquiries are always saved and shown in the studio. To be emailed about them as
well, set up [Resend](https://resend.com):
1. Create a free account, then create an API key with sending access.
2. In `.env.local`, and later in Vercel's environment variables, set:
   - `RESEND_API_KEY`;
   - `INQUIRY_EMAIL_TO`: your Resend account's email address. Until you verify a
     domain, Resend only delivers to that address.

   Keep the default `INQUIRY_EMAIL_FROM` until a domain is verified.
3. Restart the app. The inbox stops showing "Email notifications are not set up".

Replying to a notification email answers the visitor directly.

## Search engines
- `/sitemap.xml` and `/robots.txt` are generated automatically from published content.
  Use **Hide from search engines** in an item's SEO section to keep it out.
- Set `NEXT_PUBLIC_SITE_URL` to the real domain in production: every absolute URL
  (sitemap, canonical links, share cards and structured data) uses it.
- After launch, submit `https://<domain>/sitemap.xml` in Google Search Console.

## Changing the schema
Edit `src/db/schema.ts`, then:
```bash
npm run db:generate -- --name short_description   # writes drizzle/NNNN_*.sql; review and commit it
npm run db:migrate
```

## Checks
```bash
npm run typecheck
npm run lint
npm run build
# Migrations, seed idempotency and constraints against a throwaway local Postgres database:
VERIFY_DATABASE_URL=postgres://postgres@localhost:5432/postgres npm run db:verify-local
```
