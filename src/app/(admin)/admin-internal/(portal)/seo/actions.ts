"use server";

import { refresh } from "next/cache";
import { requireAdminAction } from "@/lib/admin/auth";
import { isStaticPageKey, publishChanges, saveSeo, seoFromForm } from "@/lib/admin/cms";

export type SeoFormState = { error?: string; success?: string; fieldErrors?: Record<string, string> };

export async function savePageSeo(pageKey: string, _prev: SeoFormState, formData: FormData): Promise<SeoFormState> {
  await requireAdminAction();
  if (!isStaticPageKey(pageKey)) return { error: "Unknown page." };
  const seo = seoFromForm(formData);
  if (!seo.success) {
    return { error: "Please fix the highlighted fields.", fieldErrors: Object.fromEntries(seo.error.issues.map((i) => [["seo", ...i.path].join("."), i.message])) };
  }
  await saveSeo({ pageKey }, seo.data);
  publishChanges("seo");
  refresh();
  return { success: "Saved. Search and sharing details are live." };
}
