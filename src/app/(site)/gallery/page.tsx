import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";
import Link from "next/link";
import { GalleryBrowser } from "@/components/media/gallery-browser";
import { CloudImage } from "@/components/ui/cloud-image";
import { PageHero, SectionHeading } from "@/components/ui/section-heading";
import { BEHIND_THE_SCENES, getCategories, getGallery, getSeo } from "@/lib/data/public";

export async function generateMetadata(): Promise<Metadata> {
  return buildMetadata(await getSeo({ page: "gallery" }), { title: "Gallery | Memorica", path: "/gallery" });
}

export default async function GalleryPage() {
  const [entries, categories] = await Promise.all([getGallery(), getCategories()]);
  // Only offer filters that have items, in category order, Behind the Scenes last.
  const present = new Set(entries.map((e) => e.filter));
  const filters = [
    ...categories.filter((c) => present.has(c.slug)).map((c) => ({ key: c.slug, label: c.name })),
    ...(present.has(BEHIND_THE_SCENES.slug) ? [{ key: BEHIND_THE_SCENES.slug, label: BEHIND_THE_SCENES.label }] : []),
  ];

  return (
    <>
      <PageHero
        title="Every Frame is a Cherished Highlight"
        subtitle="A visual journey through the events we've crafted with love"
        backgroundOpacity={0.2}
        background={<CloudImage source={{ src: "events-page/wedding-1.png", alt: "" }} fill sizes="100vw" priority className="object-cover" />}
      />
      <div className="container mx-auto max-w-7xl px-4 py-16">
        <SectionHeading size="md" className="mb-10" title="Our Event Gallery" />
        <GalleryBrowser entries={entries} filters={filters} />
        <div className="fade-up mt-16 text-center">
          <p className="mb-6 text-lg text-gray-500">Want to create your own memories with us?</p>
          <Link
            href="/contact"
            className="inline-block rounded-xl bg-gradient-to-r from-pink-500 to-violet-500 px-10 py-3 font-semibold text-white shadow-lg transition-all hover:scale-105 hover:from-pink-600 hover:to-violet-600"
          >
            Book Your Event Today
          </Link>
        </div>
      </div>
    </>
  );
}
