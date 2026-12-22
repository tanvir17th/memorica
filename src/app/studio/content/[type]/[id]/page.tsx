import { decodeId } from "@/admin/routes";
import { contentType } from "@/admin/types";
import { Editor } from "@/components/studio/Editor";
import { NotAllowed, Shell } from "@/components/studio/Shell";
import { db } from "@/db/client";
import { getItem, type ItemView } from "@/server/content/engine";
import { HttpError } from "@/server/http";
import { requirePage } from "@/server/page-auth";
import { editorData } from "../../editor-data";

export const metadata = { title: "Edit" };

type Props = { params: Promise<{ type: string; id: string }> };

export default async function EditItemPage({ params }: Props) {
  const { type: key, id: rawId } = await params;
  const type = contentType(key);
  const { session, base, csrf, allowed } = await requirePage(type?.permission ?? "content.edit", `/content/${key}/${rawId}`);
  const notFound = <Shell session={session} base={base} csrf={csrf} active={type ? `content:${key}` : ""}><h1>Not found</h1><p>This item doesn’t exist (any more).</p></Shell>;
  if (!type) return notFound;
  if (!allowed) return <Shell session={session} base={base} csrf={csrf} active={`content:${key}`}><h1>{type.label}</h1><NotAllowed /></Shell>;
  let item: ItemView;
  try {
    item = await getItem(db, key, decodeId(rawId));
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) return notFound;
    throw e;
  }
  const data = await editorData(type, item.scope, item.live ? { ...item.live, ...item.form } : item.form, session.user.role);
  const scopeLabel = type.scopes?.find((x) => x.value === item.scope)?.label;
  return (
    <Shell session={session} base={base} csrf={csrf} active={`content:${key}`}>
      <p className="small"><a href={`${base}/content/${key}${item.scope ? `?scope=${encodeURIComponent(item.scope)}` : ""}`}>← {type.label}{scopeLabel && type.key !== "settings" ? ` · ${scopeLabel}` : ""}</a></p>
      <h1>{item.title}</h1>
      <Editor key={`${item.id}:${item.version}`} base={base} csrf={csrf} typeKey={key} scope={item.scope} item={item} {...data} />
    </Shell>
  );
}
