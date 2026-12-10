import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { MediaGrid } from "@/components/media/media-grid";
import { CloudImage } from "@/components/ui/cloud-image";
import { CtaPanel } from "@/components/ui/cta";
import { Icon } from "@/components/ui/icon";
import { getEvent, getEventRedirect, getPublishedEventParams, getSeo } from "@/lib/data/public";
import { buildMetadata } from "@/lib/seo";
import { breadcrumbs, eventArticle, JsonLd } from "@/lib/structured-data";
import { Markdown } from "@/components/ui/markdown";
import { formatDate } from "@/lib/format";

/**
 * D-18: unknown slugs block on a full render so notFound() can send a real 404 status.
 * Known slugs are still prerendered via generateStaticParams; publishing revalidates their tags.
 */
export const instant = false;

// Bottom-up: returns both segments. Next 16.5 calls this once with empty params here (not per parent
// category), so filter only when a category is actually supplied.
export async function generateStaticParams({ params }: { params: { category?: string } }) {
  const all = await getPublishedEventParams();
  return params.category ? all.filter((p) => p.category === params.category) : all;
}

/** The event, or a 308 to its current address if this is an old one (F-2), or a 404. */
async function findEvent(category: string, slug: string) {
  const event = await getEvent(category, slug);
  if (event) return event;
  const moved = await getEventRedirect(category, slug);
  if (moved) permanentRedirect(moved);
  notFound();
}

export async function generateMetadata({ params }: PageProps<"/events/[category]/[slug]">): Promise<Metadata> {
  const { category, slug } = await params;
  const event = await findEvent(category, slug);
  return buildMetadata(await getSeo({ eventId: event.id }), {
    title: `${event.title} | Memorica`,
    description: event.summary,
    path: `/events/${event.categorySlug}/${event.slug}`,
    image: event.cover,
    type: "article",
  });
}

export default async function EventPage({ params }: PageProps<"/events/[category]/[slug]">) {
  const { category, slug } = await params;
  const event = await findEvent(category, slug);

  const path = `/events/${event.categorySlug}/${event.slug}`;
  return (
    <article>
      <JsonLd
        graph={[
          eventArticle(event),
          breadcrumbs([
            { name: "Home", path: "/" },
            { name: "Events", path: "/events" },
            { name: event.categoryName, path: `/events/${event.categorySlug}` },
            { name: event.title, path },
          ]),
        ]}
      />
      <header className="relative flex min-h-[420px] items-end overflow-hidden bg-brand-plum">
        {event.cover && <CloudImage source={event.cover} alt="" fill priority sizes="100vw" className="object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/10" />
        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-12 pt-32 text-white">
          <Link
            href={`/events/${event.categorySlug}`}
            className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/20 px-4 py-1.5 text-sm backdrop-blur-sm transition-colors hover:bg-white/30"
          >
            <Icon name="arrow-left" size={16} /> {event.categoryName}
          </Link>
          <h1 className="animate-fade-up mb-4 max-w-3xl font-display text-4xl leading-tight md:text-6xl">{event.title}</h1>
          {(event.eventDate || event.location) && (
            <p className="flex flex-wrap gap-x-6 gap-y-2 text-white/85">
              {event.eventDate && (
                <span className="flex items-center gap-2">
                  <Icon name="calendar" size={18} /> <time dateTime={event.eventDate}>{formatDate(event.eventDate)}</time>
                </span>
              )}
              {event.location && (
                <span className="flex items-center gap-2">
                  <Icon name="map-pin" size={18} /> {event.location}
                </span>
              )}
            </p>
          )}
        </div>
      </header>

      <div className="container mx-auto max-w-6xl px-4 py-16">
        <nav aria-label="Breadcrumb" className="mb-10 text-sm text-gray-500">
          <ol className="flex flex-wrap items-center gap-2">
            <li><Link href="/events" className="hover:text-brand-violet">Events</Link></li>
            <li aria-hidden="true">/</li>
            <li><Link href={`/events/${event.categorySlug}`} className="hover:text-brand-violet">{event.categoryName}</Link></li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="font-medium text-brand-navy">{event.title}</li>
          </ol>
        </nav>

        {(event.summary || event.content) && (
          <div className="fade-up mb-14 max-w-3xl space-y-5 text-lg leading-relaxed text-gray-600">
            {event.summary && <p className="font-display text-2xl leading-snug text-brand-navy">{event.summary}</p>}
            {event.content && <Markdown className="space-y-5">{event.content}</Markdown>}
          </div>
        )}

        {event.media.length > 0 && (
          <section aria-labelledby="media-title" className="mb-20">
            <h2 id="media-title" className="fade-up mb-6 font-display text-3xl text-brand-navy">
              Moments from the event
            </h2>
            <MediaGrid media={event.media} eventTitle={event.title} />
          </section>
        )}

        <CtaPanel
          title="Imagine your event here"
          text={`Let's create a ${event.categoryName.toLowerCase().replace(/ events$/, "")} experience as memorable as this one.`}
          href={`/contact?category=${event.categorySlug}`}
          label="Plan a Similar Event"
        />
      </div>
    </article>
  );
}
