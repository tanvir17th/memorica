"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { eventCategories } from "@/db/schema";
import { requireAdminAction } from "@/lib/admin/auth";
import { publishChanges, saveSeo, seoFromForm } from "@/lib/admin/cms";

export type CategoryFormState = { error?: string; success?: string; fieldErrors?: Record<string, string> };

const lines = (max: number, each: number) =>
  z
    .string()
    .transform((v) => v.split("\n").map((l) => l.trim()).filter(Boolean))
    .pipe(z.array(z.string().max(each, `Keep each line under ${each} characters.`)).max(max, `Use at most ${max} lines.`));

const schema = z.object({
  heading: z.string().trim().min(1, "Add a heading.").max(150),
  description: z.string().trim().max(2000).transform((v) => v || null),
  coveredItems: lines(12, 80),
  cardTags: lines(6, 30),
  coverAssetId: z.union([z.literal("").transform(() => null), z.string().uuid()]),
});

/** Categories are live content: saving updates the public pages immediately. */
export async function saveCategory(categoryId: string, _prev: CategoryFormState, formData: FormData): Promise<CategoryFormState> {
  await requireAdminAction();
  z.string().uuid().parse(categoryId);
  const get = (k: string) => String(formData.get(k) ?? "");
  const parsed = schema.safeParse({ heading: get("heading"), description: get("description"), coveredItems: get("coveredItems"), cardTags: get("cardTags"), coverAssetId: get("coverAssetId") });
  const seo = seoFromForm(formData);
  if (!parsed.success || !seo.success) {
    const issues = [...(parsed.error?.issues ?? []), ...(seo.error?.issues.map((i) => ({ ...i, path: ["seo", ...i.path] })) ?? [])];
    return { error: "Please fix the highlighted fields.", fieldErrors: Object.fromEntries(issues.map((i) => [i.path.join("."), i.message])) };
  }
  await db.transaction(async (tx) => {
    await tx.update(eventCategories).set(parsed.data).where(eq(eventCategories.id, categoryId));
    await saveSeo({ categoryId }, seo.data, tx);
  });
  publishChanges("categories", "seo");
  refresh();
  return { success: "Saved. Changes are live." };
}
