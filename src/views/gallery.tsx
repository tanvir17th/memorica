/**
 * Page content: gallery.html
 * Ported from legacy/gallery.html by scripts/legacy-to-jsx.ts (Sprint 2); photos and videos come
 * from the database since Sprint 3. Markup must stay identical to the legacy site; the parity
 * tests in tests/e2e compare them.
 */
import type { PageProps } from "@/data/pages";
import { CtaBand, PageHeroMedia, spaced } from "@/components/site/blocks";

type Clip = PageProps<"gallery">["reels"][number];

/** A reel or a film: poster image that opens the video in the lightbox. */
function ClipButton({ clip, className, group }: { clip: Clip; className: string; group: "reels" | "videos" }) {
  return (
    <button type="button" className={className} data-lightbox={group} data-video={clip.video.src} data-vertical={clip.video.vertical ? "" : undefined} data-caption={clip.caption} data-cursor="Play" data-reveal="">
      <img src={clip.poster.src} alt={clip.poster.alt} loading="lazy" />
      <span className="play" aria-hidden="true" />
      <span className="media-info"><span>{clip.kicker}</span><b>{clip.title}</b></span>
    </button>
  );
}

export default function GalleryView(p: PageProps<"gallery">) {
  return (
    <>
    <main id="main">
      <section className="page-hero short">
        <PageHeroMedia img={p.slots.hero} />
        <div className="container page-hero-content">
          <p className="crumb" data-reveal=""><a href="index.html">Home</a><span>/</span>Gallery</p>
          <p className="eyebrow" data-reveal="">Explore Event Highlights</p>
          <div className="page-hero-row">
            <h1 className="display-xxl" data-split="">{"Every frame, "}<em>a cherished highlight.</em></h1>
            <p className="lede" data-reveal="">
              Selected photographs, reels and films from the celebrations we’ve had the honour to craft — captured by our own team.
            </p>
          </div>
        </div>
      </section>
      <section className="section-tight" style={{ "paddingTop": "0" }}>
        <div className="container">
          <div className="tabs" role="tablist" data-reveal="">
            <button type="button" className="tab is-active" role="tab" aria-selected="true" data-tab="photos">Photos<sup>{p.photos.length}</sup></button>
            {" "}
            <button type="button" className="tab" role="tab" aria-selected="false" data-tab="reels">Reels<sup>{p.reels.length}</sup></button>
            {" "}
            <button type="button" className="tab" role="tab" aria-selected="false" data-tab="videos">Videos<sup>{p.videos.length}</sup></button>
          </div>
          <div className="panel" data-panel="photos">
            <div className="filters" data-reveal="">
              <button type="button" className="filter is-active" data-filter="all">All</button>
              {" "}
              <button type="button" className="filter" data-filter="wedding">Weddings</button>
              {" "}
              <button type="button" className="filter" data-filter="holud">{"Holud & Mehendi"}</button>
              {" "}
              <button type="button" className="filter" data-filter="birthday">Birthdays</button>
              {" "}
              <button type="button" className="filter" data-filter="academic">Academic</button>
              {" "}
              <button type="button" className="filter" data-filter="brand">{"Brand & Launch"}</button>
            </div>
            <div className="masonry">
              {spaced(p.photos, (ph) => (
                <button type="button" className="m-item" data-cat={ph.tags.join(" ")} data-lightbox="gallery" data-src={ph.img.src} data-caption={ph.caption} data-cursor="View">
                  <img src={ph.img.src} alt={ph.img.alt} width={ph.img.width ?? undefined} height={ph.img.height ?? undefined} loading="lazy" />
                </button>
              ))}
            </div>
          </div>
          <div className="panel" data-panel="reels" hidden>
            <p className="lede" style={{ "margin": "40px 0 32px" }}>
              Short, vertical stories made for social — the same way we create content for our clients’ brands.
            </p>
            <div className="reels">
              {spaced(p.reels, (c) => <ClipButton clip={c} className="reel" group="reels" />)}
            </div>
          </div>
          <div className="panel" data-panel="videos" hidden>
            <p className="lede" style={{ "margin": "40px 0 32px" }}>
              Trailers, wedding films and documentaries — produced end to end by Memorica.
            </p>
            <div className="videos">
              {spaced(p.videos, (c) => <ClipButton clip={c} className={c.feature ? "video-card feature" : "video-card"} group="videos" />)}
            </div>
          </div>
        </div>
      </section>
      <CtaBand img={p.slots.cta} site={p.site} />
    </main>
    </>
  );
}
