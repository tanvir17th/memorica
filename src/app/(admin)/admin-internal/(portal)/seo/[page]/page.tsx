import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/admin/auth";
import { getSeoRecord, isStaticPageKey } from "@/lib/admin/cms";
import { adminBase } from "@/lib/admin/config";
import { PAGE_LABELS } from "../pages";
import { PageSeoForm } from "./page-seo-form";

export const metadata: Metadata = { title: "Page SEO" };
export const instant = false;

export default async function PageSeoEditor({ params }: PageProps<"/admin-internal/seo/[page]">) {
  await requireAdminPage();
  const { page } = await params;
  if (!isStaticPageKey(page)) notFound();
  const { seo, image } = await getSeoRecord({ pageKey: page });
  const base = adminBase();
  return (
    <>
      <PageHeader back={{ href: `${base}/seo`, label: "SEO" }} title={`${PAGE_LABELS[page].label} page`} description={PAGE_LABELS[page].path} />
      <PageSeoForm base={base} pageKey={page} seo={seo} image={image} fallbackTitle={`${PAGE_LABELS[page].label} | Memorica`} />
    </>
  );
}
