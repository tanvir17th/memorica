"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Thumb } from "@/components/admin/thumb";
import type { DeleteResult, Usage } from "@/lib/admin/media-library";
import { deleteMediaFiles, retryCloudinaryDeletions } from "./actions";

type Item = {
  id: string;
  publicId: string;
  type: "image" | "video";
  width: number | null;
  height: number | null;
  bytes: number | null;
  filename: string | null;
  createdAt: string;
  usage: Usage[];
};

type Failure = { publicId: string; error: string | null; attempts: number };

const size = (b: number | null) => (b == null ? "" : b < 1024 * 1024 ? `${Math.round(b / 1024)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);
const nameOf = (i: Item) => i.filename ?? i.publicId.split("/").at(-1)!;

function describe(r: DeleteResult) {
  const parts = [];
  if (r.deleted) parts.push(`Deleted ${r.deleted} file${r.deleted === 1 ? "" : "s"}.`);
  if (r.inUse.length) parts.push(`${r.inUse.length} ${r.inUse.length === 1 ? "was" : "were"} kept because ${r.inUse.length === 1 ? "it is" : "they are"} now in use.`);
  if (r.cloudFailures) parts.push(`Cloudinary didn't confirm ${r.cloudFailures} removal${r.cloudFailures === 1 ? "" : "s"}; retry below.`);
  return parts.join(" ") || "Nothing to delete.";
}

/** Grid of library files with usage and safe deletion (F-1). */
export function MediaLibrary({ items, failures }: { items: Item[]; failures: Failure[] }) {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const unused = items.filter((i) => i.usage.length === 0);

  const remove = (ids: string[], what: string) => {
    if (!confirm(`Delete ${what} permanently? ${ids.length === 1 ? "It is" : "They are"} also removed from Cloudinary. This cannot be undone.`)) return;
    start(async () => {
      const r = await deleteMediaFiles(ids);
      setMessage({ ok: !r.inUse.length && !r.cloudFailures, text: describe(r) });
    });
  };

  return (
    <div className="space-y-6">
      <div role="status" aria-live="polite">
        {message && (
          <p className={`rounded-lg border px-3 py-2 text-sm ${message.ok ? "border-green-200 bg-green-50 text-green-800" : "border-amber-200 bg-amber-50 text-amber-900"}`}>{message.text}</p>
        )}
      </div>

      {failures.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-medium">
            {failures.length} file{failures.length === 1 ? " was" : "s were"} removed from the library but Cloudinary hasn&apos;t confirmed the deletion.
          </p>
          <p className="mt-0.5 text-xs">Nothing on the site uses {failures.length === 1 ? "it" : "them"}. Last error: {failures[0]!.error ?? "unknown"}</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => start(async () => {
              const left = await retryCloudinaryDeletions();
              setMessage({ ok: left === 0, text: left === 0 ? "Cloudinary cleanup finished." : `${left} still failing. Try again later.` });
            })}
            className="admin-btn-secondary mt-2 min-h-9 px-3 text-sm"
          >
            Retry Cloudinary cleanup
          </button>
        </div>
      )}

      {unused.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
          <span>{unused.length} unused file{unused.length === 1 ? "" : "s"} on this page.</span>
          <button type="button" disabled={busy} onClick={() => remove(unused.map((i) => i.id), `${unused.length} unused file${unused.length === 1 ? "" : "s"}`)} className="admin-btn-secondary min-h-9 px-3 text-sm">
            Delete unused on this page
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <p className="text-sm text-slate-500">No files here.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy={busy}>
          {items.map((item) => (
            <li key={item.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-3">
              <Thumb publicId={item.publicId} type={item.type} className="aspect-[4/3] w-full" sizes="(min-width: 1280px) 260px, (min-width: 640px) 45vw, 90vw" />
              <p className="mt-2 truncate text-sm font-medium text-slate-800" title={item.publicId}>{nameOf(item)}</p>
              <p className="text-xs text-slate-500">
                {[item.type === "video" ? "Video" : "Image", item.width && item.height ? `${item.width}×${item.height}` : null, size(item.bytes)].filter(Boolean).join(" · ")}
              </p>
              <div className="mt-2 flex-1 text-xs">
                {item.usage.length === 0 ? (
                  <span className="inline-flex rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">Unused</span>
                ) : (
                  <details>
                    <summary className="cursor-pointer font-medium text-brand-violet">Used in {item.usage.length} place{item.usage.length === 1 ? "" : "s"}</summary>
                    <ul className="mt-1 space-y-0.5 text-slate-600">
                      {item.usage.map((u, i) => (
                        <li key={i}>{u.href ? <Link href={u.href} className="hover:text-brand-violet hover:underline">{u.label}</Link> : u.label}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
              <button
                type="button"
                disabled={busy || item.usage.length > 0}
                title={item.usage.length ? "In use: remove it from the places listed first." : undefined}
                onClick={() => remove([item.id], `“${nameOf(item)}”`)}
                className="mt-3 self-start text-sm font-medium text-red-600 hover:underline disabled:cursor-not-allowed disabled:text-slate-300 disabled:no-underline"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
