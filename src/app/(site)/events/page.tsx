import type { Metadata } from "next";
import { breadcrumbs, JsonLd } from "@/lib/structured-data";
import { buildMetadata } from "@/lib/seo";
import Link from "next/link";
import { CloudImage } from "@/components/ui/cloud-image";
import { BookCallButton } from "@/components/ui/cta";
import { Icon } from "@/components/ui/icon";
import { Marquee } from "@/components/ui/marquee";
import { PageHero, SectionHeading } from "@/components/ui/section-heading";
import { getCategories, getSeo, getWeddingSpotlight } from "@/lib/data/public";

export async function generateMetadata(): Promise<Metadata> {
  return buildMetadata(await getSeo({ page: "events" }), { title: "Events | Memorica", path: "/events" });
}

export default async function EventsPage() {
  const [categories, spotlight] = await Promise.all([getCategories(), getWeddingSpotlight()]);

  return (
    <>
      <JsonLd graph={[breadcrumbs([{ name: "Home", path: "/" }, { name: "Events", path: "/events" }])]} />
      <PageHero
        title="From Dreams to Reality"
        subtitle="Events We Craft Just for You"
        backgroundOpacity={0.15}
        background={<CloudImage source={{ src: "hero/hero2.png", alt: "" }} fill sizes="100vw" priority className="object-cover" />}
      />

      <div className="container mx-auto max-w-6xl px-4 py-16">
        <SectionHeading size="md" className="mb-12" title="Browse Our Events" lead="Choose a category below to explore it in detail" />
        <nav aria-label="Event categories" className="fade-up mb-20 grid gap-3 md:grid-cols-2">
          {categories.map((c, i) => (
            <a key={c.slug} href={`#${c.slug}`} className="nav-tile group flex items-center justify-between rounded-xl p-4">
              <span className="flex items-center gap-4">
                <span className="text-sm font-semibold text-brand-violet">{String(i + 1).padStart(2, "0")}</span>
                <span className="font-medium text-gray-800 group-hover:text-brand-navy">{c.heading}</span>
              </span>
              <Icon name="arrow-right" size={18} className="text-brand-violet transition-transform group-hover:translate-x-1" />
            </a>
          ))}
        </nav>

        {categories.map((c, i) => {
          const showSpotlight = spotlight && spotlight.categorySlug === c.slug && spotlight.media.length > 0;
          return (
            <section key={c.slug} id={c.slug} aria-labelledby={`${c.slug}-title`} className="mb-20 scroll-mt-20">
              <div className="mb-8 grid gap-12 md:grid-cols-2">
                <div className="fade-left">
                  <h2 id={`${c.slug}-title`} className="mb-6 font-display text-4xl text-brand-navy">
                    {c.heading}
                  </h2>
                  <h3 className="mb-3 text-base font-semibold text-gray-700">Benefit</h3>
                  {c.description && <p className="mb-6 leading-relaxed text-gray-500">{c.description}</p>}
                  <BookCallButton category={c.slug} />
                </div>
                <div className="fade-right">
                  <h3 className="mb-3 text-base font-semibold text-gray-700">Events We Cover</h3>
                  <ol className="space-y-3">
                    {c.coveredItems.map((item, n) => (
                      <li key={item} className="flex items-center gap-4 rounded-lg border p-4 transition-all hover:border-brand-violet hover:bg-brand-lavender">
                        <span className="text-sm font-medium text-brand-violet">{String(n + 1).padStart(2, "0")}</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              <Link href={`/events/${c.slug}`} className={`card-anim group relative block overflow-hidden rounded-3xl ${i === 0 ? "h-72 md:h-96" : "h-72 md:h-80"}`}>
                {c.cover && <CloudImage source={c.cover} fill sizes="(min-width: 1152px) 1152px, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />}
                <span className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <span className="absolute bottom-6 left-6 right-6 flex flex-wrap items-end justify-between gap-4">
                  <span className="font-display text-2xl text-white">{c.heading}</span>
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/20 px-4 py-2 text-sm font-medium text-white backdrop-blur-sm transition-colors group-hover:bg-white/30">
                    View {c.name.toLowerCase()} portfolio <Icon name="arrow-right" size={16} />
                  </span>
                </span>
              </Link>

              {showSpotlight && (
                <div className="mt-6">
                  <Marquee
                    className="rounded-2xl py-2"
                    items={spotlight.media.map((m, n) => (
                      <Link
                        key={`${m.publicId}-${n}`}
                        href={`/events/${spotlight.categorySlug}/${spotlight.slug}`}
                        className="relative h-40 w-60 flex-shrink-0 overflow-hidden rounded-xl"
                        tabIndex={-1}
                      >
                        <CloudImage source={m} alt={m.caption ?? m.alt} fill sizes="240px" className="object-cover" />
                      </Link>
                    ))}
                  />
                  <p className="mt-3 text-right">
                    <Link href={`/events/${spotlight.categorySlug}/${spotlight.slug}`} className="inline-flex items-center gap-1 text-sm font-medium text-brand-violet hover:underline">
                      Spotlight: {spotlight.title} <Icon name="arrow-right" size={16} />
                    </Link>
                  </p>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
