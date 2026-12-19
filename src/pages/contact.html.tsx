import ContactView from "@/views/contact";
import { SiteLayout } from "@/components/site/SiteLayout";
import type { PageProps } from "@/data/pages";
import { staticPropsFor } from "@/data/static-props";

/**
 * No Next.js runtime on public pages: plain HTML plus the legacy scripts.
 * (`runtime` is the default; it is listed because Next 16's PageConfig type no
 * longer declares unstable_runtimeJS, which the renderer still reads.)
 */
export const config = { runtime: "nodejs", unstable_runtimeJS: false };

export const getStaticProps = staticPropsFor("contact", "page-contact");

export default function Page(props: PageProps<"contact">) {
  return (
    <SiteLayout site={props.site} active="contact">
      <ContactView {...props} />
    </SiteLayout>
  );
}
