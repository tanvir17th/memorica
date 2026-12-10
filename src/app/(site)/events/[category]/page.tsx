import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EventCard } from "@/components/site/event-card";
import { CloudImage } from "@/components/ui/cloud-image";
import { BookCallButton, CtaPanel } from "@/components/ui/cta";
import { Icon } from "@/components/ui/icon";
import { PageHero } from "@/components/ui/section-heading";
import { getCategories, getCategory, getPublishedEvents, getSeo } from "@/lib/data/public";
import { buildMetadata } from "@/lib/seo";
import { breadcrumbs, JsonLd } from "@/lib/structured-data";

/**
 * D-18: unknown slugs block on a full render so notFound() can send a real 404 status.
 * Known slugs are still prerendered via generateStaticParams; publishing revalidates their tags.
 */
export const instant = false;

export async function generateStaticParams() {
  return (await getCategories()).map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/events/[category]">): Promise<Metadata> {
  const category = await getCategory((await params).category);
  if (!category) notFound();
  return buildMetadata(await getSeo({ categorySlug: category.slug }), {
    title: `${category.heading} | Memorica`,
    description: category.description,
    path: `/events/${category.slug}`,
    image: category.cover,
  });
}

export default async function CategoryPage({ params }: PageProps<"/events/[category]">) {
  const { category: slug } = await params;
  const [category, events] = await Promise.all([getCategory(slug), getPublishedEvents(slug)]);
  if (!category) notFound();

  return (
    <>
      <JsonLd graph={[breadcrumbs([{ name: "Home", path: "/" }, { name: "Events", path: "/events" }, { name: category.heading, path: `/events/${category.slug}` }])]} />
      <PageHero
        title={category.heading}
        subtitle="Our portfolio"
        backgroundOpacity={0.25}
        background={category.cover && <CloudImage source={category.cover} alt="" fill sizes="100vw" priority className="object-cover" />}
      />

      <div className="container mx-auto max-w-6xl px-4 py-16">
        <nav aria-label="Breadcrumb" className="mb-10 text-sm text-gray-500">
          <ol className="flex flex-wrap items-center gap-2">
            <li>
              <Link href="/events" className="hover:text-brand-violet">Events</Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="font-medium text-brand-navy">{category.heading}</li>
          </ol>
        </nav>

        <div className="mb-16 grid gap-12 md:grid-cols-2">
          <div className="fade-left">
            <h2 className="mb-6 font-display text-3xl text-brand-navy md:text-4xl">Why plan your {category.name.toLowerCase()} event with us</h2>
            {category.description && <p className="mb-6 leading-relaxed text-gray-500">{category.description}</p>}
            <BookCallButton category={category.slug} />
          </div>
          <div className="fade-right">
            <h3 className="mb-3 text-base font-semibold text-gray-700">Events We Cover</h3>
            <ul className="flex flex-wrap gap-2">
              {category.coveredItems.map((item) => (
                <li key={item} className="rounded-full bg-brand-lilac px-4 py-2 text-sm text-brand-violet">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <section aria-labelledby="portfolio-title" className="mb-20">
          <h2 id="portfolio-title" className="fade-up mb-8 font-display text-3xl text-brand-navy">
            {category.heading} we&apos;ve created
          </h2>
          {events.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((e) => (
                <EventCard key={e.slug} event={e} />
              ))}
            </div>
          ) : (
            <div className="fade-up rounded-3xl bg-brand-lavender px-8 py-12 text-center">
              <p className="mb-2 text-lg font-medium text-brand-navy">Our {category.name.toLowerCase()} portfolio is being curated.</p>
              <p className="mb-6 text-gray-500">In the meantime, browse the gallery or tell us about the event you have in mind.</p>
              <Link href="/gallery" className="inline-flex items-center gap-2 font-medium text-brand-violet hover:underline">
                Visit the gallery <Icon name="arrow-right" size={16} />
              </Link>
            </div>
          )}
        </section>

        <CtaPanel
          title={`Planning a ${category.name.toLowerCase()} event?`}
          text="Share your vision and our team will craft a plan tailored to you."
          href={`/contact?category=${category.slug}`}
          label="Book a Consultation"
        />
      </div>
    </>
  );
}
