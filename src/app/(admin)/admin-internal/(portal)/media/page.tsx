import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/admin/auth";
import { adminBase } from "@/lib/admin/config";
import { listDeletionFailures, listLibrary } from "@/lib/admin/media-library";
import { MediaLibrary } from "./media-library";

export const metadata: Metadata = { title: "Media" };
export const instant = false;

const FILTERS = [
  { key: "all", label: "All" },
  { key: "image", label: "Images" },
  { key: "video", label: "Videos" },
  { key: "unused", label: "Unused" },
] as const;

export default async function MediaPage({ searchParams }: PageProps<"/admin-internal/media">) {
  await requireAdminPage();
  const sp = await searchParams;
  const filter = FILTERS.find((f) => f.key === sp.filter)?.key ?? "all";
  const before = typeof sp.before === "string" && !Number.isNaN(Date.parse(sp.before)) ? sp.before : undefined;
  const [{ items, next }, failures] = await Promise.all([
    listLibrary({ type: filter === "image" || filter === "video" ? filter : undefined, unused: filter === "unused", before }),
    listDeletionFailures(),
  ]);
  const base = adminBase();
  const href = (params: Record<string, string | undefined>) => {
    const q = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1]));
    return `${base}/media${q.size ? `?${q}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Media"
        description="Every photo and video uploaded to the studio. A file can be deleted only when nothing on the site uses it; deleting also removes it from Cloudinary."
      />
      <nav aria-label="Filter media" className="mb-6 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={href({ filter: f.key === "all" ? undefined : f.key })}
            aria-current={filter === f.key ? "page" : undefined}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 ring-inset ${filter === f.key ? "bg-brand-lilac text-brand-violet ring-brand-violet/30" : "text-slate-600 ring-slate-200 hover:bg-slate-50"}`}
          >
            {f.label}
          </Link>
        ))}
      </nav>
      <MediaLibrary key={`${filter}-${before ?? ""}`} items={items} failures={failures.map((f) => ({ publicId: f.cloudinaryPublicId, error: f.error, attempts: f.attempts }))} />
      <div className="mt-6 flex gap-4 text-sm font-medium">
        {before && <Link href={href({ filter: filter === "all" ? undefined : filter })} className="text-brand-violet hover:underline">← Newest</Link>}
        {next && <Link href={href({ filter: filter === "all" ? undefined : filter, before: next })} className="text-brand-violet hover:underline">Older files →</Link>}
      </div>
    </>
  );
}
