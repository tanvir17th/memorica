/**
 * Pieces repeated across the legacy pages. Markup must stay identical to the
 * legacy site; the parity tests in tests/e2e compare them.
 */
import { Fragment, type ReactNode } from "react";
import type { Img } from "@/data/media";
import type { SiteProps } from "@/data/pages";

/**
 * Renders a list with a single space between items, as the legacy HTML has
 * between inline-block siblings (the space is visible in the layout).
 */
export function spaced<T>(list: T[], render: (item: T, i: number) => ReactNode): ReactNode[] {
  return list.map((item, i) => (
    <Fragment key={i}>
      {i ? " " : null}
      {render(item, i)}
    </Fragment>
  ));
}

/** Text with "\n" line breaks rendered as <br>. */
export function Lines({ text }: { text: string | string[] }) {
  const lines = Array.isArray(text) ? text : text.split("\n");
  return <>{lines.map((l, i) => <Fragment key={i}>{i ? <br /> : null}{l}</Fragment>)}</>;
}

/** Full-width image with its larger variants (hero and CTA backgrounds). */
export function WideImg({ img, ...rest }: { img: Img } & Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src" | "alt">) {
  return (
    <img src={img.src} srcSet={img.srcSet ?? undefined} sizes={img.srcSet ? "100vw" : undefined} alt={img.alt} {...rest} />
  );
}

export function PageHeroMedia({ img }: { img: Img }) {
  return (
    <div className="page-hero-media" aria-hidden="true">
      <WideImg img={img} fetchPriority="high" />
    </div>
  );
}

/** "Book a consultation" band at the end of most pages. */
export function CtaBand({ img, site }: { img: Img; site: SiteProps }) {
  const phone = site.contact.phones[0];
  return (
    <section className="cta-band" data-cta="">
      <div className="cta-media" aria-hidden="true">
        <WideImg img={img} loading="lazy" data-speed="0.15" />
      </div>
      <img className="cta-feather" src="assets/brand/feather.svg" alt="" aria-hidden="true" />
      <div className="container cta-inner">
        <p className="eyebrow center" data-reveal="">Book a consultation</p>
        <h2 className="display-xl" data-split="">{"Ready to create your "}<em>perfect event?</em></h2>
        <p className="lede center" data-reveal="">
          Let’s discuss your vision and turn it into an unforgettable reality. The first consultation is free.
        </p>
        <div className="cta-actions" data-reveal="">
          <a href="contact.html" className="btn btn-brand" data-magnetic=""><span>Book a Call</span><i className="btn-arrow" /></a>
          {" "}
          <a href={`tel:${phone.tel}`} className="btn btn-ghost" data-magnetic=""><span>{phone.display}</span></a>
        </div>
      </div>
    </section>
  );
}
