import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";
import Link from "next/link";
import { CloudImage } from "@/components/ui/cloud-image";
import { Icon, type IconName } from "@/components/ui/icon";
import { PageHero, SectionHeading } from "@/components/ui/section-heading";
import { siteConfig } from "@/config/site";
import { aboutStats, team, values, vision } from "@/content/company";
import { getSeo } from "@/lib/data/public";

export async function generateMetadata(): Promise<Metadata> {
  return buildMetadata(await getSeo({ page: "about" }), { title: "About Us | Memorica", path: "/about" });
}

export default async function AboutPage() {
  return (
    <>
      <PageHero
        title={siteConfig.name}
        subtitle={siteConfig.tagline}
        serifSubtitle
        backgroundOpacity={0.2}
        background={<CloudImage source={vision.image} alt="" fill sizes="100vw" priority className="object-cover" />}
      />

      <div className="container mx-auto max-w-6xl space-y-24 px-4 py-16">
        <div className="fade-up text-center">
          <div className="divider" />
          <p className="mx-auto max-w-3xl text-lg leading-relaxed text-gray-500">{vision.intro}</p>
        </div>

        <section className="mx-auto max-w-4xl" aria-labelledby="vision-title">
          <div className="fade-up mb-12 text-center">
            <div className="divider" />
            <h2 id="vision-title" className="mb-4 font-display text-4xl text-brand-navy md:text-5xl">Our Vision</h2>
            <p className="mx-auto max-w-2xl text-gray-500">{vision.statement}</p>
          </div>
          <div className="card-anim relative h-80 w-full overflow-hidden rounded-3xl md:h-[450px]">
            <CloudImage source={vision.image} fill sizes="(min-width: 896px) 896px, 100vw" className="object-cover" />
            <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/50 to-transparent p-8">
              <div>
                <h3 className="mb-2 font-display text-3xl text-white">{vision.imageTitle}</h3>
                <p className="max-w-md text-sm text-white/80">{vision.imageText}</p>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="values-title">
          <div className="fade-up mb-12 text-center">
            <div className="divider" />
            <h2 id="values-title" className="mb-4 font-display text-4xl text-brand-navy md:text-5xl">Our Values</h2>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {values.map((v, i) => (
              <div key={v.title} className="value-card card-anim" style={{ transitionDelay: `${i * 0.1}s` }}>
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-lilac text-brand-violet">
                  <Icon name={v.icon as IconName} size={22} />
                </div>
                <h3 className="mb-3 text-xl font-semibold text-brand-navy">{v.title}</h3>
                <div className="mb-4 ml-2 h-8 w-px bg-brand-violet" aria-hidden="true" />
                <p className="text-sm leading-relaxed text-gray-500">{v.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="team-title">
          <SectionHeading className="mb-12" title={<span id="team-title">Meet The Team</span>} lead="The passionate people behind every perfect event" />
          <ul className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
            {team.map((m, i) => (
              <li key={m.name} className="team-card card-anim aspect-square" style={{ transitionDelay: `${i * 0.05}s` }}>
                <CloudImage source={m.photo} fill sizes="(min-width: 1024px) 280px, (min-width: 640px) 33vw, 50vw" className="object-cover" />
                <div className="info">
                  <h3 className="text-lg font-light">{m.name}</h3>
                  <p className="text-sm opacity-80">{m.role}</p>
                  {m.bio && <p className="mt-1 text-xs opacity-80">{m.bio}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {siteConfig.clientLogos.length > 0 && (
          <section aria-label="Clients and partners" className="fade-up">
            <ul className="flex flex-wrap items-center justify-center gap-10">
              {siteConfig.clientLogos.map((l) => (
                <li key={l.name}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={l.src} alt={l.name} className="h-10 w-auto opacity-70 grayscale transition hover:opacity-100 hover:grayscale-0" />
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="fade-up rounded-3xl bg-gradient-to-r from-brand-navy via-brand-plum to-brand-violet px-8 py-12">
          <dl className="grid grid-cols-2 gap-8 text-center text-white md:grid-cols-4">
            {aboutStats.map((s) => (
              <div key={s.label} className="flex flex-col-reverse">
                <dt className="text-sm text-white/70">{s.label}</dt>
                <dd className="mb-2 font-display text-4xl font-bold">{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="fade-up text-center">
          <h2 className="mb-4 font-display text-3xl text-brand-navy md:text-4xl">Let&apos;s Create Something Beautiful Together</h2>
          <p className="mx-auto mb-8 max-w-xl text-gray-500">Ready to turn your vision into an unforgettable event? Our team is here to make it happen.</p>
          <Link href="/contact" className="inline-block rounded-xl bg-brand-orchid px-8 py-3 font-semibold text-white shadow-lg transition-all hover:scale-105 hover:bg-brand-orchid-dark">
            Start Planning Today
          </Link>
        </div>
      </div>
    </>
  );
}
