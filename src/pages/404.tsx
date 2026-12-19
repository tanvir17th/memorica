import NotFoundView from "@/views/not-found";
import { SiteLayout } from "@/components/site/SiteLayout";
import type { PageProps } from "@/data/pages";
import { staticPropsFor } from "@/data/static-props";

/**
 * No Next.js runtime on public pages: plain HTML plus the legacy scripts.
 * (`runtime` is the default; it is listed because Next 16's PageConfig type no
 * longer declares unstable_runtimeJS, which the renderer still reads.)
 */
export const config = { runtime: "nodejs", unstable_runtimeJS: false };

export const getStaticProps = staticPropsFor("404", "page-404");

export default function Page(props: PageProps<"404">) {
  return (
    <SiteLayout site={props.site} baseHref="/">
      <NotFoundView />
    </SiteLayout>
  );
}
