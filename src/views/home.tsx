/**
 * Page content: index.html
 * Ported from legacy/index.html by scripts/legacy-to-jsx.ts (Sprint 2); lists come from the
 * database since Sprint 3. Markup must stay identical to the legacy site; the parity tests in
 * tests/e2e compare them.
 */
import type { PageProps } from "@/data/pages";
import { pad2 } from "@/data/load";
import { CtaBand, Lines, spaced, WideImg } from "@/components/site/blocks";

/** .9s, 1s, 1.1s … (the stats reveal one after another). */
const statDelay = (i: number) => `${(0.9 + 0.1 * i).toFixed(1).replace(/^0/, "").replace(/\.0$/, "")}s`;

export default function HomeView(p: PageProps<"index">) {
  const phone = p.site.contact.phones[0];
  return (
    <>
    <main id="main">
      {/* ============ HERO ============ */}
      <section className="hero" data-hero="">
        <div className="hero-slides" aria-hidden="true">
          {p.slides.map((s, i) => (
            <div className="hero-slide" data-caption={s.caption} key={i}>
              <WideImg img={s.img} fetchPriority={i === 0 ? "high" : undefined} />
            </div>
          ))}
        </div>
        <div className="container hero-content">
          <p className="eyebrow" data-reveal="">{"Event Management & Social Media Marketing"}</p>
          <h1 className="display-xxl hero-title" data-split="">
            <span className="line">We don’t just</span>
            {" "}
            <span className="line">plan events.</span>
            {" "}
            <span className="line"><em>We craft memories.</em></span>
          </h1>
          <div className="hero-copy">
            <div>
              <p className="lede" data-reveal="" style={{ "--d": ".5s" }}>
                Memorica is your one-stop solution for building stronger brands and creating memorable events. From social media marketing to end-to-end event planning and management, we turn ideas into experiences.
              </p>
              <div className="hero-actions" data-reveal="" style={{ "--d": ".65s" }}>
                <a href="contact.html" className="btn btn-brand" data-magnetic=""><span>Book a Call</span><i className="btn-arrow" /></a>
                {" "}
                <a href="gallery.html" className="btn btn-ghost" data-magnetic=""><span>See Our Work</span></a>
              </div>
            </div>
            <div className="hero-meta" data-reveal="" style={{ "--d": ".8s" }}>
              <p className="hero-count"><b data-hero-num="">01</b>{` / ${pad2(p.slides.length)}`}</p>
              <div className="hero-progress">
                {spaced(p.slides, (_, i) => <button type="button" aria-label={`Slide ${i + 1}`}><span /></button>)}
              </div>
              <p className="hero-caption" data-hero-caption="">{p.slides[0]?.caption}</p>
            </div>
          </div>
        </div>
        <div className="stats-bar">
          <div className="container stats">
            {spaced(p.stats, (st, i) => (
              <a className="stat" href={st.href} data-reveal="" style={{ "--d": statDelay(i) }}>
                <span className="stat-num" data-count={st.value} data-suffix={st.suffix || undefined}>{`${st.value}${st.suffix}`}</span>
                {" "}
                <span className="stat-label"><Lines text={st.label} /><small>{st.cta}</small></span>
              </a>
            ))}
            <div className="scroll-cue" aria-hidden="true"><i />Scroll</div>
          </div>
        </div>
      </section>
      {/* ============ MARQUEE ============ */}
      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          <span className="marquee-item">Weddings<i className="star" /></span>
          <span className="marquee-item">Corporate<i className="star" /></span>
          {" "}
          <span className="marquee-item">Festive<i className="star" /></span>
          <span className="marquee-item">Academic<i className="star" /></span>
          {" "}
          <span className="marquee-item">Charity<i className="star" /></span>
          <span className="marquee-item">Government<i className="star" /></span>
          {" "}
          <span className="marquee-item">Private<i className="star" /></span>
          <span className="marquee-item">Virtual<i className="star" /></span>
          {" "}
          <span className="marquee-item">Weddings<i className="star" /></span>
          <span className="marquee-item">Corporate<i className="star" /></span>
          {" "}
          <span className="marquee-item">Festive<i className="star" /></span>
          <span className="marquee-item">Academic<i className="star" /></span>
          {" "}
          <span className="marquee-item">Charity<i className="star" /></span>
          <span className="marquee-item">Government<i className="star" /></span>
          {" "}
          <span className="marquee-item">Private<i className="star" /></span>
          <span className="marquee-item">Virtual<i className="star" /></span>
        </div>
      </div>
      {/* ============ MANIFESTO ============ */}
      <section className="section manifesto">
        <div className="container manifesto-grid">
          <aside className="manifesto-aside">
            <p className="eyebrow" data-reveal="">The House</p>
            <figure className="media frame" data-reveal="media">
              <img src={p.slots.manifesto.src} alt={p.slots.manifesto.alt} loading="lazy" />
            </figure>
          </aside>
          <div>
            <p className="manifesto-text" data-highlight="">
              {"At Memorica, we provide end-to-end event planning, management & promotional solutions for individuals, organizations & businesses. We don’t want you running around arranging food, fixing decorations or worrying about small details. We want you to dress up, show up, take photos — "}
              <em>and actually live the moment.</em>
            </p>
            <div className="manifesto-sign" data-reveal="">
              {p.signs.map((x, i) => <p key={i}><b>{x.title}</b>{x.text}</p>)}
            </div>
          </div>
        </div>
      </section>
      {/* ============ EVENTS WE COVER ============ */}
      <section className="section" style={{ "paddingTop": "0" }}>
        <div className="container">
          <div className="section-head split">
            <div>
              <p className="eyebrow" data-reveal="">Events We Cover</p>
              <h2 className="display-xl" data-split="" style={{ "marginTop": "22px" }}>
                {"Eight chapters. "}
                <em>Every move intentional.</em>
              </h2>
            </div>
            <p className="lede" data-reveal="">
              Like the eight troops on a chessboard, each kind of event has its own role and its own strategy. Here are three we’re best known for — the rest are waiting on the next page.
            </p>
          </div>
          <div className="chapters-full" data-stagger=".12">
            {spaced(p.chapterCards, ({ chapter: c, img, labels }) => (
              <a href={`events.html#${c.key}`} className="chapter-card" data-reveal="" data-cursor="Explore">
                <img src={img.src} alt={img.alt} loading="lazy" />
                {" "}
                <span className="piece" aria-hidden="true">{c.pieceGlyph}</span>
                <div className="chapter-card-body">
                  <p className="no">{`No. ${c.no} · ${c.pieceName}${c.pieceTitle ? ` — ${c.pieceTitle}` : ""}`}</p>
                  <h3>{c.name}</h3>
                  <p className="tag">{c.tagline}</p>
                  <div className="subs">
                    {labels.map((l, i) => <span key={i}>{l}</span>)}
                  </div>
                </div>
              </a>
            ))}
          </div>
          <div className="chapters-half-wrap">
            <div className="chapters-half">
              {spaced(p.miniCards, ({ chapter: c, img }) => (
                <a href={`events.html#${c.key}`} className="chapter-card" tabIndex={-1}>
                  <img src={img.src} alt={img.alt} loading="lazy" />
                  <div className="chapter-card-body"><p className="no">{`No. ${c.no} · ${c.pieceName}`}</p><h3>{c.name}</h3></div>
                </a>
              ))}
            </div>
            <div className="see-more-shadow">
              <a href="events.html" className="btn btn-ghost" data-magnetic=""><span>{`See all ${p.chapterCount} events`}</span><i className="btn-arrow" /></a>
            </div>
          </div>
        </div>
      </section>
      {/* ============ TWO KEY SERVICES ============ */}
      <section className="section" style={{ "paddingTop": "clamp(40px,5vw,80px)" }}>
        <div className="container">
          <div className="section-head split">
            <div>
              <p className="eyebrow" data-reveal="">Services We Provide</p>
              <h2 className="display-xl" data-split="" style={{ "marginTop": "22px" }}>
                {"Two key services. "}
                <em>One creative studio.</em>
              </h2>
            </div>
            <p className="lede" data-reveal="">
              We grow the brand and we stage the moment. Choose one, or let both work together for an event people will see, share and remember.
            </p>
          </div>
          <div className="duo" data-reveal="">
            {spaced(p.duo, (d, i) => (
              <a href={d.href} className="duo-panel" data-cursor="Discover">
                {d.img ? <img src={d.img.src} alt={d.img.alt} loading="lazy" /> : null}
                {" "}
                <span className="duo-index"><b>{pad2(i + 1)}</b>{d.label}</span>
                <h3>{d.title}</h3>
                <p>{d.text}</p>
                <ul className="duo-list">
                  {d.points.map((x, j) => <li key={j}>{x}</li>)}
                </ul>
                <span className="link-line">{d.linkLabel}</span>
              </a>
            ))}
          </div>
        </div>
      </section>
      {/* ============ HIGHLIGHTS (horizontal) ============ */}
      <section className="hscroll section-tight" data-hscroll="">
        <div className="container hscroll-head">
          <div>
            <p className="eyebrow" data-reveal="">Explore Event Highlights</p>
            <h2 className="display-l" data-split="" style={{ "marginTop": "20px" }}>{"That’s how we "}<em>create memories.</em></h2>
          </div>
          <a href="gallery.html" className="btn btn-ghost" data-magnetic="" data-reveal="">
            <span>View Gallery</span>
            <i className="btn-arrow" />
          </a>
        </div>
        <div className="hscroll-viewport">
          <div className="hscroll-track">
            {p.highlights.map((h, i) => (
              <figure className={h.landscape ? "hs-item land" : "hs-item"} key={i}>
                <div className="media" data-lightbox="highlights" data-caption={h.caption} data-cursor="View">
                  <img src={h.img.src} alt={h.img.alt} loading="lazy" />
                </div>
                <figcaption><b>{h.title}</b><span>{h.subtitle}</span></figcaption>
              </figure>
            ))}
          </div>
        </div>
        <div className="hs-progress"><span /></div>
      </section>
      {/* ============ WHY CHOOSE US ============ */}
      <section className="section">
        <div className="container why-grid">
          <div className="why-sticky">
            <p className="eyebrow" data-reveal="">Why Memorica</p>
            <h2 className="display-l" data-split="">{"Five reasons clients "}<em>trust Memorica.</em></h2>
            <div className="why-figures" data-reveal="">
              {p.whyFigures.map((f, i) => (
                <div key={i}><b className="gold-text" data-count={f.value} data-suffix={f.suffix || undefined}>{`${f.value}${f.suffix}`}</b><span>{f.label}</span></div>
              ))}
            </div>
            <figure className="media why-media frame" data-reveal="media">
              <img src={p.slots.why.src} alt={p.slots.why.alt} loading="lazy" />
            </figure>
          </div>
          <ol className="reasons">
            {p.reasons.map((r, i) => (
              <li className="reason" data-reveal="" key={i}>
                <span className="num">{pad2(i + 1)}</span>
                <div>
                  <h3>{r.title}</h3>
                  <p>{r.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="container" style={{ "marginTop": "clamp(90px,11vw,160px)" }} data-scrub-wrap="">
          <div className="section-head split" style={{ "marginBottom": "0" }}>
            <div>
              <p className="eyebrow" data-reveal="">Our Process</p>
              <h2 className="display-l" data-split="" style={{ "marginTop": "20px" }}>{"How we "}<em>work.</em></h2>
            </div>
            <p className="lede" data-reveal="">
              “We bring your ideas to life through beautifully crafted celebrations that reflect your unique style and story.”
            </p>
          </div>
          <div className="process" data-stagger=".1">
            <div className="process-line"><span data-scrub-x="" /></div>
            {p.process.map((st, i) => (
              <div className="step" data-reveal="" key={i}>
                <div className="step-dot">{pad2(i + 1)}</div>
                <h3>{st.title}</h3>
                <p>{st.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      {/* ============ CLIENT EXPERIENCES ============ */}
      <section className="section" id="reviews" style={{ "background": "var(--ink-2)" }}>
        <div className="container">
          <div className="section-head center">
            <p className="eyebrow center" data-reveal="">Client Stories</p>
            <h2 className="display-xl" data-split="">{"“The memories they created "}<em>live with us every day.”</em></h2>
          </div>
          <div className="reviews" data-reviews="">
            <div className="reviews-media" data-reveal="">
              <div className="media frame">
                {spaced(p.testimonials, (t) => <img src={t.img.src} alt={t.img.alt} loading="lazy" />)}
              </div>
            </div>
            <div>
              <div className="review-stack">
                {p.testimonials.map((t, i) => (
                  <article className={i === 0 ? "review is-active" : "review"} key={i}>
                    <div className="review-mark" aria-hidden="true">“</div>
                    <blockquote className={t.lang === "en" ? undefined : t.lang} lang={t.lang === "en" ? undefined : t.lang}>
                      {t.poem ? <span className="poem"><Lines text={t.poem} /></span> : null}
                      {t.quote}
                    </blockquote>
                    <cite><b>{t.authorName}</b><span>{t.authorLabel}</span></cite>
                  </article>
                ))}
              </div>
              <div className="review-controls">
                <button className="arrow" type="button" data-review-prev="" aria-label="Previous review">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.3">
                    <path d="M15 5l-7 7 7 7" />
                  </svg>
                </button>
                {" "}
                <button className="arrow" type="button" data-review-next="" aria-label="Next review">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.3">
                    <path d="M9 5l7 7-7 7" />
                  </svg>
                </button>
                <p className="review-count"><b data-review-num="">01</b>{` / ${pad2(p.testimonials.length)}`}</p>
              </div>
            </div>
          </div>
        </div>
      </section>
      {/* ============ JOURNEY TEASER ============ */}
      <section className="section">
        <div className="container story-teaser">
          <figure className="media frame ratio-team" data-reveal="media">
            <img src={p.slots.story.src} alt={p.slots.story.alt} loading="lazy" />
          </figure>
          <div>
            <p className="eyebrow" data-reveal="">Explore the Memorica Journey</p>
            <p className="story-quote" data-reveal="">
              {"“We all have a limited amount of time in this world. Whenever people organize an event, something often gets missed, delayed or overlooked. "}
              <span className="grad">The result of that journey is Memorica.</span>
              ”
            </p>
            <p className="story-sign" data-reveal="">{"Written by "}<b>Anindya Saha</b></p>
            <a href="journey.html" className="btn btn-ghost" data-magnetic="" data-reveal="">
              <span>Explore Our Journey</span>
              <i className="btn-arrow" />
            </a>
          </div>
        </div>
      </section>
      {/* ============ FAQ ============ */}
      <section className="section" style={{ "paddingTop": "0" }}>
        <div className="container faq-grid">
          <div>
            <p className="eyebrow" data-reveal="">FAQ</p>
            <h2 className="display-l" data-split="" style={{ "margin": "22px 0 26px" }}>
              {"Everything you need to know "}
              <em>about us.</em>
            </h2>
            <p className="lede" data-reveal="">
              {"Still curious? Call us on "}
              <a href={`tel:${phone.tel}`} className="gold-text">{phone.display}</a>
              {" — the first consultation is free."}
            </p>
          </div>
          <div className="faq" data-accordion="" data-single="">
            {p.faqs.map((f, i) => (
              <div className={i === 0 ? "faq-item is-open" : "faq-item"} data-acc-item="" data-reveal="" key={i}>
                <button className="faq-q" type="button" data-acc-head="" aria-expanded={i === 0 ? "true" : "false"}>
                  <span className="num">{pad2(i + 1)}</span>
                  <span>{f.question}</span>
                  <i className="faq-icon" />
                </button>
                <div className="faq-a">
                  <div>
                    <p>{f.answer}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <CtaBand img={p.slots.cta} site={p.site} />
    </main>
    </>
  );
}
