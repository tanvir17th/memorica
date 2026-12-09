"use client";

import { useFormAction } from "@/components/admin/use-form-action";
import { useState } from "react";
import { MediaPicker } from "@/components/admin/media-picker";
import { SeoFields, type SeoValues } from "@/components/admin/seo-fields";
import { Thumb } from "@/components/admin/thumb";
import { Card, Field, FormMessage } from "@/components/admin/ui";
import type { AdminMedia } from "@/lib/admin/cms";
import { deleteEvent, saveEvent, type EventFormState } from "../actions";

type EventValues = {
  id: string;
  title: string;
  slug: string;
  categoryId: string;
  summary: string | null;
  content: string | null;
  eventDate: string | null;
  location: string | null;
  isWeddingSpotlight: boolean;
  status: "draft" | "published";
  publishedAt: string | null;
};

export function EventForm({ base, event, cover: initialCover, categories, seo, seoImage }: {
  base: string;
  event: EventValues;
  cover: AdminMedia | null;
  categories: { id: string; slug: string; name: string }[];
  seo: SeoValues | null;
  seoImage: AdminMedia | null;
}) {
  const { state, pending, onSubmit } = useFormAction<EventFormState>(saveEvent.bind(null, event.id), {});
  const [cover, setCover] = useState<AdminMedia | null>(initialCover);
  const [categoryId, setCategoryId] = useState(event.categoryId);
  const isWedding = categories.find((c) => c.id === categoryId)?.slug === "wedding";
  const err = (k: string) => state.fieldErrors?.[k];
  const invalid = (k: string) => (err(k) ? { "aria-invalid": true as const, "aria-describedby": `${k}-error` } : {});
  const published = event.status === "published";

  return (
    <form onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-[1fr_18rem]">
      <div className="space-y-6">
        <FormMessage state={state} />
        <Card title="Details">
          <div className="space-y-5">
            <Field label="Title" htmlFor="title" error={err("title")}>
              <input id="title" name="title" defaultValue={event.title} required maxLength={255} className="admin-input" {...invalid("title")} />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Category" htmlFor="categoryId" error={err("categoryId")}>
                <select id="categoryId" name="categoryId" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="admin-input">
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="URL slug" htmlFor="slug" error={err("slug")} hint={published ? "Changing it changes the live address." : "Lowercase words joined by hyphens."}>
                <input id="slug" name="slug" defaultValue={event.slug} required maxLength={120} className="admin-input font-mono" {...invalid("slug")} />
              </Field>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Event date" htmlFor="eventDate" error={err("eventDate")}>
                <input id="eventDate" name="eventDate" type="date" defaultValue={event.eventDate ?? ""} className="admin-input" {...invalid("eventDate")} />
              </Field>
              <Field label="Location" htmlFor="location" error={err("location")}>
                <input id="location" name="location" defaultValue={event.location ?? ""} maxLength={255} placeholder="e.g. Dhaka" className="admin-input" />
              </Field>
            </div>
            <Field label="Summary" htmlFor="summary" error={err("summary")} hint="One or two sentences for event cards and search results.">
              <textarea id="summary" name="summary" rows={3} defaultValue={event.summary ?? ""} maxLength={500} className="admin-input" {...invalid("summary")} />
            </Field>
            <Field label="Story" htmlFor="content" error={err("content")} hint={<>Markdown: blank line between paragraphs, <code>## Heading</code>, <code>**bold**</code>, <code>- list item</code>, <code>[link](https://…)</code>. Photos go in the media section below.</>}>
              <textarea id="content" name="content" rows={12} defaultValue={event.content ?? ""} maxLength={20000} className="admin-input font-mono text-[13px] leading-relaxed" {...invalid("content")} />
            </Field>
          </div>
        </Card>
        <Card title="Search & sharing" description="Optional. Blank fields use the title, summary and cover image.">
          <SeoFields seo={seo} image={seoImage} fallbackTitle={`${event.title} | Memorica`} />
        </Card>
      </div>

      <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
        <Card title="Publishing">
          <p className="mb-4 text-sm text-slate-600">
            {published ? "Live on the site. Saved changes go live immediately." : "Draft: only visible to you in preview."}
          </p>
          <div className="flex flex-col gap-2">
            {published ? (
              <>
                <button type="submit" name="intent" value="save" disabled={pending} className="admin-btn">{pending ? "Saving…" : "Save changes"}</button>
                <button type="submit" name="intent" value="unpublish" disabled={pending} className="admin-btn-secondary">Unpublish</button>
              </>
            ) : (
              <>
                <button type="submit" name="intent" value="publish" disabled={pending} className="admin-btn">{pending ? "Saving…" : "Publish"}</button>
                <button type="submit" name="intent" value="save" disabled={pending} className="admin-btn-secondary">Save draft</button>
              </>
            )}
            <a href={`${base}/preview?event=${event.id}`} target="_blank" rel="noopener" className="admin-btn-secondary">Preview ↗</a>
          </div>
          <p className="mt-3 text-xs text-slate-500">Preview shows the last saved version.</p>
        </Card>

        <Card title="Cover image">
          <input type="hidden" name="coverAssetId" value={cover?.id ?? ""} />
          {cover ? <Thumb publicId={cover.publicId} type={cover.type} className="mb-3 aspect-[4/3] w-full" sizes="288px" /> : <div className="mb-3 flex aspect-[4/3] w-full items-center justify-center rounded-lg border border-dashed border-slate-300 text-sm text-slate-400">No cover yet</div>}
          {err("coverAssetId") && <p className="mb-2 text-sm text-red-600">{err("coverAssetId")}</p>}
          <div className="flex items-center gap-3">
            <MediaPicker label={cover ? "Change" : "Choose cover"} kind="image" onSelect={([m]) => setCover(m ?? null)} />
            {cover && <button type="button" onClick={() => setCover(null)} className="text-sm text-slate-500 hover:text-red-600">Remove</button>}
          </div>
          <p className="mt-2 text-xs text-slate-500">Save to apply.</p>
        </Card>

        <Card title="Wedding Spotlight">
          <label className={`flex items-start gap-3 text-sm ${isWedding ? "text-slate-700" : "text-slate-400"}`}>
            <input type="checkbox" name="isWeddingSpotlight" defaultChecked={event.isWeddingSpotlight} disabled={!isWedding} className="mt-0.5 h-4 w-4 accent-brand-violet" />
            <span>Feature on the Events page<span className="block text-xs text-slate-500">Replaces the current spotlight. Wedding events only.</span></span>
          </label>
          {err("isWeddingSpotlight") && <p className="mt-2 text-sm text-red-600">{err("isWeddingSpotlight")}</p>}
        </Card>

        <Card title="Delete">
          <button
            type="button"
            className="text-sm font-medium text-red-600 hover:underline"
            onClick={async () => {
              if (confirm(`Delete “${event.title}”? Its photos stay in the media library. This cannot be undone.`)) await deleteEvent(event.id);
            }}
          >
            Delete this event
          </button>
        </Card>
      </div>
    </form>
  );
}
