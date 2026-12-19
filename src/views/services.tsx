/**
 * Page content: services.html
 * Ported from legacy/services.html by scripts/legacy-to-jsx.ts (Sprint 2); services come from the
 * database since Sprint 3. Markup must stay identical to the legacy site; the parity tests in
 * tests/e2e compare them.
 */
import { pad2 } from "@/data/load";
import type { PageProps } from "@/data/pages";
import { CtaBand, PageHeroMedia, spaced } from "@/components/site/blocks";

type Service = PageProps<"services">["social"][number];

function ServiceRows({ rows }: { rows: Service[] }) {
  return (
    <div className="svc-rows" data-accordion="" data-preview-group="">
      {rows.map((x, i) => (
        <div className="svc-row" data-acc-item="" data-reveal="" key={i}>
          <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview={x.preview}>
            <span className="num">{pad2(i + 1)}</span>
            <span className="svc-title">{x.title}</span>
            <i className="faq-icon" />
          </button>
          <div className="svc-row-body">
            <div>
              <div className="svc-row-inner">
                <span />
                <p>{x.description}</p>
                <ul>
                  {x.points.map((pt, j) => <li key={j}>{pt}</li>)}
                </ul>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function ServicesView(p: PageProps<"services">) {
  return (
    <>
    <main id="main">
      <section className="page-hero short">
        <PageHeroMedia img={p.slots.hero} />
        <div className="container page-hero-content">
          <p className="crumb" data-reveal=""><a href="index.html">Home</a><span>/</span>Services</p>
          <p className="eyebrow" data-reveal="">Our Services · Services We Provide</p>
          <div className="page-hero-row">
            <h1 className="display-xxl" data-split="">{"Two disciplines. "}<em>One creative studio.</em></h1>
            <p className="lede" data-reveal="">
              Twenty-two services across two key areas. Pick the one you need — or combine both, so your event is planned beautifully and seen by everyone who should see it.
            </p>
          </div>
        </div>
      </section>
      <section className="section-tight" style={{ "paddingTop": "0" }}>
        <div className="container switch" data-stagger=".12">
          {spaced(p.switches, (sw, i) => (
            <a href={sw.href} className="switch-btn" data-reveal="" data-cursor="Open">
              {sw.img ? <img src={sw.img.src} alt={sw.img.alt} loading="lazy" /> : null}
              <div className="switch-top">
                <span>{`Option ${pad2(i + 1)}`}</span>
                <i>
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.4">
                    <path d="M7 7h10v10M7 17L17 7" />
                  </svg>
                </i>
              </div>
              <div>
                <h2>{sw.title}</h2>
                <p>
                  {`${sw.text} `}
                  <span className="switch-count">{`${sw.count} services`}</span>
                </p>
              </div>
            </a>
          ))}
        </div>
      </section>
      <section className="svc-section" id="social">
        <div className="container">
          <div className="svc-intro">
            <div>
              <p className="eyebrow" data-reveal="">Option 01 · Social Media Marketing</p>
              <h2 className="display-xl" data-split="" style={{ "margin": "22px 0 24px" }}>{"Build a "}<em>stronger brand.</em></h2>
              <p className="lede" data-reveal="">
                A dedicated creative and growth team for your brand’s digital presence — strategy, content, design, video, community and paid growth, measured every month.
              </p>
              <div className="chapter-actions" data-reveal="">
                <a href="contact.html?event=Social%20Media%20Marketing" className="btn btn-brand" data-magnetic="">
                  <span>Book a Call</span>
                  <i className="btn-arrow" />
                </a>
              </div>
            </div>
            <figure className="media frame" data-reveal="media">
              <img src={p.slots.introSocial.src} alt={p.slots.introSocial.alt} loading="lazy" />
            </figure>
          </div>
          <ServiceRows rows={p.social} />
        </div>
      </section>
      <section className="svc-section" id="events" style={{ "background": "var(--ink-2)" }}>
        <div className="container">
          <div className="svc-intro">
            <div>
              <p className="eyebrow" data-reveal="">{"Option 02 · Event Planning & Management"}</p>
              <h2 className="display-xl" data-split="" style={{ "margin": "22px 0 24px" }}>{"Create a "}<em>memorable event.</em></h2>
              <p className="lede" data-reveal="">
                Twelve services that cover every stage of an event, from strategy and décor to safety and the post-event report. Use one, or hand us the whole thing.
              </p>
              <div className="chapter-actions" data-reveal="">
                <a href="contact.html" className="btn btn-brand" data-magnetic=""><span>Book a Call</span><i className="btn-arrow" /></a>
                {" "}
                <a href="events.html" className="btn btn-ghost" data-magnetic=""><span>Events we cover</span></a>
              </div>
            </div>
            <figure className="media frame" data-reveal="media">
              <img src={p.slots.introEvents.src} alt={p.slots.introEvents.alt} loading="lazy" />
            </figure>
          </div>
          <ServiceRows rows={p.events} />
        </div>
      </section>
      <CtaBand img={p.slots.cta} site={p.site} />
    </main>
    </>
  );
}
