import { MediaDetail } from "@/components/studio/Media";
import { NotAllowed, Shell } from "@/components/studio/Shell";
import { db } from "@/db/client";
import { HttpError } from "@/server/http";
import { getMedia } from "@/server/media/library";
import { requirePage } from "@/server/page-auth";
import { can } from "@/server/rbac";

export const metadata = { title: "File" };

type Props = { params: Promise<{ id: string }> };

export default async function MediaItemPage({ params }: Props) {
  const { id } = await params;
  const { session, base, csrf, allowed } = await requirePage("media.edit", `/media/${id}`);
  if (!allowed) return <Shell session={session} base={base} csrf={csrf} active="media"><h1>Media library</h1><NotAllowed /></Shell>;
  let data;
  try {
    data = await getMedia(db, id);
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) {
      return <Shell session={session} base={base} csrf={csrf} active="media"><h1>Not found</h1><p>This file is no longer in the media library.</p></Shell>;
    }
    throw e;
  }
  return (
    <Shell session={session} base={base} csrf={csrf} active="media">
      <p className="small"><a href={`${base}/media`}>← Media library</a></p>
      <h1 style={{ wordBreak: "break-word" }}>{data.item.name}</h1>
      <MediaDetail key={`${data.item.id}:${data.item.fileVersion}`} base={base} csrf={csrf} initial={data.item} usages={data.usages} canPurge={can(session.user.role, "media.purge")} />
    </Shell>
  );
}
