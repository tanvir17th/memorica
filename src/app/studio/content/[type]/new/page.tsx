import { contentType } from "@/admin/types";
import { Editor } from "@/components/studio/Editor";
import { NotAllowed, Shell } from "@/components/studio/Shell";
import { requirePage } from "@/server/page-auth";
import { editorData } from "../../editor-data";

export const metadata = { title: "New item" };

type Props = { params: Promise<{ type: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function NewItemPage({ params, searchParams }: Props) {
  const { type: key } = await params;
  const sp = await searchParams;
  const type = contentType(key);
  const { session, base, csrf, allowed } = await requirePage(type?.permission ?? "content.edit", `/content/${key}/new`);
  const scopeParam = typeof sp.scope === "string" ? sp.scope : null;
  const scope = type?.scopes ? (type.scopes.find((x) => x.value === scopeParam) ?? type.scopes[0]).value : null;
  if (!type || type.fixedSet) {
    return <Shell session={session} base={base} csrf={csrf} active=""><h1>Not found</h1><p>This can’t be added here.</p></Shell>;
  }
  if (!allowed) return <Shell session={session} base={base} csrf={csrf} active={`content:${key}`}><h1>{type.label}</h1><NotAllowed /></Shell>;
  const data = await editorData(type, scope, null, session.user.role);
  const scopeLabel = type.scopes?.find((x) => x.value === scope)?.label;
  return (
    <Shell session={session} base={base} csrf={csrf} active={`content:${key}`}>
      <p className="small"><a href={`${base}/content/${key}${scope ? `?scope=${encodeURIComponent(scope)}` : ""}`}>← {type.label}{scopeLabel ? ` · ${scopeLabel}` : ""}</a></p>
      <h1>New {type.noun}</h1>
      <Editor base={base} csrf={csrf} typeKey={key} scope={scope} item={null} {...data} />
    </Shell>
  );
}
