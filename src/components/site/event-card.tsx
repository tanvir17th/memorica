import Link from "next/link";
import { CloudImage } from "@/components/ui/cloud-image";
import { Icon } from "@/components/ui/icon";
import type { EventSummary } from "@/lib/data/public";
import { formatDate } from "@/lib/format";

/** Portfolio card for one published event (category pages). */
export function EventCard({ event }: { event: EventSummary }) {
  return (
    <Link href={`/events/${event.categorySlug}/${event.slug}`} className="event-card card-anim group block overflow-hidden rounded-3xl bg-gray-50">
      <div className="relative h-56 overflow-hidden">
        {event.cover && (
          <CloudImage source={event.cover} fill sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
        )}
      </div>
      <div className="space-y-3 p-6">
        <h3 className="text-xl font-semibold text-brand-ink">{event.title}</h3>
        {(event.eventDate || event.location) && (
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-500">
            {event.eventDate && (
              <span className="flex items-center gap-1.5">
                <Icon name="calendar" size={14} /> {formatDate(event.eventDate)}
              </span>
            )}
            {event.location && (
              <span className="flex items-center gap-1.5">
                <Icon name="map-pin" size={14} /> {event.location}
              </span>
            )}
          </p>
        )}
        {event.summary && <p className="line-clamp-3 text-sm leading-relaxed text-gray-500">{event.summary}</p>}
        <span className="inline-flex items-center gap-1 text-sm font-medium text-brand-violet">
          View event <Icon name="arrow-right" size={16} />
        </span>
      </div>
    </Link>
  );
}
