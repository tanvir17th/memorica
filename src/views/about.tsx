/**
 * Page content: about.html
 * Ported from legacy/about.html by scripts/legacy-to-jsx.ts (Sprint 2). Markup must stay identical
 * to the legacy site; the parity tests in tests/e2e compare them.
 */
export default function AboutView() {
  return (
    <>
    <main id="main">
      <section className="page-hero short">
        <div className="page-hero-media" aria-hidden="true">
          <img src="assets/img/wedding/card.webp" srcSet="assets/img/wedding/card.webp 1600w, assets/img/xl/card.webp 2560w" sizes="100vw" alt="" fetchPriority="high" />
        </div>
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
              <div><b className="gold-text" data-count="25" data-suffix="+">25+</b><span>Happy clients</span></div>
              <div><b className="gold-text" data-count="8">8</b><span>Event types</span></div>
              <div><b className="gold-text" data-count="11">11</b><span>Team members</span></div>
            </div>
          </div>
          <div className="about-collage">
            <figure className="media c1 frame" data-reveal="media">
              <img src="assets/img/wedding/field.webp" alt="A bride and groom in a green field" loading="lazy" />
            </figure>
            <figure className="media c2" data-reveal="scale" style={{ "--d": ".2s" }}>
              <img src="assets/img/holud/mehendi.webp" alt="Mehendi on the bride’s hands" loading="lazy" />
            </figure>
            <figure className="media c3" data-reveal="scale" style={{ "--d": ".35s" }}>
              <img src="assets/img/academic/medal.webp" alt="A Civic Spark medal" loading="lazy" />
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
            <article className="value" data-reveal="">
              <span className="num">01</span>
              {" "}
              <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
                <path d="M24 4l3.5 13.5L41 21l-13.5 3.5L24 38l-3.5-13.5L7 21l13.5-3.5z" />
                <path d="M38 34l1.4 4.6L44 40l-4.6 1.4L38 46l-1.4-4.6L32 40l4.6-1.4z" />
              </svg>
              <h3>Innovation</h3>
              <p>Embracing new technologies and creative solutions to craft unique and precious experiences.</p>
            </article>
            <article className="value" data-reveal="">
              <span className="num">02</span>
              {" "}
              <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
                <path d="M8 18l8-10h16l8 10-16 22z" />
                <path d="M8 18h32M20 8l-4 10 8 22 8-22-4-10" />
              </svg>
              <h3>Perfection</h3>
              <p>Every detail matters. We deliver the highest quality in every aspect of our work.</p>
            </article>
            <article className="value" data-reveal="">
              <span className="num">03</span>
              {" "}
              <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
                <path d="M24 41S7 31 7 18.5A8.5 8.5 0 0124 13a8.5 8.5 0 0117 5.5C41 31 24 41 24 41z" />
              </svg>
              <h3>Passion</h3>
              <p>We pour our hearts into every project, treating each memory as if it were our own.</p>
            </article>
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
            <article className="member member--lead" data-reveal="">
              <span className="badge">Founder</span>
              <span className="mono">AS</span>
              <div><h3>Anindya Saha</h3><p>Chief Executive Officer</p></div>
            </article>
            <article className="member member--lead" data-reveal="">
              <span className="badge">Founder</span>
              <span className="mono">SH</span>
              <div><h3>Samir Hasan</h3><p>{"Co-Founder & CTO"}</p></div>
            </article>
            <article className="member member--lead" data-reveal="">
              <span className="badge">Founder</span>
              <span className="mono">CK</span>
              <div><h3>Chayon Karmakar</h3><p>Co-Founder</p></div>
            </article>
          </div>
          <div className="team-grid" data-stagger=".06">
            <article className="member" data-reveal="">
              <span className="mono">TM</span>
              <div><h3>Toufiq Imroj Mahdi</h3><p>{"Social Media & Content Manager"}</p></div>
            </article>
            <article className="member" data-reveal="">
              <span className="mono">DR</span>
              <div><h3>Debjani Roy</h3><p>{"Manager — Operations & Business Development"}</p></div>
            </article>
            <article className="member" data-reveal="">
              <span className="mono">UF</span>
              <div><h3>Md Umor Faruq</h3><p>{"Manager — Finance & Accounts"}</p></div>
            </article>
            <article className="member" data-reveal="">
              <span className="mono">SS</span>
              <div><h3>Swakkhor Saha</h3><p>{"Executive — Events & Operations"}</p></div>
            </article>
            <article className="member" data-reveal="">
              <span className="mono">JT</span>
              <div><h3>Jabin Tasmin</h3><p>{"Client Relations & Creative Event Executive"}</p></div>
            </article>
            <article className="member" data-reveal="">
              <span className="mono">OH</span>
              <div><h3>Orrifa Hossan</h3><p>Social Media Marketing Intern</p></div>
            </article>
            <article className="member" data-reveal="">
              <span className="mono">SR</span>
              <div><h3>Sadia Yasmin Ripa</h3><p>{"Marketing & Content Intern"}</p></div>
            </article>
            <article className="member" data-reveal="">
              <span className="mono">PB</span>
              <div><h3>Partho Kumar Biswas</h3><p>Social Media Marketing Intern</p></div>
            </article>
          </div>
        </div>
      </section>
      <section className="cta-band" data-cta="">
        <div className="cta-media" aria-hidden="true">
          <img src="assets/img/wedding/couple-stage-wide.webp" srcSet="assets/img/wedding/couple-stage-wide.webp 1600w, assets/img/xl/couple-stage-wide.webp 2560w" sizes="100vw" alt="" loading="lazy" data-speed="0.15" />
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
            <a href="tel:+8801761684968" className="btn btn-ghost" data-magnetic=""><span>+880 1761-684968</span></a>
          </div>
        </div>
      </section>
    </main>
    </>
  );
}
