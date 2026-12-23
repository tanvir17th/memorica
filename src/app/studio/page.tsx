import { sql } from "drizzle-orm";
import { CONTENT_TYPES } from "@/admin/types";
import { RefreshButton } from "@/components/studio/Bits";
import { Shell } from "@/components/studio/Shell";
import { SiteCheck } from "@/components/studio/SiteCheck";
import { db } from "@/db/client";
import { newRequestCount } from "@/server/contact/inbox";
import { contentCounts } from "@/server/content/tables";
import { latestIntegrity } from "@/server/integrity";
import { requirePage } from "@/server/page-auth";
import { can } from "@/server/rbac";

export const metadata = { title: "Overview" };

export default async function Overview() {
  const { session, base, csrf } = await requirePage("account.self", "");
  const role = session.user.role;
  const [counts, media, newRequests, check] = await Promise.all([
    contentCounts(db),
    db.execute(sql`select count(*) filter (where deleted_at is null and status = 'ready')::int as ready,
      count(*) filter (where deleted_at is null and kind = 'image' and not is_decorative and btrim(alt_text) = '')::int as no_alt,
      count(*) filter (where deleted_at is null and status in ('processing', 'failed'))::int as unfinished
      from media_assets`),
    can(role, "requests.read") ? newRequestCount(db) : Promise.resolve(null),
    latestIntegrity(db),
  ]);
  const m = media.rows[0] as { ready: number; no_alt: number; unfinished: number };
  return (
    <Shell session={session} base={base} csrf={csrf} active="home">
      <p className="eyebrow">Memorica admin</p>
      <h1>Hello, {session.user.name.split(" ")[0]}</h1>
      <hr className="gold-rule" />
      <div className="grid-cards">
        {newRequests !== null ? (
          <a className="card" href={`${base}/requests`}>
            <strong>Requests</strong>
            <span className="small muted">{newRequests ? `${newRequests} new booking request${newRequests === 1 ? "" : "s"}` : "No new booking requests"}</span>
          </a>
        ) : null}
        {CONTENT_TYPES.filter((t) => can(role, t.permission)).map((t) => {
          const c = counts[t.key];
          return (
            <a key={t.key} className="card" href={`${base}/content/${t.key}`}>
              <strong>{t.label}</strong>
              <span className="small muted">
                {c?.total ?? 0} item{c?.total === 1 ? "" : "s"}
                {c?.drafts ? ` · ${c.drafts} draft${c.drafts === 1 ? "" : "s"}` : ""}
                {c?.pending ? ` · ${c.pending} with unpublished changes` : ""}
              </span>
            </a>
          );
        })}
        <a className="card" href={`${base}/media`}>
          <strong>Media library</strong>
          <span className="small muted">{m.ready} files{m.no_alt ? ` · ${m.no_alt} without alt text` : ""}{m.unfinished ? ` · ${m.unfinished} unfinished uploads` : ""}</span>
        </a>
      </div>
      {can(role, "site.refresh") ? (
        <div className="card" style={{ marginTop: 24 }}>
          <h2>Public pages</h2>
          <p className="small muted">Pages refresh by themselves when you publish. If a refresh failed, run it here.</p>
          <RefreshButton base={base} csrf={csrf} />
        </div>
      ) : null}
      <SiteCheck base={base} report={check} />
    </Shell>
  );
}
