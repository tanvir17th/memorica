/**
 * Page content: events.html
 * Ported from legacy/events.html by scripts/legacy-to-jsx.ts (Sprint 2); chapters come from the
 * database since Sprint 3. Markup must stay identical to the legacy site; the parity tests in
 * tests/e2e compare them.
 */
import type { Chapter } from "@/data/load";
import { numberWord } from "@/data/load";
import type { PageProps } from "@/data/pages";
import { CtaBand, PageHeroMedia, spaced } from "@/components/site/blocks";

/**
 * JSON with ", " and ": " separators, the formatting of the legacy inline
 * data (site.js only parses it, but keeping the bytes equal keeps the parity
 * test exact). "</" is escaped so the text can never close the <script>.
 */
export function legacyJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(legacyJson).join(", ")}]`;
  if (v && typeof v === "object") {
    return `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${legacyJson(x)}`).join(", ")}}`;
  }
  return JSON.stringify(v).replace(/<\//g, "<\\/");
}

/** The data site.js reads to fill the sub-event drawer. */
export function subEventsJson(chapters: Chapter[]): string {
  return legacyJson(Object.fromEntries(chapters.map((c) => [c.key, {
    accent: c.accent,
    type: c.type,
    img: c.drawerImg.src,
    label: `Chapter ${c.no} · ${c.name}`,
    subs: Object.fromEntries(c.subs.map((x) => [x.name, {
      ...(x.img ? { img: x.img.src } : {}),
      desc: x.description,
      points: x.points,
    }])),
  }])));
}

export default function EventsView(p: PageProps<"events">) {
  const total = numberWord(p.chapters.length);
  return (
    <>
    <main id="main">
      <section className="page-hero">
        <PageHeroMedia img={p.slots.hero} />
        <div className="container page-hero-content">
          <p className="crumb" data-reveal=""><a href="index.html">Home</a><span>/</span>Events</p>
          <p className="eyebrow" data-reveal="">Events We Cover · Our Events</p>
          <div className="page-hero-row">
            <h1 className="display-xxl" data-split="">{"Eight troops. "}<em>One winning strategy.</em></h1>
            <p className="lede" data-reveal="">
              On a chessboard every piece has its own power. So does every event. We treat each of our eight event types as a chapter with its own colour, its own moves — and the same obsession with detail.
            </p>
          </div>
        </div>
      </section>
      <section className="section-tight" style={{ "paddingTop": "0" }}>
        <div className="container">
          <nav className="troops" aria-label="Event chapters" data-stagger=".06">
            {spaced(p.chapters, (c) => (
              <a className="troop" href={`#${c.key}`} style={{ "--accent": c.accent }} data-reveal="">
                <span className="t-no">{c.no}</span>
                {" "}
                <span className="t-piece" aria-hidden="true">{c.pieceGlyph}</span>
                {" "}
                <span className="t-name">{c.name}<span className="t-role">{c.pieceName}</span></span>
              </a>
            ))}
          </nav>
        </div>
      </section>
      <nav className="chapter-rail" aria-label="Jump to chapter">
        {spaced(p.chapters, (c) => <a href={`#${c.key}`} style={{ "--accent": c.accent }}><i />{c.name}</a>)}
      </nav>
      {p.chapters.map((c, i) => (
        <section className={i % 2 ? "chapter flip" : "chapter"} id={c.key} style={{ "--accent": c.accent }} key={c.key}>
          <div className="container chapter-grid">
            <div className="chapter-media-col">
              <figure className="media chapter-media frame" data-reveal="media">
                <img src={c.media.src} alt={c.media.alt} loading="lazy" />
              </figure>
              {c.subMedia ? (
                <figure className="media chapter-media-sub" data-reveal="scale" style={{ "--d": ".3s" }}>
                  <img src={c.subMedia.src} alt={c.subMedia.alt} loading="lazy" />
                </figure>
              ) : null}
            </div>
            <div className="chapter-body">
              <div className="chapter-piece-row" data-reveal="">
                <span className="chapter-piece" aria-hidden="true">{c.pieceGlyph}</span>
                <p className="chapter-kicker">
                  {`No. ${c.no} · Chapter ${c.no} of ${total}`}
                  <b>{c.pieceTitle ? `${c.pieceName} — ${c.pieceTitle}` : c.pieceName}</b>
                </p>
              </div>
              <h2 data-split="">{c.name}</h2>
              <p className="tagline" data-reveal="">{c.tagline}</p>
              <p className="desc" data-reveal="">{c.description}</p>
              <p className="chapter-label" data-reveal="">Sub-events · tap to explore</p>
              <div className="chips" data-reveal="">
                {spaced(c.subs, (x) => (
                  <button type="button" className="chip" data-sub={`${c.key}|${x.name}`}>
                    {x.name}
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </button>
                ))}
              </div>
              <p className="chapter-label" data-reveal="">{`${c.name} services`}</p>
              <ol className="svc-cols" data-reveal="">
                {c.services.map((name, j) => <li key={j}><span>{String(j + 1).padStart(2, "0")}</span>{name}</li>)}
              </ol>
              <div className="chapter-actions" data-reveal="">
                <a href={`contact.html?event=${encodeURIComponent(c.type)}`} className="btn btn-brand" data-magnetic="">
                  <span>Book a Call</span>
                  <i className="btn-arrow" />
                </a>
                {" "}
                <a href="gallery.html" className="btn btn-ghost" data-magnetic=""><span>See the Gallery</span></a>
              </div>
            </div>
          </div>
        </section>
      ))}
      <CtaBand img={p.slots.cta} site={p.site} />
    </main>
    <div className="drawer" data-drawer="" aria-hidden="true">
      <div className="drawer-backdrop" data-drawer-close="" />
      <aside className="drawer-panel" role="dialog" aria-modal="true" aria-label="Sub-event details">
        <button className="drawer-close" type="button" data-drawer-close="" aria-label="Close">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.4">
            <path d="M5 5l14 14M19 5L5 19" />
          </svg>
        </button>
        <figure className="media drawer-media"><img data-d-img="" src={p.slots.drawer.src} alt={p.slots.drawer.alt} /></figure>
        <div className="drawer-body">
          <p className="chapter-kicker" data-d-kicker="" />
          <h3 data-d-title="" />
          <p data-d-desc="" />
          <p className="chapter-label" style={{ "margin": "16px 0 4px" }}>What we take care of</p>
          <ul data-d-points="" />
          <div style={{ "marginTop": "22px" }}>
            <a href="contact.html" className="btn btn-brand" data-d-cta=""><span>Plan this with us</span><i className="btn-arrow" /></a>
          </div>
        </div>
      </aside>
    </div>
    <script type="application/json" id="sub-events" dangerouslySetInnerHTML={{ __html: subEventsJson(p.chapters) }} />
    </>
  );
}
