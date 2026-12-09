import Link from "next/link";
import { CloudImage } from "@/components/ui/cloud-image";
import type { Category } from "@/lib/data/public";

/** Home-page "Events We Cover" card; links to the category page. */
export function CategoryCard({ category, delay = 0, animate = true }: { category: Category; delay?: number; animate?: boolean }) {
  return (
    <Link
      href={`/events/${category.slug}`}
      className={`event-card group block overflow-hidden rounded-3xl bg-gray-50 ${animate ? "card-anim" : ""}`}
      style={delay ? { transitionDelay: `${delay}s` } : undefined}
    >
      <div className="relative h-52 overflow-hidden">
        {category.cover && (
          <CloudImage
            source={category.cover}
            fill
            sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        )}
      </div>
      <div className="p-6">
        <h3 className="mb-4 text-xl font-semibold text-brand-ink">{category.heading}</h3>
        <ul className="flex flex-wrap gap-2">
          {category.cardTags.map((tag) => (
            <li key={tag} className="rounded-full bg-brand-lilac px-3 py-1 text-sm text-brand-violet">
              {tag}
            </li>
          ))}
        </ul>
      </div>
    </Link>
  );
}
