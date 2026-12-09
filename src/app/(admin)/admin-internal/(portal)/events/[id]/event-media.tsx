"use client";

import { useState, useTransition } from "react";
import { MediaPicker } from "@/components/admin/media-picker";
import { Thumb } from "@/components/admin/thumb";
import { Card } from "@/components/admin/ui";
import { addEventMedia, moveEventMedia, removeEventMedia, updateEventMediaText } from "../actions";

type Item = { assetId: string; caption: string | null; altText: string | null; publicId: string; type: "image" | "video" };

function MediaRow({ eventId, item, index, count }: { eventId: string; item: Item; index: number; count: number }) {
  const [caption, setCaption] = useState(item.caption ?? "");
  const [alt, setAlt] = useState(item.altText ?? "");
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);
  const dirty = caption !== (item.caption ?? "") || alt !== (item.altText ?? "");
  const run = (fn: () => Promise<unknown>) => start(async () => { await fn(); });
  const btn = "rounded-md px-2 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-40";

  return (
    <li className="flex flex-col gap-4 py-4 sm:flex-row" aria-busy={pending}>
      <Thumb publicId={item.publicId} type={item.type} alt={alt} className="aspect-[4/3] w-full shrink-0 sm:w-40" sizes="160px" />
      <div className="min-w-0 flex-1 space-y-3">
        <div>
          <label htmlFor={`cap-${item.assetId}`} className="mb-1 block text-xs font-medium text-slate-600">Caption</label>
          <input id={`cap-${item.assetId}`} value={caption} maxLength={1000} onChange={(e) => { setCaption(e.target.value); setSaved(false); }} className="admin-input" />
        </div>
        <div>
          <label htmlFor={`alt-${item.assetId}`} className="mb-1 block text-xs font-medium text-slate-600">Alt text <span className="font-normal text-slate-400">(describes the {item.type} for screen readers and search)</span></label>
          <input id={`alt-${item.assetId}`} value={alt} maxLength={255} onChange={(e) => { setAlt(e.target.value); setSaved(false); }} className="admin-input" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={!dirty || pending} onClick={() => run(async () => { await updateEventMediaText(eventId, item.assetId, { caption, altText: alt }); setSaved(true); })} className="admin-btn min-h-9 px-3 text-xs">Save text</button>
          {saved && !dirty && <span className="text-xs text-green-700">Saved</span>}
          <span className="mx-1 h-4 w-px bg-slate-200" />
          <button type="button" className={btn} disabled={pending || index === 0} onClick={() => run(() => moveEventMedia(eventId, item.assetId, "top"))} aria-label="Move to first">⤒</button>
          <button type="button" className={btn} disabled={pending || index === 0} onClick={() => run(() => moveEventMedia(eventId, item.assetId, "up"))} aria-label="Move up">↑</button>
          <button type="button" className={btn} disabled={pending || index === count - 1} onClick={() => run(() => moveEventMedia(eventId, item.assetId, "down"))} aria-label="Move down">↓</button>
          <button type="button" className={btn} disabled={pending || index === count - 1} onClick={() => run(() => moveEventMedia(eventId, item.assetId, "bottom"))} aria-label="Move to last">⤓</button>
          <button type="button" disabled={pending} onClick={() => confirm("Remove from this event? The file stays in the media library.") && run(() => removeEventMedia(eventId, item.assetId))} className="ml-auto text-xs font-medium text-red-600 hover:underline">Remove</button>
        </div>
      </div>
    </li>
  );
}

/** Ordered photos & videos on the event page (FR-11.1). For a live event, changes join the pending changes. */
export function EventMediaManager({ eventId, media, live }: { eventId: string; media: Item[]; live: boolean }) {
  const description = live
    ? "Shown on the event page in this order. Changes here are saved as pending changes: publish them with “Publish changes”."
    : "Shown on the event page in this order. Changes save immediately; captions and alt text save per item.";
  return (
    <Card className="mt-6" title={`Photos & videos (${media.length})`} description={description}>
      <MediaPicker label="Add photos or videos" multiple onSelect={(chosen) => addEventMedia(eventId, chosen.map((m) => m.id))} buttonClassName="admin-btn" />
      {media.length > 0 ? (
        <ul className="mt-4 divide-y divide-slate-100">
          {media.map((m, i) => <MediaRow key={m.assetId} eventId={eventId} item={m} index={i} count={media.length} />)}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-slate-500">No photos or videos yet.</p>
      )}
    </Card>
  );
}
