import ServicesView from "@/views/services";
import { SiteLayout } from "@/components/site/SiteLayout";

/**
 * No Next.js runtime on public pages: plain HTML plus the legacy scripts.
 * (`runtime` is the default; it is listed because Next 16's PageConfig type no
 * longer declares unstable_runtimeJS, which the renderer still reads.)
 */
export const config = { runtime: "nodejs", unstable_runtimeJS: false };

export function getStaticProps() {
  return { props: { bodyClass: "page-services" } };
}

export default function Page() {
  return (
    <SiteLayout page="services" active="services">
      <ServicesView />
    </SiteLayout>
  );
}
