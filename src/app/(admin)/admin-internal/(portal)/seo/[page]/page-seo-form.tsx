"use client";

import { useFormAction } from "@/components/admin/use-form-action";
import { SeoFields, type SeoValues } from "@/components/admin/seo-fields";
import { Card, FormMessage } from "@/components/admin/ui";
import type { AdminMedia } from "@/lib/admin/cms";
import { savePageSeo, type SeoFormState } from "../actions";

export function PageSeoForm({ base, pageKey, seo, image, fallbackTitle }: { base: string; pageKey: string; seo: SeoValues | null; image: AdminMedia | null; fallbackTitle: string }) {
  const { state, pending, onSubmit } = useFormAction<SeoFormState>(savePageSeo.bind(null, pageKey), {});
  return (
    <form onSubmit={onSubmit} className="max-w-2xl space-y-6">
      <FormMessage state={state} />
      <Card>
        <SeoFields seo={seo} image={image} fallbackTitle={fallbackTitle} />
      </Card>
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="admin-btn">{pending ? "Saving…" : "Save"}</button>
        <a href={`${base}/preview?page=${pageKey}`} target="_blank" rel="noopener" className="admin-btn-secondary">View page ↗</a>
      </div>
    </form>
  );
}
