import type { Metadata } from "next";
import { PageHero } from "@/components/ui/section-heading";
import { siteConfig } from "@/config/site";

// Placeholder until the owner supplies the final text; kept out of search results until then.
export const metadata: Metadata = { title: "Terms of Service", robots: { index: false, follow: true } };

export default function Page() {
  return (
    <>
      <PageHero title="Terms of Service" />
      <section className="mx-auto max-w-2xl px-4 py-16 text-center text-gray-600">
        <p className="mb-4">Our Terms of Service is being prepared and will be published here shortly.</p>
        <p>
          Questions in the meantime? Email us at{" "}
          <a href={`mailto:${siteConfig.contact.email}`} className="text-brand-violet hover:underline">{siteConfig.contact.email}</a>.
        </p>
      </section>
    </>
  );
}
