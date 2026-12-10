import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";
import { CloudImage } from "@/components/ui/cloud-image";
import { BookCallButton, CtaPanel } from "@/components/ui/cta";
import { Icon } from "@/components/ui/icon";
import { Marquee } from "@/components/ui/marquee";
import { PageHero, SectionHeading } from "@/components/ui/section-heading";
import { services } from "@/content/services";
import { JsonLd, serviceList } from "@/lib/structured-data";
import { getSeo } from "@/lib/data/public";
import type { ContentImage } from "@/lib/legacy-assets";
import Link from "next/link";

export async function generateMetadata(): Promise<Metadata> {
  return buildMetadata(await getSeo({ page: "services" }), { title: "Services | Memorica", path: "/services" });
}

const planningStrip: ContentImage[] = [1, 2, 3, 4, 5].map((n) => ({ src: `events-page/wedding-${n}.png` as ContentImage["src"], alt: "" }));

export default async function ServicesPage() {
  const detailed = services.filter((s) => s.layout === "detailed");
  const compact = services.filter((s) => s.layout === "compact");

  return (
    <>
      <JsonLd graph={[serviceList(services)]} />
      {/* D-14: the legacy hero wrongly read "Our Journey: A Path to…" */}
      <PageHero
        title="Services Crafted Around You"
        subtitle="Everything your event needs, under one roof"
        serifSubtitle
        background={<CloudImage source={{ src: "services/service1.png", alt: "" }} fill sizes="100vw" priority className="object-cover" />}
      />

      <div className="container mx-auto max-w-6xl px-4 py-16">
        <SectionHeading
          size="md"
          className="mb-12"
          title="All Services We Offer"
          lead="From planning to post-event support — every service you need, all in one place."
        />

        <nav aria-label="Services" className="fade-up mb-20 grid gap-3 md:grid-cols-2">
          {services.map((s, i) => (
            <a key={s.slug} href={`#${s.slug}`} className="nav-tile group flex items-center justify-between rounded-xl p-4">
              <span className="flex items-center gap-4">
                <span className="text-sm font-semibold text-brand-violet">{String(i + 1).padStart(2, "0")}</span>
                <span className="font-medium text-gray-800 group-hover:text-brand-navy">{s.title}</span>
              </span>
              <Icon name="arrow-right" size={18} className="text-brand-violet" />
            </a>
          ))}
        </nav>

        {detailed.map((s, idx) => (
          <section key={s.slug} id={s.slug} aria-labelledby={`${s.slug}-title`} className="mb-20 scroll-mt-20">
            <div className="mb-8 grid gap-12 md:grid-cols-2">
              <div className="fade-left">
                <h2 id={`${s.slug}-title`} className="mb-6 font-display text-4xl text-brand-navy">{s.title}</h2>
                <h3 className="mb-3 text-base font-semibold text-gray-700">Benefit</h3>
                <p className="mb-6 leading-relaxed text-gray-500">{s.description}</p>
                <BookCallButton />
              </div>
              <div className="fade-right">
                <h3 className="mb-3 text-base font-semibold text-gray-700">What We Offer</h3>
                <ol className="space-y-3">
                  {s.offerings.map((o, n) => (
                    <li key={o} className="flex items-center rounded-lg border p-4 transition-all hover:border-brand-violet hover:bg-brand-lavender">
                      <span className="mr-4 text-sm font-medium text-brand-violet">{String(n + 1).padStart(2, "0")}</span>
                      <span>{o}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {s.images.length === 1 ? (
              <div className="zoom-on-hover card-anim relative h-64 overflow-hidden rounded-3xl">
                <CloudImage source={s.images[0]!} fill sizes="(min-width: 1152px) 1152px, 100vw" className="object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                <div className="absolute bottom-6 left-6 font-display text-2xl text-white">{s.title}</div>
              </div>
            ) : (
              <div className="card-anim grid grid-cols-1 gap-4 md:grid-cols-3">
                {s.images.map((img) => (
                  <div key={img.src} className={`zoom-on-hover relative h-52 overflow-hidden rounded-3xl ${img.wide ? "md:col-span-2" : ""}`}>
                    <CloudImage source={img} fill sizes={img.wide ? "(min-width: 768px) 66vw, 100vw" : "(min-width: 768px) 33vw, 100vw"} className="object-cover" />
                  </div>
                ))}
              </div>
            )}

            {idx === 0 && (
              <Marquee
                className="mt-6 rounded-xl py-2"
                items={planningStrip.map((img) => (
                  <div key={img.src} className="relative h-36 w-52 flex-shrink-0 overflow-hidden rounded-xl">
                    <CloudImage source={img} alt="" fill sizes="208px" className="object-cover" />
                  </div>
                ))}
              />
            )}
          </section>
        ))}

        <div className="mb-20 grid gap-6 md:grid-cols-2">
          {compact.map((s, i) => (
            <section
              key={s.slug}
              id={s.slug}
              aria-labelledby={`${s.slug}-title`}
              className={`card-anim scroll-mt-20 rounded-2xl bg-gray-50 p-6 transition-shadow hover:shadow-lg ${i === compact.length - 1 && compact.length % 2 === 1 ? "md:col-span-2" : ""}`}
              style={{ transitionDelay: `${Math.min(i * 0.05, 0.35)}s` }}
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-lilac text-brand-violet">
                <Icon name={s.icon ?? "check"} size={22} />
              </div>
              <h2 id={`${s.slug}-title`} className="mb-2 font-display text-xl text-brand-navy">{s.title}</h2>
              <p className="mb-4 text-sm text-gray-500">{s.description}</p>
              <Link href="/contact" className="text-sm font-medium text-brand-violet hover:underline">
                Book A Consultation &rarr;
              </Link>
            </section>
          ))}
        </div>

        <CtaPanel
          title="Ready to Plan Your Perfect Event?"
          text="Get in touch today and let our experts craft an unforgettable experience tailored just for you."
          label="Get Started Today"
        />
      </div>
    </>
  );
}
