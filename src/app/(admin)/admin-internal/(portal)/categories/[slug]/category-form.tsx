"use client";

import { useFormAction } from "@/components/admin/use-form-action";
import { useState } from "react";
import { MediaPicker } from "@/components/admin/media-picker";
import { SeoFields, type SeoValues } from "@/components/admin/seo-fields";
import { Thumb } from "@/components/admin/thumb";
import { Card, Field, FormMessage } from "@/components/admin/ui";
import type { AdminMedia } from "@/lib/admin/cms";
import { saveCategory, type CategoryFormState } from "../actions";

export function CategoryForm({ base, category, cover: initialCover, seo, seoImage }: {
  base: string;
  category: { id: string; slug: string; heading: string; description: string | null; coveredItems: string[]; cardTags: string[] };
  cover: AdminMedia | null;
  seo: SeoValues | null;
  seoImage: AdminMedia | null;
}) {
  const { state, pending, onSubmit } = useFormAction<CategoryFormState>(saveCategory.bind(null, category.id), {});
  const [cover, setCover] = useState<AdminMedia | null>(initialCover);
  const err = (k: string) => state.fieldErrors?.[k];

  return (
    <form onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-[1fr_18rem]">
      <div className="space-y-6">
        <FormMessage state={state} />
        <Card title="Copy">
          <div className="space-y-5">
            <Field label="Heading" htmlFor="heading" error={err("heading")} hint="Shown on the Events page and as the category page title.">
              <input id="heading" name="heading" defaultValue={category.heading} required maxLength={150} className="admin-input" />
            </Field>
            <Field label="Description" htmlFor="description" error={err("description")}>
              <textarea id="description" name="description" rows={5} defaultValue={category.description ?? ""} maxLength={2000} className="admin-input" />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Events we cover" htmlFor="coveredItems" error={err("coveredItems")} hint="One per line (up to 12).">
                <textarea id="coveredItems" name="coveredItems" rows={7} defaultValue={category.coveredItems.join("\n")} className="admin-input" />
              </Field>
              <Field label="Home-page card tags" htmlFor="cardTags" error={err("cardTags")} hint="One per line (up to 6), kept short.">
                <textarea id="cardTags" name="cardTags" rows={7} defaultValue={category.cardTags.join("\n")} className="admin-input" />
              </Field>
            </div>
          </div>
        </Card>
        <Card title="Search & sharing" description="Optional. Blank fields use the heading, description and cover.">
          <SeoFields seo={seo} image={seoImage} fallbackTitle={`${category.heading} | Memorica`} />
        </Card>
      </div>
      <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
        <Card title="Save">
          <p className="mb-4 text-sm text-slate-600">Categories are always live: saving updates the site immediately.</p>
          <div className="flex flex-col gap-2">
            <button type="submit" disabled={pending} className="admin-btn">{pending ? "Saving…" : "Save changes"}</button>
            <a href={`${base}/preview?category=${category.slug}`} target="_blank" rel="noopener" className="admin-btn-secondary">View page ↗</a>
          </div>
        </Card>
        <Card title="Cover image">
          <input type="hidden" name="coverAssetId" value={cover?.id ?? ""} />
          {cover ? <Thumb publicId={cover.publicId} type={cover.type} className="mb-3 aspect-[4/3] w-full" sizes="288px" /> : <div className="mb-3 flex aspect-[4/3] w-full items-center justify-center rounded-lg border border-dashed border-slate-300 text-sm text-slate-400">No cover</div>}
          <MediaPicker label={cover ? "Change" : "Choose cover"} kind="image" onSelect={([m]) => setCover(m ?? null)} />
          <p className="mt-2 text-xs text-slate-500">Save to apply.</p>
        </Card>
      </div>
    </form>
  );
}
