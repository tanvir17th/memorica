/**
 * Page content: journey.html
 * Ported from legacy/journey.html by scripts/legacy-to-jsx.ts (Sprint 2). Markup must stay identical
 * to the legacy site; the parity tests in tests/e2e compare them.
 */
export default function JourneyView() {
  return (
    <>
    <main id="main">
      <section className="page-hero">
        <div className="page-hero-media" aria-hidden="true">
          <img src="assets/img/catalogue/grand-opening.webp" srcSet="assets/img/catalogue/grand-opening.webp 1600w, assets/img/xl/grand-opening.webp 2180w" sizes="100vw" alt="" fetchPriority="high" />
        </div>
        <div className="container page-hero-content">
          <p className="crumb" data-reveal=""><a href="index.html">Home</a><span>/</span>Our Journey</p>
          <p className="eyebrow" data-reveal="">The Studio · Our Journey</p>
          <div className="page-hero-row">
            <h1 className="display-xxl" data-split="">{"Every great journey "}<em>begins with a first move.</em></h1>
            <p className="lede" data-reveal="">
              It started on opening day, with a small team, a big idea and a promise: people should enjoy their special days — not spend them managing.
            </p>
          </div>
        </div>
      </section>
      {/* ============ STORY ============ */}
      <section className="section" style={{ "paddingTop": "clamp(40px,5vw,80px)" }}>
        <div className="container story">
          <aside className="story-aside">
            <figure className="media frame ratio-team" data-reveal="media">
              <img src="assets/img/catalogue/opening-team.webp" alt="The Memorica team on opening day" loading="lazy" />
            </figure>
            <p className="muted" style={{ "fontSize": "13px", "letterSpacing": ".2em", "textTransform": "uppercase" }} data-reveal="">
              Opening day · The team
            </p>
            <div className="story-author" data-reveal="">
              <span className="mono">AS</span>
              <div><b>Anindya Saha</b><span>CEO, Memorica</span></div>
            </div>
          </aside>
          <article className="story-body">
            <p className="eyebrow" data-reveal="">Written by Anindya Saha</p>
            <h2 className="display-l" data-split="" style={{ "margin": "20px 0 34px" }}>{"How "}<em>Memorica began.</em></h2>
            <p className="dropcap" data-reveal="">
              We all have a limited amount of time in this world. From the day we are born to the day we leave, every second is part of a fixed timeline. How we choose to spend that time is entirely up to us. While thinking about the value of time, we noticed a common challenge. Whenever people organize an event, they have to deal with countless responsibilities: finding vendors, coordinating services, managing schedules, solving unexpected problems, and ensuring everything is ready on time. Despite their best efforts, something often gets missed, delayed, or overlooked.
            </p>
            <p data-reveal="">
              As a result, many hosts spend their special day worrying about operations instead of enjoying the occasion. Family members and close friends are often asked to help with arrangements, even though they would rather spend that time creating memories together.
            </p>
            <p className="pull" data-reveal="">
              {"This is where the idea of Memorica began — "}
              <em>everything you need for an event, under one roof.</em>
            </p>
            <p data-reveal="">
              Instead of running from one service provider to another, clients could focus on enjoying their event while we handle the planning, coordination, and execution.
            </p>
            <p data-reveal="">
              Of course, turning this idea into reality was not simple. We asked ourselves many questions. How can we provide reliable solutions? How can we reduce our clients’ hassle? Why would people trust us with their important moments?
            </p>
            <p data-reveal="">
              To find the answers, we spent a long time researching, experimenting, building partnerships, and working closely with different vendors and professionals. Alongside our own team, we developed processes that could deliver a smoother and more organized experience for our clients.
            </p>
            <p className="pull" data-reveal=""><em>The result of that journey is Memorica.</em></p>
            <p data-reveal="">
              Behind this name is a team that has invested time, effort, and continuous learning into understanding what makes an event successful. From creativity and operations to promotion and execution, every part of our work is built around one goal: helping clients enjoy their moments without unnecessary stress.
            </p>
            <p data-reveal="">
              Our commitment is simple: to handle every event with responsibility, professionalism, and care, so that the experience becomes a memory worth remembering. That is why we founded Memorica.
            </p>
          </article>
        </div>
      </section>
      {/* ============ FIRSTS ============ */}
      <section className="section" style={{ "background": "var(--ink-2)" }}>
        <div className="container">
          <div className="section-head center">
            <p className="eyebrow center" data-reveal="">Milestones That Shaped Us</p>
            <h2 className="display-xl" data-split="">{"Our "}<em>first moves.</em></h2>
            <p className="lede center" data-reveal="">
              Five pieces on the board, each one a first. Every chapter we open teaches us how to play the next one better.
            </p>
          </div>
          <div className="firsts">
            <div className="firsts-line"><span data-scrub-y="" /></div>
            <article className="first" style={{ "--accent": "#e8939b" }}>
              <figure className="media first-media frame" data-reveal="media">
                <img src="assets/img/wedding/couple-stage.webp" alt="Imrose and Farsad on their wedding stage" loading="lazy" />
              </figure>
              <span className="first-node" aria-hidden="true">♙︎</span>
              <div>
                <p className="first-kicker" data-reveal="">First Wedding · The Opening Move</p>
                <h3 data-split="">{"Imrose & Farsad"}</h3>
                <p data-reveal="">
                  Our first wedding set the standard for everything after it. Mehendi artist, wedding hall, décor, photography and cinematography — arranged exactly as the bride imagined, and within her budget.
                </p>
                <div className="tag-row" data-reveal="">
                  <span>Mehendi</span>
                  <span>Décor</span>
                  <span>Photography</span>
                  <span>Wedding film</span>
                </div>
              </div>
            </article>
            <article className="first" style={{ "--accent": "#7fa8d9" }}>
              <figure className="media first-media frame" data-reveal="media">
                <img src="assets/img/brand/handover.webp" alt="A customer receiving a bag at the Sailor store launch" loading="lazy" />
              </figure>
              <span className="first-node" aria-hidden="true">♘︎</span>
              <div>
                <p className="first-kicker" data-reveal="">First Corporate · The Strategic Leap</p>
                <h3 data-split="">A launch for Sailor</h3>
                <p data-reveal="">
                  Our first brand event brought both of our services together: managing the launch on the floor, and creating the product shoots and customer moments that carried it across social media.
                </p>
                <div className="tag-row" data-reveal=""><span>Launch event</span><span>Product shoot</span><span>Social content</span></div>
              </div>
            </article>
            <article className="first" style={{ "--accent": "#f2a65a" }}>
              <figure className="media first-media frame" data-reveal="media">
                <img src="assets/img/catalogue/festive-kites.webp" alt="The entrance gate of Ghuri Utsob kite festival" loading="lazy" />
              </figure>
              <span className="first-node" aria-hidden="true">♗︎</span>
              <div>
                <p className="first-kicker" data-reveal="">First Festive · The Celebration of Colors</p>
                <h3 data-split="">Ghuri Utsob</h3>
                <p data-reveal="">
                  A kite festival under the open sky — our first celebration with the wider community, where the Memorica name flew alongside hundreds of kites.
                </p>
                <div className="tag-row" data-reveal="">
                  <span>Community festival</span>
                  <span>Branding</span>
                  <span>Crowd management</span>
                </div>
              </div>
            </article>
            <article className="first" style={{ "--accent": "#a99be0" }}>
              <figure className="media first-media frame" data-reveal="media">
                <img src="assets/img/academic/award.webp" alt="Award presentation at Civic Spark" loading="lazy" />
              </figure>
              <span className="first-node" aria-hidden="true">♖︎</span>
              <div>
                <p className="first-kicker" data-reveal="">First Academic · The Foundation of Growth</p>
                <h3 data-split="">Civic Spark</h3>
                <p data-reveal="">
                  With the Future Leaders Assembly, we stepped into academic events as media partner — covering the sessions, the awards and the young leaders, and producing a documentary film.
                </p>
                <div className="tag-row" data-reveal=""><span>Media partner</span><span>Award ceremony</span><span>Documentary</span></div>
              </div>
            </article>
            <article className="first" style={{ "--accent": "#ef8566" }}>
              <figure className="media first-media frame" data-reveal="media">
                <img src="assets/img/birthday/kiss.webp" alt="Parents kissing their daughter on her birthday" loading="lazy" />
              </figure>
              <span className="first-node" aria-hidden="true">♗︎</span>
              <div>
                <p className="first-kicker" data-reveal="">First Private · The Personal Masterpiece</p>
                <h3 data-split="">A first birthday</h3>
                <p data-reveal="">
                  A little princess, a balloon-framed backdrop, a themed cake and a family that got to simply enjoy the day. Our first private celebration — and a reminder of why we do this.
                </p>
                <div className="tag-row" data-reveal="">
                  <span>{"Theme & décor"}</span>
                  <span>Family portraits</span>
                  <span>Birthday reel</span>
                </div>
              </div>
            </article>
          </div>
          <div className="section-head center" style={{ "margin": "clamp(100px,12vw,180px) 0 0" }}>
            <p className="eyebrow center" data-reveal="">The Rest Is Yet to Achieve</p>
            <h2 className="display-l" data-split="">{"The "}<em>next moves</em>{" on our board."}</h2>
          </div>
          <div className="next-moves" data-stagger=".12">
            <div className="next-move" style={{ "--accent": "#e07fa6" }} data-reveal="">
              <span className="ghost" aria-hidden="true">♕︎</span>
              <small>Queen · Chapter 05</small>
              <h3>Charity</h3>
              <p>Galas, auctions and drives that turn compassion into impact.</p>
            </div>
            <div className="next-move" style={{ "--accent": "#d4ae6e" }} data-reveal="">
              <span className="ghost" aria-hidden="true">♔︎</span>
              <small>King · Chapter 06</small>
              <h3>Government</h3>
              <p>State ceremonies and public forums, run with protocol and precision.</p>
            </div>
            <div className="next-move" style={{ "--accent": "#4fc6c8" }} data-reveal="">
              <span className="ghost" aria-hidden="true">♘︎</span>
              <small>Knight · Chapter 08</small>
              <h3>Virtual</h3>
              <p>Webinars, online concerts and hybrid events beyond borders.</p>
            </div>
          </div>
        </div>
      </section>
      <section className="cta-band">
        <div className="cta-media" aria-hidden="true">
          <img src="assets/img/holud/group-hearts.webp" srcSet="assets/img/holud/group-hearts.webp 1600w, assets/img/xl/group-hearts.webp 2560w" sizes="100vw" alt="" loading="lazy" data-speed="0.15" />
        </div>
        <img className="cta-feather" src="assets/brand/feather.svg" alt="" aria-hidden="true" />
        <div className="container cta-inner">
          <p className="eyebrow center" data-reveal="">Become Part of Our Story</p>
          <h2 className="display-xl" data-split="">{"Let’s write "}<em>your chapter</em>{" together."}</h2>
          <p className="lede center" data-reveal="">Every event we create becomes a new chapter in our journey. Tell us about yours.</p>
          <div className="cta-actions" data-reveal="">
            <a href="contact.html" className="btn btn-brand" data-magnetic="">
              <span>Start Your Event Journey</span>
              <i className="btn-arrow" />
            </a>
          </div>
        </div>
      </section>
    </main>
    </>
  );
}
