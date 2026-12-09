"use client";

import { useState } from "react";
import type { AdminMedia } from "@/lib/admin/cms";
import { MediaPicker } from "./media-picker";
import { Thumb } from "./thumb";

export type SeoValues = {
  metaTitle: string | null;
  metaDescription: string | null;
  focusKeywords: string | null;
  canonicalUrl: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  noIndex: boolean;
};

function Counted({ name, label, value, limit, multiline, placeholder, hint }: { name: string; label: string; value: string | null; limit: number; multiline?: boolean; placeholder?: string; hint?: string }) {
  const [text, setText] = useState(value ?? "");
  const over = text.length > limit;
  const id = name.replace(".", "-");
  const props = { id, name, value: text, placeholder, onChange: (e: { target: { value: string } }) => setText(e.target.value), className: "admin-input" };
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-slate-700">{label}</label>
        <span className={`text-xs ${over ? "font-medium text-amber-700" : "text-slate-400"}`}>{text.length}/{limit}</span>
      </div>
      {multiline ? <textarea rows={3} {...props} /> : <input type="text" {...props} />}
      {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

/**
 * SEO controls shared by pages, events and categories (FR-12). Field names are prefixed
 * `seo.` and read on the server by seoFromForm(). Blank fields fall back to the page's own text.
 */
export function SeoFields({ seo, image, fallbackTitle }: { seo: SeoValues | null; image: AdminMedia | null; fallbackTitle: string }) {
  const [og, setOg] = useState<AdminMedia | null>(image);
  return (
    <div className="space-y-5">
      <Counted name="seo.metaTitle" label="Meta title" value={seo?.metaTitle ?? null} limit={60} placeholder={fallbackTitle} hint="Shown as the search-result headline. Aim for 50–60 characters." />
      <Counted name="seo.metaDescription" label="Meta description" value={seo?.metaDescription ?? null} limit={160} multiline hint="The snippet under the headline. Aim for 120–160 characters." />
      <Counted name="seo.focusKeywords" label="Focus keywords" value={seo?.focusKeywords ?? null} limit={200} placeholder="wedding planner dhaka, event management" hint="Comma-separated." />
      <Counted name="seo.canonicalUrl" label="Canonical URL" value={seo?.canonicalUrl ?? null} limit={300} hint="Leave blank unless this content is the copy of another page." />
      <details className="rounded-lg border border-slate-200 p-4">
        <summary className="cursor-pointer text-sm font-medium text-slate-700">Social sharing (Open Graph)</summary>
        <div className="mt-4 space-y-5">
          <Counted name="seo.ogTitle" label="Share title" value={seo?.ogTitle ?? null} limit={70} hint="Defaults to the meta title." />
          <Counted name="seo.ogDescription" label="Share description" value={seo?.ogDescription ?? null} limit={200} multiline hint="Defaults to the meta description." />
          <div>
            <p className="mb-1.5 text-sm font-medium text-slate-700">Share image</p>
            <input type="hidden" name="seo.ogImageAssetId" value={og?.id ?? ""} />
            <div className="flex items-center gap-4">
              {og ? <Thumb publicId={og.publicId} type={og.type} className="h-20 w-36" sizes="144px" /> : <div className="flex h-20 w-36 items-center justify-center rounded-lg border border-dashed border-slate-300 text-xs text-slate-400">Default image</div>}
              <div className="flex flex-col items-start gap-2">
                <MediaPicker label={og ? "Change image" : "Choose image"} kind="image" onSelect={([m]) => setOg(m ?? null)} />
                {og && <button type="button" onClick={() => setOg(null)} className="text-sm text-slate-500 hover:text-red-600">Remove</button>}
              </div>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">Cropped to 1200 × 630. Defaults to the cover image.</p>
          </div>
        </div>
      </details>
      <label className="flex items-start gap-3 text-sm text-slate-700">
        <input type="checkbox" name="seo.noIndex" defaultChecked={seo?.noIndex ?? false} className="mt-0.5 h-4 w-4 accent-brand-violet" />
        <span>Hide from search engines <span className="block text-xs text-slate-500">Adds noindex; the page stays reachable by link.</span></span>
      </label>
    </div>
  );
}
