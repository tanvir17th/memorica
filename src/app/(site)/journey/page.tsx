import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";
import { CloudImage } from "@/components/ui/cloud-image";
import { CtaPanel } from "@/components/ui/cta";
import { Marquee } from "@/components/ui/marquee";
import { PageHero, SectionHeading } from "@/components/ui/section-heading";
import { journeyPhotos, milestones } from "@/content/company";
import { siteConfig } from "@/config/site";
import { getSeo } from "@/lib/data/public";
import type { ContentImage } from "@/lib/legacy-assets";

export async function generateMetadata(): Promise<Metadata> {
  return buildMetadata(await getSeo({ page: "journey" }), { title: "Our Journey | Memorica", path: "/journey" });
}

const strip: ContentImage[] = [
  ...[1, 2, 3, 4, 5].map((n) => ({ src: `events-page/wedding-${n}.png` as ContentImage["src"], alt: "" })),
  { src: "events/wedding.png", alt: "" },
  { src: "services/service1.png", alt: "" },
];

export default async function JourneyPage() {
  const [first, second, third, fourth] = journeyPhotos;
  return (
    <>
      <PageHero
        title="Explore Memorica Journey"
        subtitle={`Creating Unforgettable Moments Since ${siteConfig.foundedYear}`}
        serifSubtitle
        backgroundOpacity={0.2}
        background={<CloudImage source={first!} alt="" fill sizes="100vw" priority className="object-cover" />}
      />

      <div className="container mx-auto max-w-6xl px-4 py-16">
        <SectionHeading
          size="md"
          className="mb-16"
          title="Our Story"
          lead="From a small passionate team to a full-service event management company — here's how Memorica grew into the brand it is today."
        />

        <div className="card-anim mb-16 grid gap-4 md:grid-cols-2">
          <div className="zoom-on-hover relative min-h-[320px] overflow-hidden rounded-3xl md:row-span-2">
            <CloudImage source={first!} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
          </div>
          <div className="zoom-on-hover relative h-64 overflow-hidden rounded-3xl">
            <CloudImage source={second!} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[third!, fourth!].map((p) => (
              <div key={p.src} className="zoom-on-hover relative h-40 overflow-hidden rounded-3xl">
                <CloudImage source={p} fill sizes="(min-width: 768px) 25vw, 50vw" className="object-cover" />
              </div>
            ))}
          </div>
        </div>

        <Marquee
          className="mb-20 rounded-2xl py-2"
          items={strip.map((img) => (
            <div key={img.src} className="relative h-44 w-64 flex-shrink-0 overflow-hidden rounded-xl">
              <CloudImage source={img} alt="" fill sizes="256px" className="object-cover" />
            </div>
          ))}
        />

        <SectionHeading size="md" className="mb-16" title="Milestones That Shaped Us" lead="Every great journey has defining moments — here are ours." />

        <ol className="relative min-h-[600px] pb-12">
          <div className="timeline-line" aria-hidden="true" />
          {milestones.map((m, i) => (
            <li key={m.year} className="fade-up relative mb-16">
              <div className="timeline-dot" aria-hidden="true" />
              {/* Alternates right/left starting on the right, as on the legacy page. */}
              <div className={i % 2 === 0 ? "timeline-right" : "timeline-left"}>
                <div className="milestone-card" style={m.current ? { borderColor: "#6D28D9" } : undefined}>
                  <div className="mb-2 text-xs font-semibold tracking-wider text-brand-violet">
                    {m.year}
                    {m.current && " — Today"}
                  </div>
                  <h3 className="mb-2 text-xl font-semibold text-brand-navy">{m.title}</h3>
                  <p className="text-sm leading-relaxed text-gray-500">{m.text}</p>
                </div>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-8">
          <CtaPanel
            title="Become Part of Our Story"
            text="Every event we create becomes a new chapter in our journey. Let's write yours together."
            label="Start Your Event Journey"
          />
        </div>
      </div>
    </>
  );
}
