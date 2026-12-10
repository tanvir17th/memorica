import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";
import Link from "next/link";
import { Expandable } from "@/components/home/expandable";
import { Faq } from "@/components/home/faq";
import { HeroSlideshow } from "@/components/home/hero-slideshow";
import { Testimonials } from "@/components/home/testimonials";
import { CategoryCard } from "@/components/site/category-card";
import { CloudImage } from "@/components/ui/cloud-image";
import { PillLink } from "@/components/ui/cta";
import { Icon, type IconName } from "@/components/ui/icon";
import { Marquee } from "@/components/ui/marquee";
import { SectionHeading } from "@/components/ui/section-heading";
import { faqPage, JsonLd, organization, website } from "@/lib/structured-data";
import { faqs, heroAvatars, heroSlides, homeStats, journeyPhotos, milestones, testimonials, whyMemorica } from "@/content/company";
import { homeServiceTiles } from "@/content/services";
import { getCategories, getSeo } from "@/lib/data/public";
import type { ContentImage } from "@/lib/legacy-assets";

export async function generateMetadata(): Promise<Metadata> {
  return buildMetadata(await getSeo({ page: "home" }), { title: "Memorica | Event Management", path: "/" });
}

const highlightImages: ContentImage[] = [
  { src: "events-page/wedding-1.png", alt: "" },
  { src: "events-page/wedding-2.png", alt: "" },
  { src: "events-page/wedding-3.png", alt: "" },
  { src: "events-page/wedding-4.png", alt: "" },
  { src: "events-page/wedding-5.png", alt: "" },
  { src: "hero/hero1.png", alt: "" },
  { src: "hero/hero2.png", alt: "" },
  { src: "hero/hero3.png", alt: "" },
];

/** First, middle and latest milestone years for the timeline teaser (D-14). */
const teaserYears = [milestones[0], milestones[Math.floor(milestones.length / 2)], milestones.at(-1)].map((m) => m!.year);

export default async function HomePage() {
  const categories = await getCategories();
  const [featured, more] = [categories.slice(0, 3), categories.slice(3)];
  const [first, second, third, fourth] = journeyPhotos;

  return (
    <>
      <JsonLd graph={[organization(), website(), faqPage(faqs)]} />
      {/* HERO */}
      <section className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden">
        <HeroSlideshow slides={heroSlides} />
        <div className="absolute inset-0 z-[1] bg-black/55 backdrop-blur-[3px]" />
        <div className="animate-fade-up relative z-10 px-4 pb-60 pt-10 text-center text-white">
          <h1 className="mb-6 font-display text-5xl leading-tight md:text-7xl">
            Crafting Moments <br />
            Creating Memories
          </h1>
          <p className="animate-fade-up mx-auto mb-8 max-w-2xl text-xl text-white/85 [animation-delay:.2s] md:text-2xl">
            We design extraordinary events that transform your special occasions into lifelong memories.
          </p>
          <div className="animate-fade-up mb-8 flex items-center justify-center gap-4 [animation-delay:.35s]">
            <div className="flex">
              {heroAvatars.map((a, i) => (
                <div key={a.src} className={`relative h-10 w-10 overflow-hidden rounded-full border-2 border-white ${i < heroAvatars.length - 1 ? "-mr-2" : ""}`}>
                  <CloudImage source={a} fill sizes="40px" className="object-cover" />
                </div>
              ))}
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-orchid-dark text-xs font-bold">100+</span>
            <span className="text-sm font-medium">Satisfied Clients</span>
          </div>
          <Link
            href="/contact"
            className="animate-fade-up inline-block rounded-xl bg-white px-6 py-2.5 font-semibold text-brand-orchid-dark shadow-lg transition-all [animation-delay:.5s] hover:scale-105 hover:bg-purple-50"
          >
            Book A Call
          </Link>
        </div>
        <div className="absolute bottom-0 left-0 right-0 z-10 h-56 pb-4" aria-hidden="true">
          <Marquee
            duration={22}
            items={heroSlides.concat(heroSlides.slice(0, 1)).map((s, i) => (
              <div
                key={`${s.src}-${i}`}
                className={`relative h-48 w-32 flex-shrink-0 overflow-hidden rounded-2xl shadow-xl md:h-52 md:w-36 ${i % 2 ? "mt-4" : ""} ${i === 0 ? "border-4 border-white" : ""}`}
              >
                <CloudImage source={s} alt="" fill sizes="144px" className="object-cover" />
              </div>
            ))}
          />
        </div>
      </section>

      {/* STATS */}
      <div className="bg-brand-grad py-10">
        <dl className="mx-auto grid max-w-5xl grid-cols-2 gap-8 px-6 text-center text-white md:grid-cols-4">
          {homeStats.map((s) => (
            <div key={s.label} className="fade-up flex flex-col-reverse">
              <dt className="mt-1 text-sm text-white/70">{s.label}</dt>
              <dd className="font-display text-4xl font-bold">{s.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* EVENTS WE COVER */}
      <section className="mx-auto max-w-7xl px-4 py-20 md:px-6">
        <SectionHeading
          title="Events We Cover for You"
          lead="From intimate gatherings to grand celebrations, we bring your vision to life with flawless precision."
        />
        <div className="mb-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((c, i) => (
            <CategoryCard key={c.slug} category={c} delay={i * 0.1} />
          ))}
        </div>
        {more.length > 0 && (
          <Expandable moreLabel="See More Events" lessLabel="Show Less">
            <div className="mb-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {more.map((c) => (
                <CategoryCard key={c.slug} category={c} animate={false} />
              ))}
            </div>
          </Expandable>
        )}
      </section>

      {/* SERVICES */}
      <section className="mx-auto max-w-7xl px-4 py-20 md:px-6">
        <SectionHeading
          title="Services, Made for You"
          lead="Full-suite event services handled by experts — so you can simply enjoy the moment."
        />
        <div className="fade-up mb-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {homeServiceTiles.map((tile) => (
            <Link
              key={tile.label}
              href={tile.href}
              className={`zoom-on-hover group relative h-52 overflow-hidden rounded-3xl ${tile.wide ? "md:col-span-2" : ""}`}
            >
              <CloudImage source={tile} fill sizes={tile.wide ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, (min-width: 768px) 50vw, 100vw"} className="object-cover" />
              <span className="absolute inset-0 flex items-end bg-black/40 p-4 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                <span className={`font-semibold text-white ${tile.wide ? "text-lg" : ""}`}>{tile.label}</span>
              </span>
            </Link>
          ))}
        </div>
        <div className="flex justify-center">
          <PillLink href="/services">Explore All Services</PillLink>
        </div>
      </section>

      {/* HIGHLIGHTS BAND */}
      <section className="relative flex h-[480px] items-center justify-center overflow-hidden bg-brand-plum">
        <div className="absolute inset-0 z-0 flex items-center opacity-35" aria-hidden="true">
          <Marquee
            duration={28}
            items={highlightImages.map((img, i) => (
              <div key={img.src} className={`relative h-72 w-48 flex-shrink-0 overflow-hidden rounded-xl ${i % 2 ? "mt-8" : ""}`}>
                <CloudImage source={img} alt="" fill sizes="192px" className="object-cover" />
              </div>
            ))}
          />
        </div>
        <div className="relative z-10 mx-4 max-w-lg rounded-2xl border-2 border-[#B338C5] bg-white/10 px-10 py-12 text-center backdrop-blur-lg md:px-16">
          <h2 className="mb-4 font-display text-3xl tracking-wide text-white">Explore Event Highlights</h2>
          <p className="mb-8 text-sm leading-relaxed text-white/80">
            Discover how we transform ordinary moments into extraordinary memories — crafted with passion, precision, and creativity.
          </p>
          <PillLink href="/gallery" variant="white">View Gallery</PillLink>
        </div>
      </section>

      {/* WHY MEMORICA */}
      <section className="mx-auto max-w-7xl px-4 py-20 md:px-6">
        <SectionHeading title="Why Work With Memorica?" lead="Passion, expertise, and dedication — here is what sets us apart from the rest." />
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div className="fade-left relative aspect-[4/3] overflow-hidden rounded-3xl">
            <CloudImage source={{ src: "whywork.png", alt: "Guests gathered at a Memorica celebration" }} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
            <div className="absolute bottom-6 left-6 flex items-center gap-3 rounded-2xl bg-white px-5 py-3 shadow-xl">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-lilac text-brand-violet">
                <Icon name="check" />
              </div>
              <div>
                <div className="text-xs text-gray-500">Trusted by</div>
                <div className="font-bold text-brand-navy">100+ Clients</div>
              </div>
            </div>
          </div>
          <div className="fade-right grid gap-6 sm:grid-cols-2">
            {whyMemorica.map((item) => (
              <div key={item.title} className="group rounded-2xl p-5 transition-colors hover:bg-brand-lavender">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-lavender text-brand-violet transition-colors group-hover:bg-brand-violet group-hover:text-white">
                  <Icon name={item.icon as IconName} size={22} />
                </div>
                <h3 className="mb-2 text-lg font-semibold text-brand-ink">{item.title}</h3>
                <p className="text-sm text-gray-500">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="mx-auto max-w-7xl px-4 py-20 md:px-6">
        <SectionHeading title={<span className="mx-auto block max-w-3xl">Client Experiences that Inspire Us to Keep Creating Excellence</span>} />
        <Testimonials items={testimonials} />
      </section>

      {/* JOURNEY TEASER */}
      <section className="mx-auto max-w-7xl px-4 py-20 md:px-6">
        <div className="fade-up mb-14 text-center">
          <div className="divider" />
          <h2 className="mb-4 font-display text-3xl leading-tight text-brand-navy md:text-5xl">
            Explore Memorica Journey of
            <br />
            Creating Unforgettable Moments
          </h2>
          <div className="mt-6 flex items-center justify-center gap-2" aria-label={`Milestones from ${teaserYears[0]} to ${teaserYears[2]}`}>
            <div className="h-2 w-2 rounded-full bg-brand-violet" />
            {teaserYears.map((year, i) => (
              <div key={year} className="flex items-center gap-2">
                <div className="h-px w-10 bg-brand-violet" />
                <div className="flex flex-col items-center">
                  <div className={`rounded-full bg-brand-violet ${i === 1 ? "h-4 w-4" : "h-3 w-3"}`} />
                  <span className="mt-1 text-xs font-medium">{year}</span>
                </div>
              </div>
            ))}
            <div className="h-px w-10 bg-brand-violet" />
            <div className="h-2 w-2 rounded-full bg-brand-violet" />
          </div>
        </div>
        <div className="fade-up mb-10 grid gap-4 md:grid-cols-2">
          <div className="relative min-h-[300px] overflow-hidden rounded-3xl md:row-span-2">
            <CloudImage source={first!} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
          </div>
          <div className="relative h-64 overflow-hidden rounded-3xl">
            <CloudImage source={second!} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[third!, fourth!].map((p) => (
              <div key={p.src} className="relative h-40 overflow-hidden rounded-3xl">
                <CloudImage source={p} fill sizes="(min-width: 768px) 25vw, 50vw" className="object-cover" />
              </div>
            ))}
          </div>
        </div>
        <div className="flex justify-center">
          <PillLink href="/journey">Explore Our Journey</PillLink>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-5xl px-4 py-20 md:px-6">
        <SectionHeading
          title={
            <>
              Everything You Need to Know
              <br />
              About Memorica
            </>
          }
        />
        <Faq items={faqs} />
      </section>

      {/* CTA BAND */}
      <section className="bg-brand-grad px-4 py-16 text-center">
        <h2 className="fade-up mb-4 font-display text-3xl text-white md:text-5xl">Ready to Create Your Perfect Event?</h2>
        <p className="fade-up mx-auto mb-8 max-w-xl text-white/80">Let&apos;s discuss your vision and turn it into an unforgettable reality.</p>
        <Link href="/contact" className="fade-up inline-block rounded-xl bg-white px-8 py-3 font-semibold text-brand-violet shadow-lg transition-all hover:scale-105 hover:bg-purple-50">
          Get Started Today
        </Link>
      </section>
    </>
  );
}
