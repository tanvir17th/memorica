import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";
import { Suspense } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { SectionHeading } from "@/components/ui/section-heading";
import { siteConfig } from "@/config/site";
import { stats } from "@/content/company";
import { getCategories, getSeo } from "@/lib/data/public";
import { ContactForm, PrefilledContactForm } from "./contact-form";

export async function generateMetadata(): Promise<Metadata> {
  return buildMetadata(await getSeo({ page: "contact" }), { title: "Contact | Memorica", path: "/contact" });
}

const promises = [
  "Response within 24 hours",
  "Personalized solutions for your unique event",
  "A dedicated expert assigned to your event",
  "Free initial consultation — no strings attached",
];

const socialIcon: Record<string, IconName> = { facebook: "facebook", instagram: "instagram", linkedin: "linkedin", x: "twitter" };

export default async function ContactPage() {
  const categories = (await getCategories()).map((c) => ({ slug: c.slug, name: c.name }));
  const { contact } = siteConfig;
  const socials = siteConfig.socials.filter((s) => s.url);

  return (
    <div className="min-h-screen bg-white px-4 py-16 md:py-20">
      <div className="mx-auto max-w-6xl">
        <SectionHeading
          as="h1"
          size="md"
          title={<span className="md:text-5xl">Start Your Journey With Us</span>}
          lead="Let's discuss your vision, goals, and how our expertise can help you create something extraordinary."
        />

        <div className="grid items-start gap-12 md:grid-cols-2">
          <div className="fade-left space-y-8">
            <ul className="space-y-4">
              {promises.map((p) => (
                <li key={p} className="flex items-center gap-3">
                  <span className="check-circle text-white"><Icon name="check" size={14} strokeWidth={2.5} /></span>
                  <span className="text-gray-600">{p}</span>
                </li>
              ))}
            </ul>

            <div className="inline-block rounded-xl bg-purple-100 px-5 py-4">
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#8159C9]">Direct Contact</h2>
              <address className="space-y-2 not-italic text-[#64399A]">
                <a href={`mailto:${contact.email}`} className="flex items-center gap-2 text-sm hover:underline">
                  <Icon name="mail" size={16} /> {contact.email}
                </a>
                <a href={contact.phone.href} className="flex items-center gap-2 text-sm hover:underline">
                  <Icon name="phone" size={16} /> {contact.phone.display}
                </a>
                {contact.address && (
                  <p className="flex items-start gap-2 text-sm">
                    <Icon name="map-pin" size={16} className="mt-0.5 shrink-0" />
                    {[contact.address.street, contact.address.city, contact.address.region, contact.address.postalCode, contact.address.country].filter(Boolean).join(", ")}
                  </p>
                )}
                {contact.officeHours && (
                  <p className="flex items-start gap-2 text-sm">
                    <Icon name="clock" size={16} className="mt-0.5 shrink-0" />
                    <span>{contact.officeHours.map((h) => `${h.days}: ${h.hours}`).join(" · ")}</span>
                  </p>
                )}
              </address>
            </div>

            {contact.mapEmbedUrl && (
              <iframe
                src={contact.mapEmbedUrl}
                title={`${siteConfig.name} office location`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-64 w-full rounded-2xl border-0"
              />
            )}

            {socials.length > 0 && (
              <div>
                <h2 className="mb-3 text-sm font-medium text-gray-700">Follow Us</h2>
                <div className="flex gap-3">
                  {socials.map((s) => (
                    <a key={s.platform} href={s.url!} target="_blank" rel="noopener noreferrer" aria-label={`${siteConfig.name} on ${s.label}`} className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-magenta text-white transition-colors hover:bg-brand-orchid-dark">
                      <Icon name={socialIcon[s.platform]!} size={18} />
                    </a>
                  ))}
                </div>
              </div>
            )}

            <dl className="grid grid-cols-2 gap-4 pt-2">
              {[stats.events, stats.satisfaction].map((s) => (
                <div key={s.label} className="flex flex-col-reverse rounded-xl bg-brand-lavender p-4 text-center">
                  <dt className="mt-1 text-xs text-gray-500">{s.label}</dt>
                  <dd className="font-display text-3xl font-bold text-brand-violet">{s.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="fade-right">
            <div className="rounded-2xl bg-brand-mist p-7 shadow-lg">
              <h2 className="mb-6 text-xl font-semibold text-brand-navy">Book a Consultation</h2>
              {/* The static HTML carries the plain form; the URL-aware version (category pre-selection) swaps in on load. */}
              <Suspense fallback={<ContactForm categories={categories} />}>
                <PrefilledContactForm categories={categories} />
              </Suspense>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
