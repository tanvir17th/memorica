import Image from "next/image";
import Link from "next/link";
import { cacheLife } from "next/cache";
import { Icon, type IconName } from "@/components/ui/icon";
import { mainNav, primaryCta, siteConfig } from "@/config/site";

const socialIcon: Record<(typeof siteConfig.socials)[number]["platform"], IconName> = {
  facebook: "facebook",
  instagram: "instagram",
  linkedin: "linkedin",
  x: "twitter",
};

async function CopyrightYear() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

export function Footer() {
  const socials = siteConfig.socials.filter((s) => s.url);
  const { contact } = siteConfig;
  return (
    <footer className="relative overflow-hidden bg-brand-mist px-4 py-14">
      <div className="mx-auto max-w-6xl">
        <div className="mb-12 grid gap-10 md:grid-cols-4">
          <div>
            <Image src="/logo.svg" alt="Memorica" width={148} height={56} className="mb-4 h-10 w-auto" />
            <p className="mb-5 font-display text-xl leading-snug text-brand-navy">
              Together, let&apos;s make your next event a cherished memory.
            </p>
            <Link
              href={primaryCta.href}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-orchid px-5 py-2 text-sm text-white transition-colors hover:bg-brand-orchid-dark"
            >
              {primaryCta.label} <Icon name="arrow-up-right" size={16} />
            </Link>
          </div>
          <nav aria-label="Footer">
            <h2 className="mb-3 font-semibold text-brand-magenta">Explore</h2>
            <ul className="flex flex-col gap-2">
              {mainNav.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-sm text-gray-600 transition-colors hover:text-brand-magenta">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <h2 className="mb-3 font-semibold text-brand-magenta">Legal</h2>
            <ul className="flex flex-col gap-2">
              {siteConfig.legalLinks.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-sm text-gray-600 transition-colors hover:text-brand-magenta">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="mb-3 font-semibold text-brand-magenta">Contact</h2>
            <address className="flex flex-col gap-3 not-italic">
              <a href={`mailto:${contact.email}`} className="flex items-center gap-2 text-sm text-gray-600 transition-colors hover:text-brand-magenta">
                <Icon name="mail" size={14} /> {contact.email}
              </a>
              <a href={contact.phone.href} className="flex items-center gap-2 text-sm text-gray-600 transition-colors hover:text-brand-magenta">
                <Icon name="phone" size={14} /> {contact.phone.display}
              </a>
              {contact.address && (
                <span className="flex items-start gap-2 text-sm text-gray-600">
                  <Icon name="map-pin" size={14} className="mt-0.5 shrink-0" />
                  {[contact.address.street, contact.address.city, contact.address.country].join(", ")}
                </span>
              )}
            </address>
          </div>
        </div>
        <div className="flex flex-col-reverse items-center justify-between gap-4 border-t border-purple-200 pt-6 md:flex-row">
          <p className="text-sm text-gray-500">
            Copyright &copy; <CopyrightYear /> {siteConfig.name} &mdash; All Rights Reserved
          </p>
          {socials.length > 0 && (
            <div className="flex gap-3">
              {socials.map((s) => (
                <a
                  key={s.platform}
                  href={s.url!}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${siteConfig.name} on ${s.label}`}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-magenta text-white transition-colors hover:bg-brand-orchid-dark"
                >
                  <Icon name={socialIcon[s.platform]} size={16} />
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
      <Image
        src="/feather.svg"
        alt=""
        width={96}
        height={109}
        className="pointer-events-none absolute bottom-8 right-8 hidden w-24 opacity-20 md:block"
      />
    </footer>
  );
}
