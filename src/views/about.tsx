/**
 * Page content: about.html
 * Ported from legacy/about.html by scripts/legacy-to-jsx.ts (Sprint 2); figures, values and the
 * team come from the database since Sprint 3. Markup must stay identical to the legacy site; the
 * parity tests in tests/e2e compare them.
 */
import type { ReactNode } from "react";
import { pad2 } from "@/data/load";
import type { PageProps } from "@/data/pages";
import { CtaBand, PageHeroMedia } from "@/components/site/blocks";

type Member = PageProps<"about">["leads"][number];

/** The line icons of the three values (chosen per value in the admin). */
const VALUE_ICONS: Record<PageProps<"about">["values"][number]["icon"], ReactNode> = {
  spark: (
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
      <path d="M24 4l3.5 13.5L41 21l-13.5 3.5L24 38l-3.5-13.5L7 21l13.5-3.5z" />
      <path d="M38 34l1.4 4.6L44 40l-4.6 1.4L38 46l-1.4-4.6L32 40l4.6-1.4z" />
    </svg>
  ),
  diamond: (
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
      <path d="M8 18l8-10h16l8 10-16 22z" />
      <path d="M8 18h32M20 8l-4 10 8 22 8-22-4-10" />
    </svg>
  ),
  heart: (
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
      <path d="M24 41S7 31 7 18.5A8.5 8.5 0 0124 13a8.5 8.5 0 0117 5.5C41 31 24 41 24 41z" />
    </svg>
  ),
};

function MemberCard({ m }: { m: Member }) {
  return (
    <article className={m.isLead ? "member member--lead" : "member"} data-reveal="">
      {m.badge ? <span className="badge">{m.badge}</span> : null}
      <span className="mono">{m.initials}</span>
      <div><h3>{m.name}</h3><p>{m.role}</p></div>
    </article>
  );
}

export default function AboutView(p: PageProps<"about">) {
  return (
    <>
    <main id="main">
      <section className="page-hero short">
        <PageHeroMedia img={p.slots.hero} />
        <div className="container page-hero-content">
          <p className="crumb" data-reveal=""><a href="index.html">Home</a><span>/</span>About Us</p>
          <p className="eyebrow" data-reveal="">The House · About Memorica</p>
          <div className="page-hero-row">
            <h1 className="display-xxl" data-split="">{"Crafting moments. "}<em>Creating memories.</em></h1>
            <p className="lede" data-reveal="">
              An event management and social media marketing studio from Kushtia, built for people who want to live their moments, not manage them.
            </p>
          </div>
        </div>
      </section>
      {/* ============ ABOUT ============ */}
      <section className="section" style={{ "paddingTop": "clamp(40px,5vw,80px)" }}>
        <div className="container about-intro">
          <div>
            <p className="eyebrow" data-reveal="">About Memorica</p>
            <p className="manifesto-text" data-highlight="" style={{ "margin": "26px 0 30px" }}>
              {"At Memorica, we provide end-to-end event planning, management & promotional solutions for "}
              <em>{"individuals, organizations & businesses."}</em>
            </p>
            <p className="lede" data-reveal="">
              Two key services, eight event chapters and one team that handles it all — from the first conversation to the final photograph.
            </p>
            <div className="why-figures" data-reveal="" style={{ "marginTop": "40px" }}>
              {p.figures.map((f, i) => (
                <div key={i}><b className="gold-text" data-count={f.value} data-suffix={f.suffix || undefined}>{`${f.value}${f.suffix}`}</b><span>{f.label}</span></div>
              ))}
            </div>
          </div>
          <div className="about-collage">
            <figure className="media c1 frame" data-reveal="media">
              <img src={p.slots.c1.src} alt={p.slots.c1.alt} loading="lazy" />
            </figure>
            <figure className="media c2" data-reveal="scale" style={{ "--d": ".2s" }}>
              <img src={p.slots.c2.src} alt={p.slots.c2.alt} loading="lazy" />
            </figure>
            <figure className="media c3" data-reveal="scale" style={{ "--d": ".35s" }}>
              <img src={p.slots.c3.src} alt={p.slots.c3.alt} loading="lazy" />
            </figure>
          </div>
        </div>
      </section>
      {/* ============ VISION ============ */}
      <section className="section" style={{ "background": "var(--ink-2)" }}>
        <div className="container vision-wrap">
          <div>
            <p className="eyebrow" data-reveal="">Our Vision</p>
            <h2 className="display-l" data-split="" style={{ "marginTop": "22px" }}>
              {"People should "}
              <em>enjoy their special days.</em>
            </h2>
          </div>
          <div className="vision-text">
            <p className="dropcap" data-reveal="">
              We started Memorica with a simple idea: people should enjoy their special days, not get stressed about managing them.
            </p>
            <p data-reveal="">
              We don’t want guests running around arranging food, fixing decorations, or worrying about small details. We want them to dress up, show up, take photos, and actually live the moment.
            </p>
            <p data-reveal="">
              In today’s busy life, time is everything. So our vision is to take full responsibility for events — from planning, finding the right vendors, negotiating, and managing everything in between — so clients don’t have to go from place to place or deal with unnecessary hassle. We aim to make events smooth, well-organized, and worth every effort and money spent, as a complete one-stop solution from start to finish.
            </p>
          </div>
        </div>
      </section>
      {/* ============ VALUES ============ */}
      <section className="section">
        <div className="container">
          <div className="section-head split">
            <div>
              <p className="eyebrow" data-reveal="">What Guides Us</p>
              <h2 className="display-xl" data-split="" style={{ "marginTop": "22px" }}>{"Our "}<em>values.</em></h2>
            </div>
            <p className="lede" data-reveal="">Three principles behind every plan, every vendor call and every frame we capture.</p>
          </div>
          <div className="values" data-stagger=".12">
            {p.values.map((v, i) => (
              <article className="value" data-reveal="" key={i}>
                <span className="num">{pad2(i + 1)}</span>
                {" "}
                {VALUE_ICONS[v.icon]}
                <h3>{v.title}</h3>
                <p>{v.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      {/* ============ TEAM ============ */}
      <section className="section" style={{ "paddingTop": "0" }}>
        <div className="container">
          <div className="section-head split">
            <div>
              <p className="eyebrow" data-reveal="">Meet the Team</p>
              <h2 className="display-xl" data-split="" style={{ "marginTop": "22px" }}>
                {"The people behind "}
                <em>every perfect event.</em>
              </h2>
            </div>
            <p className="lede" data-reveal="">
              Planners, creators, marketers and operators — one team that treats your moment as its own.
            </p>
          </div>
          <div className="team-leads" data-stagger=".1">
            {p.leads.map((m, i) => <MemberCard m={m} key={i} />)}
          </div>
          <div className="team-grid" data-stagger=".06">
            {p.members.map((m, i) => <MemberCard m={m} key={i} />)}
          </div>
        </div>
      </section>
      <CtaBand img={p.slots.cta} site={p.site} />
    </main>
    </>
  );
}
