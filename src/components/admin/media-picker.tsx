"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { AdminMedia } from "@/lib/admin/cms";
import { browseMedia } from "@/lib/admin/media-actions";
import { Thumb } from "./thumb";
import { ACCEPT_ALL, ACCEPT_IMAGES, UploadList, useUploader } from "./use-uploader";

type Props = {
  /** Button text that opens the picker. */
  label: string;
  multiple?: boolean;
  /** "image" hides videos and only accepts image uploads (covers, social images). */
  kind?: "image" | "any";
  onSelect: (media: AdminMedia[]) => void | Promise<void>;
  buttonClassName?: string;
};

/** Upload new files or choose from the media library (native <dialog>: focus trap + Escape). */
export function MediaPicker({ label, multiple = false, kind = "any", onSelect, buttonClassName = "admin-btn-secondary" }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<AdminMedia[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "image" | "video">(kind === "image" ? "image" : "all");
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, startLoading] = useTransition();
  const [saving, startSaving] = useTransition();
  const { upload, progress, busy, clear } = useUploader();

  const load = (reset: boolean, type = filter) =>
    startLoading(async () => {
      const res = await browseMedia({ type: type === "all" ? undefined : type, before: reset ? undefined : (next ?? undefined) });
      setItems((prev) => (reset ? res.items : [...prev, ...res.items]));
      setNext(res.next);
    });

  const open = () => {
    setSelected([]);
    clear();
    dialog.current?.showModal();
    load(true);
  };

  useEffect(() => {
    const d = dialog.current;
    const onClose = () => setSelected([]);
    d?.addEventListener("close", onClose);
    return () => d?.removeEventListener("close", onClose);
  }, []);

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : multiple ? [...prev, id] : [id]));

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const added = await upload([...files].slice(0, multiple ? 20 : 1));
    if (!added.length) return;
    setItems((prev) => [...added, ...prev.filter((p) => !added.some((a) => a.id === p.id))]);
    setSelected((prev) => (multiple ? [...new Set([...prev, ...added.map((a) => a.id)])] : [added[0]!.id]));
  };

  const confirm = () =>
    startSaving(async () => {
      const chosen = selected.map((id) => items.find((i) => i.id === id)!).filter(Boolean);
      await onSelect(chosen);
      dialog.current?.close();
    });

  return (
    <>
      <button type="button" onClick={open} className={buttonClassName}>{label}</button>
      <dialog ref={dialog} aria-label={label} className="w-[min(960px,95vw)] max-w-none rounded-2xl p-0 shadow-2xl backdrop:bg-slate-900/50">
        <div className="flex max-h-[85vh] flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <h2 className="font-semibold text-slate-800">{label}</h2>
            <div className="flex items-center gap-2">
              <label className={`admin-btn cursor-pointer ${busy ? "pointer-events-none opacity-60" : ""}`}>
                {busy ? "Uploading…" : `Upload ${kind === "image" ? "images" : "files"}`}
                <input type="file" className="sr-only" accept={kind === "image" ? ACCEPT_IMAGES : ACCEPT_ALL} multiple={multiple} disabled={busy} onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
              </label>
              <button type="button" onClick={() => dialog.current?.close()} className="admin-btn-secondary" aria-label="Close">✕</button>
            </div>
          </div>

          {progress.length > 0 && <div className="border-b border-slate-200 px-5 py-3"><UploadList progress={progress} /></div>}

          {kind === "any" && (
            <div className="flex gap-2 px-5 pt-4" role="group" aria-label="Show">
              {(["all", "image", "video"] as const).map((f) => (
                <button key={f} type="button" aria-pressed={filter === f} onClick={() => { setFilter(f); load(true, f); }}
                  className={`rounded-full px-3 py-1 text-sm ${filter === f ? "bg-brand-violet text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                  {f === "all" ? "All" : f === "image" ? "Images" : "Videos"}
                </button>
              ))}
            </div>
          )}

          <div className="flex-1 overflow-y-auto px-5 py-4">
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
              {items.map((m) => {
                const on = selected.includes(m.id);
                return (
                  <li key={m.id}>
                    <button type="button" onClick={() => toggle(m.id)} aria-pressed={on} title={m.filename ?? m.publicId}
                      className={`block w-full rounded-lg p-0.5 ring-2 transition ${on ? "ring-brand-violet" : "ring-transparent hover:ring-slate-300"}`}>
                      <Thumb publicId={m.publicId} type={m.type} alt={m.alt ?? ""} className="aspect-square w-full" />
                    </button>
                  </li>
                );
              })}
            </ul>
            {!items.length && !loading && <p className="py-10 text-center text-sm text-slate-500">Nothing here yet. Upload a file to get started.</p>}
            {next && (
              <div className="mt-4 text-center">
                <button type="button" disabled={loading} onClick={() => load(false)} className="admin-btn-secondary">{loading ? "Loading…" : "Load more"}</button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-5 py-4">
            <span className="text-sm text-slate-500">{selected.length ? `${selected.length} selected` : multiple ? "Select one or more" : "Select one"}</span>
            <button type="button" disabled={!selected.length || saving} onClick={confirm} className="admin-btn">{saving ? "Saving…" : "Use selected"}</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
