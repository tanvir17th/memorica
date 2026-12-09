"use client";

import { useFormAction } from "@/components/admin/use-form-action";
import { useState } from "react";
import { Thumb } from "@/components/admin/thumb";
import { Card, Field, FormMessage } from "@/components/admin/ui";
import { deleteGalleryItem, saveGalleryItem, type GalleryFormState } from "../actions";

type Item = { id: string; title: string; caption: string | null; altText: string | null; categoryId: string | null; eventCardId: string | null; layout: "standard" | "wide" | "large"; status: "draft" | "published"; publicId: string; type: "image" | "video" };

export function GalleryItemForm({ item, categories, events }: { item: Item; categories: { id: string; name: string }[]; events: { id: string; title: string; categoryId: string; status: "draft" | "published" }[] }) {
  const { state, pending, onSubmit } = useFormAction<GalleryFormState>(saveGalleryItem.bind(null, item.id), {});
  const [eventId, setEventId] = useState(item.eventCardId ?? "");
  const linked = events.find((e) => e.id === eventId);
  const err = (k: string) => state.fieldErrors?.[k];

  return (
    <form onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-6">
        <FormMessage state={state} />
        <Card>
          <div className="space-y-5">
            <Field label="Title" htmlFor="title" error={err("title")} hint="Shown in the lightbox.">
              <input id="title" name="title" defaultValue={item.title} required maxLength={255} className="admin-input" />
            </Field>
            <Field label="Alt text" htmlFor="altText" error={err("altText")} hint="Describe what the photo shows, for screen readers and image search.">
              <input id="altText" name="altText" defaultValue={item.altText ?? ""} maxLength={255} className="admin-input" />
            </Field>
            <Field label="Caption" htmlFor="caption" error={err("caption")}>
              <textarea id="caption" name="caption" rows={3} defaultValue={item.caption ?? ""} maxLength={1000} className="admin-input" />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Linked event" htmlFor="eventCardId" hint={'Adds a "View the full event" link (once the event is published).'}>
                <select id="eventCardId" name="eventCardId" value={eventId} onChange={(e) => setEventId(e.target.value)} className="admin-input">
                  <option value="">None</option>
                  {events.map((e) => <option key={e.id} value={e.id}>{e.title}{e.status === "draft" ? " (draft)" : ""}</option>)}
                </select>
              </Field>
              <Field label="Gallery filter" htmlFor="categoryId" hint={linked ? "Follows the linked event's category." : undefined}>
                <select id="categoryId" name="categoryId" defaultValue={linked?.categoryId ?? item.categoryId ?? ""} key={linked?.categoryId ?? "free"} disabled={Boolean(linked)} className="admin-input">
                  <option value="">Behind the Scenes</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Tile size" htmlFor="layout" hint="Large spans 2×2 tiles, wide spans 2 columns.">
              <select id="layout" name="layout" defaultValue={item.layout} className="admin-input">
                <option value="standard">Standard</option>
                <option value="wide">Wide</option>
                <option value="large">Large</option>
              </select>
            </Field>
          </div>
        </Card>
      </div>
      <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
        <Card>
          <Thumb publicId={item.publicId} type={item.type} className="mb-4 aspect-[4/3] w-full" sizes="320px" />
          <Field label="Status" htmlFor="status">
            <select id="status" name="status" defaultValue={item.status} className="admin-input">
              <option value="draft">Draft (hidden)</option>
              <option value="published">Published</option>
            </select>
          </Field>
          <button type="submit" disabled={pending} className="admin-btn mt-4 w-full">{pending ? "Saving…" : "Save"}</button>
        </Card>
        <Card title="Delete">
          <button type="button" className="text-sm font-medium text-red-600 hover:underline" onClick={async () => { if (confirm("Remove this item from the gallery? The file stays in the media library.")) await deleteGalleryItem(item.id); }}>
            Remove from gallery
          </button>
        </Card>
      </div>
    </form>
  );
}
