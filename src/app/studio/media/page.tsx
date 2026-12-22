import { MediaLibrary } from "@/components/studio/Media";
import { NotAllowed, Shell } from "@/components/studio/Shell";
import { db } from "@/db/client";
import { listMedia, listQuery } from "@/server/media/library";
import { requirePage } from "@/server/page-auth";
import { can } from "@/server/rbac";

export const metadata = { title: "Media library" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function MediaPage({ searchParams }: Props) {
  const { session, base, csrf, allowed } = await requirePage("media.edit", "/media");
  if (!allowed) return <Shell session={session} base={base} csrf={csrf} active="media"><h1>Media library</h1><NotAllowed /></Shell>;
  const sp = await searchParams;
  const raw = Object.fromEntries(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string" && e[1] !== ""));
  const parsed = listQuery.safeParse(raw);
  const query = parsed.success ? parsed.data : {};
  const initial = await listMedia(db, query);
  return (
    <Shell session={session} base={base} csrf={csrf} active="media">
      <h1>Media library</h1>
      <p className="muted small">Every picture and video the site uses. Files in use can’t be deleted; replacing a file keeps it everywhere it’s used.</p>
      <MediaLibrary base={base} csrf={csrf} initial={initial} initialQuery={parsed.success ? raw : {}} canPurge={can(session.user.role, "media.purge")} />
    </Shell>
  );
}
