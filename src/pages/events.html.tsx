import EventsView from "@/views/events";
import { SiteLayout } from "@/components/site/SiteLayout";
import type { PageProps } from "@/data/pages";
import { staticPropsFor } from "@/data/static-props";

/**
 * No Next.js runtime on public pages: plain HTML plus the legacy scripts.
 * (`runtime` is the default; it is listed because Next 16's PageConfig type no
 * longer declares unstable_runtimeJS, which the renderer still reads.)
 */
export const config = { runtime: "nodejs", unstable_runtimeJS: false };

export const getStaticProps = staticPropsFor("events", "page-events");

export default function Page(props: PageProps<"events">) {
  return (
    <SiteLayout site={props.site} active="events">
      <EventsView {...props} />
    </SiteLayout>
  );
}
