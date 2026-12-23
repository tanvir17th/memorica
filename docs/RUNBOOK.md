# Runbook

How to run the Memorica site day to day: deploy, roll back, restore the database, get back into the admin, change keys and take things down quickly. Commands run from the project folder on a computer with the project, Node and the Vercel CLI (`vercel login` once). Never paste a key or password into a chat, an issue or a commit.

## Where everything lives

| What | Where |
| --- | --- |
| Site and admin | Vercel, the project created for this site (not the old `memorica` project, which stays untouched). Functions run in Singapore (`sin1`). |
| Database | Neon, project `memorica` (Singapore, Postgres 16), branch `main`. |
| Pictures and videos | Cloudinary. Everything the site uploads lives under `memorica/site/`; nothing else in the account is touched. Long films are on YouTube or Google Drive. |
| Email | Resend, domain `memorica.events`. Sender `Memorica <hello@memorica.events>`; booking requests go to `hello@memorica.events`. |
| Domain and DNS | Hostinger. `www.memorica.events` is the main address. |
| Admin | `https://www.memorica.events/<ADMIN_PATH>/`. The address is the `ADMIN_PATH` setting in Vercel; it is linked from nowhere. |
| Code | GitHub, `tanvir17th/memorica` (public). Branch `preview` deploys the preview; `main` becomes the production branch when production is approved. |
| Preview | Vercel project `memorica-preview` with its own Neon branch `preview`, apart from production (section 9). |

## 1. Settings

Set in Vercel (Project → Settings → Environment Variables), separately for Production and Preview. A change takes effect only with the next deployment. `.env.example` explains each one.

| Setting | Production | Preview |
| --- | --- | --- |
| `DATABASE_URL` | Neon's pooled connection string | A separate Neon branch, never production's |
| `DATABASE_URL_UNPOOLED` | Neon's direct connection string (used by migrations) | The same branch's direct string |
| `ADMIN_PATH`, `AUTH_SECRET` | Their own values | Different values from production |
| `SITE_URL` | `https://www.memorica.events` | The preview's address |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | The site's own Cloudinary key | Same |
| `RESEND_API_KEY` | A key with Sending access to `memorica.events` only | Empty, unless email is being tested (emails then wait in the Outbox) |
| `EMAIL_FROM`, `CONTACT_TO_EMAIL` | Optional; the defaults above apply | Optional |

`TEST_DATABASE_URL` is for the tests on a developer's computer, never on Vercel.

## 2. Deploy

1. **Check on this computer.** All must pass: `npm run typecheck`, `npm test`, `npm run test:e2e`, then `npm run test:e2e:admin` (the two browser suites one after the other).
2. **Database first, if the release adds a migration** (a new file in `drizzle/`):
   - Take a backup (section 5).
   - `npm run db:status` shows what is applied; `npm run db:up` applies the rest. Both use `DATABASE_URL_UNPOOLED` (else `DATABASE_URL`) from `.env.local` or the environment, so check which database they name before going on.
   - Migrations so far only add things, so the code already live keeps working after them.
3. **Preview:** push to the `preview` branch. Vercel builds it in the `memorica-preview` project (section 9). `vercel ls memorica-preview` lists the builds. Check it:
   - every page, and an unknown address (status 404);
   - the contact form;
   - signing in to the admin and publishing a test change;
   - `/sitemap.xml` and `/robots.txt`.
4. **Production:** set up only with the owner's approval: production settings, the production branch and the domain. The preview's database and settings are never production's.
5. **After:**
   - Open the home page.
   - Check the admin overview: the Site check card, and no "Refresh" warning.
   - Run `vercel schedules list` (section 4).

## 3. Roll back

- **The code:** `vercel rollback` (or Deployments → Instant Rollback in the dashboard) brings back the previous production deployment in seconds. The schedules follow whichever deployment is live.
  - After a rollback Vercel stops making new production deployments live by itself. Run `vercel promote <address>` when the fix is out.
  - The database is not rolled back with the code. That is fine as long as migrations only add things.
- **Content:** in the admin, open the item → History → restore an earlier version. It comes back as a draft; publish it.
- **A migration (rarely needed):** take a backup first, then `npm run db:down` undoes the latest migration (`drizzle/down/`).

## 4. Background jobs

Vercel Schedules run two private functions. They have no public address: `/api/jobs/…` answers 404 from outside.

| Name | When | What it does |
| --- | --- | --- |
| `email` | Every 15 minutes | Sends emails waiting in the Outbox; retries failed ones (1, 5, 15, 60, 180 minutes). |
| `daily` | 03:15 Dhaka time | Ends expired sessions, removes preview links over a day past their end, and runs the site check. |

**The site check reports only; it never deletes anything.** Its result is on the admin overview:

| It reports | What to do |
| --- | --- |
| Something live uses a file that is gone, in Trash, failed or still processing | Open the item and pick another file. |
| A file missing in Cloudinary | Media library → the file → Replace file. |
| A YouTube or Drive film that is private or removed | Fix its sharing, or replace the link. |
| Files nothing uses | Move them to Trash if they aren't needed. |
| Old Trash | Delete it for good when sure. |

Commands:

| To | Run |
| --- | --- |
| See the schedules and their next runs | `vercel schedules list` |
| See past runs | `vercel schedules executions list daily --since 7d` |
| Run one now | `vercel schedules invoke email` |
| Switch one off or on | `vercel schedules disable <name>`, `vercel schedules enable <name>` |

On preview deployments the schedules start switched off.

## 5. Database backups and restore

- **Neon's own history:** Neon can restore the branch to any moment inside its restore window: 6 hours on the Free plan, longer on paid plans.
  - In the Neon console, restore `main` to a time before the problem.
  - Neon keeps the state from before the restore as a backup branch, so a restore can itself be undone.
- **A file backup** (before every migration, and regularly):
  ```sh
  PGSSLROOTCERT=system pg_dump --format=custom --no-owner --no-privileges \
    --dbname "$DATABASE_URL_UNPOOLED" --file "backups/neon-memorica-$(date -u +%Y-%m-%dT%H-%M-%SZ).dump"
  ```
  `backups/` is not committed (git-ignored). Keep a copy off this computer.
- **Restoring a file backup:** never restore over the live database.
  1. Create an empty one: a new Neon branch, or a new database in the project.
  2. Run `pg_restore --no-owner --no-privileges --dbname "<its direct connection string>" <file>.dump`.
  3. Check the table counts and `npm run db:status`.
  4. Point `DATABASE_URL` and `DATABASE_URL_UNPOOLED` at it and redeploy.
  - On a plain local Postgres, drop the Neon-only lines first: `pg_restore -f - <file>.dump | grep -v pg_attver | psql -v ON_ERROR_STOP=1 "<local database>"`.

## 6. Locked out of the admin

| Problem | What to do |
| --- | --- |
| Too many wrong passwords | Sign-in locks for 15 minutes: after 5 tries for one email, or 20 from one network. Owners get an email. Wait, then try again. |
| Forgotten password | "Forgot your password?" on the sign-in page emails a reset link. Email sending must be set up. |
| Lost phone (authenticator) | Sign in with one of the 10 backup codes. Then ask another Owner: Admins → Reset authenticator. You set up a new one at your next sign-in. |
| The only Owner lost the authenticator and the backup codes | On a computer with the project, run `npm run admin:recover` (below). |
| No Owner at all | `npm run admin:create-owner`. It is refused while an Owner exists. |
| Forgotten admin address | It is the `ADMIN_PATH` setting in Vercel. |

`npm run admin:recover` needs `DATABASE_URL` pointing at production. Before changing anything, it shows the database and asks you to type its host name. It then resets the authenticator, ends that admin's sessions and, if you choose, sets a new password. The next sign-in sets up the authenticator again.

## 7. Change keys

In every case: change the value in Vercel, redeploy, then remove the old key where it was issued. Keep `.env.local` on the developer's computer in step.

| Key | New value from | What else happens |
| --- | --- | --- |
| `ADMIN_PATH` | 12–64 characters, a–z, 0–9 and `-`, e.g. `openssl rand -hex 11` | The old address answers 404. Everyone signs in again, because the session cookie belongs to the address. |
| `AUTH_SECRET` | `openssl rand -base64 48` | All preview links stop working. Every authenticator stops working: each admin signs in with a backup code and sets it up again, or is reset with `npm run admin:recover`. Sessions are kept. |
| Cloudinary key and secret | Cloudinary → Settings → API Keys → new key | The cloud name stays. Remove the old key after the redeploy. |
| `RESEND_API_KEY` | Resend → API Keys → new key, Sending access, domain `memorica.events` | Emails that fail meanwhile wait in the Outbox and are retried. |
| Neon password | Neon → Roles → reset the password | Update both connection strings. Until the redeploy is live, the public pages keep working, but the contact form shows its "couldn't be sent" box and the admin is down. Do it at a quiet time. |

## 8. Take something down quickly

- **One item on the site:** admin → open it → Unpublish (or Move to Trash). The page is rebuilt within seconds. If the overview shows that a refresh failed, press "Refresh".
- **A picture or video:** in the Media library, the file lists where it is used. Remove those uses, then Move to Trash. "Delete for good" (Owners) also deletes it from Cloudinary.
- **The whole site:** `vercel project pause <project>` shows visitors an error page at once. `vercel project resume <project>` brings it back. To go back to an earlier version instead, roll back (section 3).
- **A suspected break-in to the admin:**
  1. Admins → Disable the account (it is signed out at once).
  2. Change `ADMIN_PATH` and `AUTH_SECRET` (section 7).
  3. Read the Audit log.

## 9. The preview

A full copy of the site for checking changes before production. Nothing in it reaches production.

| Part | What it is |
| --- | --- |
| Code | Branch `preview` of `tanvir17th/memorica`, connected to the Vercel project `memorica-preview`. Every push to it is built there as a Preview, and an ignore rule skips every other branch. The production branch is `main`. It holds the original static site (commit `26ecde3`) and gets the new site only with the owner's approval. |
| Address | `https://memorica-preview-git-preview-beta-f29.vercel.app`, plus one address per deployment. All of them are behind Vercel Authentication: open them while signed in to Vercel. The project's own address, `memorica-preview.vercel.app`, serves nothing. |
| Database | Neon branch `preview` of project `memorica`: a copy of production taken on 2026-12-23, migrated on its own. Changes there never reach production's `main` branch. |
| Settings | Preview environment only, in Vercel. They have their own `ADMIN_PATH` and `AUTH_SECRET`, and no email key, so emails wait in the Outbox. A local copy is in `.env.preview.local` (git-ignored; never share it). |
| Schedules | Switched off on previews (section 4). |

- **The preview's first Owner:** run `npx tsx --env-file=.env.preview.local scripts/admin.ts create-owner`. It shows the preview database's host name; type it to confirm. The preview admin is at the preview address followed by `/<ADMIN_PATH>/`, where `ADMIN_PATH` is the one in `.env.preview.local`.
- **The site refreshing its own pages:** Vercel Authentication would block this request too. "Protection Bypass for Automation" is switched on in the project, and the admin sends that secret with the request (`src/server/content/revalidate.ts`).
- **Fresh data from production:** in the Neon console, reset branch `preview` from its parent. Everything done on the preview is lost. Then run the migrations on it again, with both connection strings taken from `.env.preview.local`. Never use `.env.local` for this: it points at production.
- **Keep the placeholder deployment.** Vercel makes a new project's first deployment a Production one, even from GitHub. With the owner's approval, the first deployment of `memorica-preview` is a blank page. It was made with `vercel deploy --prod --skip-domain` from a folder holding only an empty `index.html` and a `vercel.json` of `{"framework": null}`. It has no settings, no database and no site code, and it isn't on any address. If every deployment of the project is deleted, Vercel's rule applies again to the next one.
- **Deploying the preview without GitHub** (only if the GitHub connection stops working). Use the exact commit on GitHub, never this folder, which holds env files and backups:
  1. `git fetch origin`, then `git archive origin/preview | tar -x -C <new empty folder>`.
  2. In that folder: `vercel deploy --project memorica-preview --scope beta-f29 --environment preview --yes`.
  3. `vercel alias set <deployment address> memorica-preview-git-preview-beta-f29.vercel.app --scope beta-f29`. The preview's `SITE_URL` is this address, used for search tags, the sitemap and invite and reset links.

  Never run `vercel link` or `vercel env pull` in this folder: they can overwrite `.env.local`.
- **Checking a deployment behind Vercel Authentication:** from a folder outside this project, run `vercel curl <address> --scope beta-f29 --yes -- <curl options>`.
