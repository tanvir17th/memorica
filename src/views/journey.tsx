/**
 * Page content: journey.html
 * Ported from legacy/journey.html by scripts/legacy-to-jsx.ts (Sprint 2); milestones come from the
 * database since Sprint 3. Markup must stay identical to the legacy site; the parity tests in
 * tests/e2e compare them.
 */
import type { PageProps } from "@/data/pages";
import { PageHeroMedia, WideImg } from "@/components/site/blocks";

export default function JourneyView(p: PageProps<"journey">) {
  return (
    <>
    <main id="main">
      <section className="page-hero">
        <PageHeroMedia img={p.slots.hero} />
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
              <img src={p.slots.story.src} alt={p.slots.story.alt} loading="lazy" />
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
            {p.firsts.map((f, i) => (
              <article className="first" style={{ "--accent": f.chapter.accent }} key={i}>
                {f.img ? (
                  <figure className="media first-media frame" data-reveal="media">
                    <img src={f.img.src} alt={f.img.alt} loading="lazy" />
                  </figure>
                ) : null}
                <span className="first-node" aria-hidden="true">{f.chapter.pieceGlyph}</span>
                <div>
                  <p className="first-kicker" data-reveal="">{f.kicker}</p>
                  <h3 data-split="">{f.title}</h3>
                  <p data-reveal="">{f.body}</p>
                  <div className="tag-row" data-reveal="">
                    {f.tags.map((t, j) => <span key={j}>{t}</span>)}
                  </div>
                </div>
              </article>
            ))}
          </div>
          <div className="section-head center" style={{ "margin": "clamp(100px,12vw,180px) 0 0" }}>
            <p className="eyebrow center" data-reveal="">The Rest Is Yet to Achieve</p>
            <h2 className="display-l" data-split="">{"The "}<em>next moves</em>{" on our board."}</h2>
          </div>
          <div className="next-moves" data-stagger=".12">
            {p.nexts.map((n, i) => (
              <div className="next-move" style={{ "--accent": n.chapter.accent }} data-reveal="" key={i}>
                <span className="ghost" aria-hidden="true">{n.chapter.pieceGlyph}</span>
                <small>{`${n.chapter.pieceName} · Chapter ${n.chapter.no}`}</small>
                <h3>{n.title}</h3>
                <p>{n.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="cta-band">
        <div className="cta-media" aria-hidden="true">
          <WideImg img={p.slots.cta} loading="lazy" data-speed="0.15" />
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
