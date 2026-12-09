import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/ui";
import { db } from "@/db";
import { eventCategories } from "@/db/schema";
import { requireAdminPage } from "@/lib/admin/auth";
import { getMedia, getSeoRecord } from "@/lib/admin/cms";
import { adminBase } from "@/lib/admin/config";
import { CategoryForm } from "./category-form";

export const metadata: Metadata = { title: "Edit category" };
export const instant = false;

export default async function EditCategoryPage({ params }: PageProps<"/admin-internal/categories/[slug]">) {
  await requireAdminPage();
  const { slug } = await params;
  const [category] = await db.select().from(eventCategories).where(eq(eventCategories.slug, slug));
  if (!category) notFound();
  const [cover, { seo, image }] = await Promise.all([
    category.coverAssetId ? getMedia(category.coverAssetId) : null,
    getSeoRecord({ categoryId: category.id }),
  ]);
  const base = adminBase();

  return (
    <>
      <PageHeader back={{ href: `${base}/categories`, label: "All categories" }} title={category.name} description={`/events/${category.slug}`} />
      <CategoryForm
        base={base}
        category={{
          id: category.id,
          slug: category.slug,
          heading: category.heading,
          description: category.description,
          coveredItems: category.coveredItems,
          cardTags: category.cardTags,
        }}
        cover={cover}
        seo={seo}
        seoImage={image}
      />
    </>
  );
}
