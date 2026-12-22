import { contentType } from "@/admin/types";
import { ContentList } from "@/components/studio/ContentList";
import { NotAllowed, Shell } from "@/components/studio/Shell";
import { db } from "@/db/client";
import { thumbUrl } from "@/data/media";
import * as s from "@/db/schema";
import { inArray } from "drizzle-orm";
import { listItems } from "@/server/content/engine";
import { HttpError } from "@/server/http";
import { requirePage } from "@/server/page-auth";
import { can } from "@/server/rbac";

export const metadata = { title: "Content" };

type Props = { params: Promise<{ type: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ContentListPage({ params, searchParams }: Props) {
  const { type: key } = await params;
  const sp = await searchParams;
  const type = contentType(key);
  const { session, base, csrf, allowed } = await requirePage(type?.permission ?? "content.edit", `/content/${key}`);
  if (!type) {
    return <Shell session={session} base={base} csrf={csrf} active="">
      <h1>Not found</h1><p>There’s no such kind of content.</p>
    </Shell>;
  }
  if (!allowed) return <Shell session={session} base={base} csrf={csrf} active={`content:${key}`}><h1>{type.label}</h1><NotAllowed /></Shell>;
  const trash = sp.trash === "1" && type.publishable && !type.fixedSet;
  const scopeParam = typeof sp.scope === "string" ? sp.scope : null;
  let data;
  try {
    data = await listItems(db, key, scopeParam, trash);
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) data = await listItems(db, key, null, trash);
    else throw e;
  }
  const scope = data.scope;
  const scopeInfo = type.scopes?.find((x) => x.value === scope) ?? null;
  const ids = [...new Set(data.items.map((x) => x.thumbMediaId).filter((x): x is string => !!x))];
  const assets = ids.length ? await db.select().from(s.mediaAssets).where(inArray(s.mediaAssets.id, ids)) : [];
  const thumbOf = new Map(assets.map((a) => [a.id, thumbUrl(a, 128, 88)]));
  const thumbs = Object.fromEntries(data.items.map((x) => [x.id, x.thumbMediaId ? thumbOf.get(x.thumbMediaId) ?? null : null]));
  const q = (extra: Record<string, string | null>) => {
    const p = new URLSearchParams(Object.entries({ scope, ...extra }).filter((e): e is [string, string] => !!e[1]));
    return p.size ? `?${p}` : "";
  };
  const full = scopeInfo?.max != null && data.items.length >= scopeInfo.max && !trash;
  return (
    <Shell session={session} base={base} csrf={csrf} active={`content:${key}`}>
      <div className="row" style={{ marginBottom: 6 }}>
        <h1 style={{ margin: 0 }}>{type.label}</h1>
        <span className="spacer" />
        {!type.fixedSet && !trash ? (
          full ? <span className="small muted">At most {scopeInfo!.max} here (unpublish or trash one to add another)</span>
            : <a className="btn primary" href={`${base}/content/${key}/new${q({})}`}>Add {type.noun}</a>
        ) : null}
      </div>
      <p className="muted small">{type.help}{scopeInfo?.help ? ` ${scopeInfo.help}` : ""}</p>
      {type.scopes && type.scopes.length > 1 ? (
        <nav className="tabs" aria-label="Lists">
          {type.scopes.map((x) => <a key={x.value} href={`${base}/content/${key}${q({ scope: x.value, trash: trash ? "1" : null })}`} aria-current={x.value === scope ? "page" : undefined}>{x.label}</a>)}
        </nav>
      ) : null}
      {type.publishable && !type.fixedSet ? (
        <p className="small">
          {trash ? <a href={`${base}/content/${key}${q({})}`}>← Back to the list</a> : <a href={`${base}/content/${key}${q({ trash: "1" })}`}>Trash</a>}
        </p>
      ) : null}
      <ContentList base={base} csrf={csrf} typeKey={key} scope={scope} items={data.items} thumbs={thumbs} trash={trash}
        canReorder={!type.fixedSet && can(session.user.role, type.permission)} />
    </Shell>
  );
}
