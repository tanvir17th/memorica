"use client";

import Link from "next/link";
import { useTransition } from "react";
import { MediaPicker } from "@/components/admin/media-picker";
import { Thumb } from "@/components/admin/thumb";
import { StatusBadge } from "@/components/admin/ui";
import { addGalleryItems, moveGalleryItem, publishAllGalleryDrafts, setGalleryStatus } from "./actions";

type Item = { id: string; title: string; status: "draft" | "published"; layout: string; filter: string; publicId: string; type: "image" | "video"; alt: string | null };

export function GalleryManager({ base, items }: { base: string; items: Item[] }) {
  const [pending, start] = useTransition();
  const drafts = items.filter((i) => i.status === "draft").length;
  const btn = "rounded-md px-2 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-40";
  const run = (fn: () => Promise<unknown>) => start(async () => { await fn(); });

  return (
    <div aria-busy={pending}>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <MediaPicker label="Add photos or videos" multiple buttonClassName="admin-btn" onSelect={(m) => addGalleryItems(m.map((x) => x.id))} />
        {drafts > 0 && (
          <button type="button" disabled={pending} onClick={() => confirm(`Publish ${drafts} draft item${drafts === 1 ? "" : "s"}?`) && run(publishAllGalleryDrafts)} className="admin-btn-secondary">
            Publish {drafts} draft{drafts === 1 ? "" : "s"}
          </button>
        )}
        <a href={`${base}/preview?page=gallery`} target="_blank" rel="noopener" className="admin-btn-secondary">Preview with drafts ↗</a>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item, i) => (
          <li key={item.id} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
            <Link href={`${base}/gallery/${item.id}`} className="block">
              <Thumb publicId={item.publicId} type={item.type} alt={item.alt ?? ""} className="aspect-[4/3] w-full rounded-none" sizes="(min-width: 1024px) 300px, 50vw" />
            </Link>
            <div className="flex flex-1 flex-col gap-2 p-3">
              <div className="flex items-start justify-between gap-2">
                <Link href={`${base}/gallery/${item.id}`} className="min-w-0 truncate text-sm font-medium text-slate-800 hover:text-brand-violet">{item.title}</Link>
                <StatusBadge status={item.status} />
              </div>
              <p className="text-xs text-slate-500">#{i + 1} · {item.filter} · {item.layout}{!item.alt && <span className="text-amber-700"> · no alt text</span>}</p>
              <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
                <button type="button" className={btn} disabled={pending || i === 0} onClick={() => run(() => moveGalleryItem(item.id, "top"))} aria-label={`Move ${item.title} to first`}>⤒</button>
                <button type="button" className={btn} disabled={pending || i === 0} onClick={() => run(() => moveGalleryItem(item.id, "up"))} aria-label={`Move ${item.title} earlier`}>←</button>
                <button type="button" className={btn} disabled={pending || i === items.length - 1} onClick={() => run(() => moveGalleryItem(item.id, "down"))} aria-label={`Move ${item.title} later`}>→</button>
                <button type="button" className={btn} disabled={pending || i === items.length - 1} onClick={() => run(() => moveGalleryItem(item.id, "bottom"))} aria-label={`Move ${item.title} to last`}>⤓</button>
                <button type="button" disabled={pending} onClick={() => run(() => setGalleryStatus(item.id, item.status === "published" ? "draft" : "published"))} className="ml-auto text-xs font-medium text-brand-violet hover:underline">
                  {item.status === "published" ? "Unpublish" : "Publish"}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {!items.length && <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">The gallery is empty.</p>}
    </div>
  );
}
