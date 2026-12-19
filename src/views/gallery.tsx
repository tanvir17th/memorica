/**
 * Page content: gallery.html
 * Ported from legacy/gallery.html by scripts/legacy-to-jsx.ts (Sprint 2). Markup must stay identical
 * to the legacy site; the parity tests in tests/e2e compare them.
 */
export default function GalleryView() {
  return (
    <>
    <main id="main">
      <section className="page-hero short">
        <div className="page-hero-media" aria-hidden="true">
          <img src="assets/img/holud/canopy.webp" srcSet="assets/img/holud/canopy.webp 1600w, assets/img/xl/canopy.webp 2560w" sizes="100vw" alt="" fetchPriority="high" />
        </div>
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
            <button type="button" className="tab is-active" role="tab" aria-selected="true" data-tab="photos">Photos<sup>41</sup></button>
            {" "}
            <button type="button" className="tab" role="tab" aria-selected="false" data-tab="reels">Reels<sup>4</sup></button>
            {" "}
            <button type="button" className="tab" role="tab" aria-selected="false" data-tab="videos">Videos<sup>9</sup></button>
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
              <button type="button" className="m-item" data-cat="wedding" data-lightbox="gallery" data-src="assets/img/wedding/couple-stage.webp" data-caption={"Imrose & Farsad — the wedding stage"} data-cursor="View">
                <img src="assets/img/wedding/couple-stage.webp" alt={"Imrose & Farsad — the wedding stage"} width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="holud" data-lightbox="gallery" data-src="assets/img/holud/aroni-portrait.webp" data-caption="The bride, in marigold" data-cursor="View">
                <img src="assets/img/holud/aroni-portrait.webp" alt="The bride, in marigold" width="1067" height="1600" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="birthday" data-lightbox="gallery" data-src="assets/img/birthday/shades.webp" data-caption="The little star" data-cursor="View">
                <img src="assets/img/birthday/shades.webp" alt="The little star" width="1067" height="1600" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="academic" data-lightbox="gallery" data-src="assets/img/academic/award.webp" data-caption="Civic Spark — the recognition" data-cursor="View">
                <img src="assets/img/academic/award.webp" alt="Civic Spark — the recognition" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="wedding" data-lightbox="gallery" data-src="assets/img/wedding/field.webp" data-caption="A walk in the green" data-cursor="View">
                <img src="assets/img/wedding/field.webp" alt="A walk in the green" width="1302" height="1600" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="holud" data-lightbox="gallery" data-src="assets/img/holud/group-hearts.webp" data-caption="Hearts for the bride" data-cursor="View">
                <img src="assets/img/holud/group-hearts.webp" alt="Hearts for the bride" width="1600" height="958" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="brand" data-lightbox="gallery" data-src="assets/img/brand/joy.webp" data-caption="Sailor — launch day" data-cursor="View">
                <img src="assets/img/brand/joy.webp" alt="Sailor — launch day" width="1600" height="1068" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="wedding" data-lightbox="gallery" data-src="assets/img/wedding/veil.webp" data-caption="Lifting the veil" data-cursor="View">
                <img src="assets/img/wedding/veil.webp" alt="Lifting the veil" width="1206" height="1600" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="holud" data-lightbox="gallery" data-src="assets/img/holud/bride-friend.webp" data-caption="Mowlee’s Gaye Holud" data-cursor="View">
                <img src="assets/img/holud/bride-friend.webp" alt="Mowlee’s Gaye Holud" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="birthday" data-lightbox="gallery" data-src="assets/img/birthday/backdrop.webp" data-caption="The princess backdrop" data-cursor="View">
                <img src="assets/img/birthday/backdrop.webp" alt="The princess backdrop" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="academic" data-lightbox="gallery" data-src="assets/img/academic/trophies.webp" data-caption={"Medals & honours"} data-cursor="View">
                <img src="assets/img/academic/trophies.webp" alt={"Medals & honours"} width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="wedding" data-lightbox="gallery" data-src="assets/img/wedding/hands.webp" data-caption="Hand in hand" data-cursor="View">
                <img src="assets/img/wedding/hands.webp" alt="Hand in hand" width="960" height="593" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="holud" data-lightbox="gallery" data-src="assets/img/holud/mehendi.webp" data-caption="Mehendi details" data-cursor="View">
                <img src="assets/img/holud/mehendi.webp" alt="Mehendi details" width="1141" height="1600" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="brand" data-lightbox="gallery" data-src="assets/img/brand/bag.webp" data-caption="Product shoot — Sailor" data-cursor="View">
                <img src="assets/img/brand/bag.webp" alt="Product shoot — Sailor" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="wedding" data-lightbox="gallery" data-src="assets/img/wedding/signing.webp" data-caption="The signing" data-cursor="View">
                <img src="assets/img/wedding/signing.webp" alt="The signing" width="1067" height="1600" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="birthday" data-lightbox="gallery" data-src="assets/img/birthday/bike.webp" data-caption="Family portrait" data-cursor="View">
                <img src="assets/img/birthday/bike.webp" alt="Family portrait" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="holud" data-lightbox="gallery" data-src="assets/img/holud/fruit.webp" data-caption="Fruit art" data-cursor="View">
                <img src="assets/img/holud/fruit.webp" alt="Fruit art" width="1600" height="964" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="academic" data-lightbox="gallery" data-src="assets/img/academic/assembly.webp" data-caption="Future Leaders Assembly" data-cursor="View">
                <img src="assets/img/academic/assembly.webp" alt="Future Leaders Assembly" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="wedding" data-lightbox="gallery" data-src="assets/img/wedding/couple-sofa.webp" data-caption="The couple" data-cursor="View">
                <img src="assets/img/wedding/couple-sofa.webp" alt="The couple" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="holud" data-lightbox="gallery" data-src="assets/img/holud/aroni-brick.webp" data-caption="Portrait at the red wall" data-cursor="View">
                <img src="assets/img/holud/aroni-brick.webp" alt="Portrait at the red wall" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="brand" data-lightbox="gallery" data-src="assets/img/brand/handover.webp" data-caption="The first customer" data-cursor="View">
                <img src="assets/img/brand/handover.webp" alt="The first customer" width="1600" height="1068" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="birthday" data-lightbox="gallery" data-src="assets/img/birthday/cake.webp" data-caption="The cake table" data-cursor="View">
                <img src="assets/img/birthday/cake.webp" alt="The cake table" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="wedding" data-lightbox="gallery" data-src="assets/img/wedding/feeding.webp" data-caption="Sweet beginnings" data-cursor="View">
                <img src="assets/img/wedding/feeding.webp" alt="Sweet beginnings" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="holud" data-lightbox="gallery" data-src="assets/img/holud/canopy.webp" data-caption="Under the dupatta canopy" data-cursor="View">
                <img src="assets/img/holud/canopy.webp" alt="Under the dupatta canopy" width="1600" height="948" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="academic" data-lightbox="gallery" data-src="assets/img/academic/medal.webp" data-caption="The Civic Spark medal" data-cursor="View">
                <img src="assets/img/academic/medal.webp" alt="The Civic Spark medal" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="wedding" data-lightbox="gallery" data-src="assets/img/wedding/portrait.webp" data-caption="The groom" data-cursor="View">
                <img src="assets/img/wedding/portrait.webp" alt="The groom" width="1206" height="1600" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="holud" data-lightbox="gallery" data-src="assets/img/holud/stage.webp" data-caption="Stage design in marigold" data-cursor="View">
                <img src="assets/img/holud/stage.webp" alt="Stage design in marigold" width="1600" height="961" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="birthday" data-lightbox="gallery" data-src="assets/img/birthday/blue-door.webp" data-caption={"Mother & daughter"} data-cursor="View">
                <img src="assets/img/birthday/blue-door.webp" alt={"Mother & daughter"} width="1067" height="1600" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="brand" data-lightbox="gallery" data-src="assets/img/brand/cannon.webp" data-caption="Details, styled" data-cursor="View">
                <img src="assets/img/brand/cannon.webp" alt="Details, styled" width="1600" height="1068" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="holud" data-lightbox="gallery" data-src="assets/img/holud/aroni-couple.webp" data-caption="A sweet tradition" data-cursor="View">
                <img src="assets/img/holud/aroni-couple.webp" alt="A sweet tradition" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="academic" data-lightbox="gallery" data-src="assets/img/academic/group.webp" data-caption="All the delegates" data-cursor="View">
                <img src="assets/img/academic/group.webp" alt="All the delegates" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="wedding" data-lightbox="gallery" data-src="assets/img/wedding/garden.webp" data-caption="Laughter in the garden" data-cursor="View">
                <img src="assets/img/wedding/garden.webp" alt="Laughter in the garden" width="960" height="595" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="holud" data-lightbox="gallery" data-src="assets/img/holud/cake.webp" data-caption="The holud cake" data-cursor="View">
                <img src="assets/img/holud/cake.webp" alt="The holud cake" width="1600" height="980" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="birthday" data-lightbox="gallery" data-src="assets/img/birthday/crawl.webp" data-caption="First steps" data-cursor="View">
                <img src="assets/img/birthday/crawl.webp" alt="First steps" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="brand" data-lightbox="gallery" data-src="assets/img/brand/shoe-wall.webp" data-caption="Visual merchandising" data-cursor="View">
                <img src="assets/img/brand/shoe-wall.webp" alt="Visual merchandising" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="holud" data-lightbox="gallery" data-src="assets/img/holud/aroni-purple.webp" data-caption="Soft light, purple hour" data-cursor="View">
                <img src="assets/img/holud/aroni-purple.webp" alt="Soft light, purple hour" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="wedding" data-lightbox="gallery" data-src="assets/img/wedding/card.webp" data-caption="The invitation" data-cursor="View">
                <img src="assets/img/wedding/card.webp" alt="The invitation" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="academic" data-lightbox="gallery" data-src="assets/img/academic/award-2.webp" data-caption="Honouring achievement" data-cursor="View">
                <img src="assets/img/academic/award-2.webp" alt="Honouring achievement" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="brand" data-lightbox="gallery" data-src="assets/img/brand/racks.webp" data-caption="The store, ready" data-cursor="View">
                <img src="assets/img/brand/racks.webp" alt="The store, ready" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="birthday" data-lightbox="gallery" data-src="assets/img/birthday/kiss.webp" data-caption="A kiss for the birthday girl" data-cursor="View">
                <img src="assets/img/birthday/kiss.webp" alt="A kiss for the birthday girl" width="1600" height="1067" loading="lazy" />
              </button>
              {" "}
              <button type="button" className="m-item" data-cat="holud" data-lightbox="gallery" data-src="assets/img/holud/bride-duo.webp" data-caption="Best friends" data-cursor="View">
                <img src="assets/img/holud/bride-duo.webp" alt="Best friends" width="1600" height="1067" loading="lazy" />
              </button>
            </div>
          </div>
          <div className="panel" data-panel="reels" hidden>
            <p className="lede" style={{ "margin": "40px 0 32px" }}>
              Short, vertical stories made for social — the same way we create content for our clients’ brands.
            </p>
            <div className="reels">
              <button type="button" className="reel" data-lightbox="reels" data-video="1MSWQN6ijAk3I_4yhyaUgVoudhaMbV5_M" data-vertical="" data-caption={"Welcome to the Wedding — Imrose & Farsad"} data-cursor="Play" data-reveal="">
                <img src="assets/img/video/welcome-reel.webp" alt="" loading="lazy" />
                <span className="play" aria-hidden="true" />
                <span className="media-info"><span>{"Imrose & Farsad"}</span><b>Welcome to the Wedding</b></span>
              </button>
              {" "}
              <button type="button" className="reel" data-lightbox="reels" data-video="1hAe0cXZrOnBTzxBB1WdtTxKM6oco6ZDo" data-vertical="" data-caption="The Grand Entrance — Wedding reel" data-cursor="Play" data-reveal="">
                <img src="assets/img/video/entrance-reel.webp" alt="" loading="lazy" />
                <span className="play" aria-hidden="true" />
                <span className="media-info"><span>Wedding reel</span><b>The Grand Entrance</b></span>
              </button>
              {" "}
              <button type="button" className="reel" data-lightbox="reels" data-video="1oLJvDJ1t7cR_HYECvhh1Cl8-n2BSpwE-" data-caption="Birthday × Memorica — Private event" data-cursor="Play" data-reveal="">
                <img src="assets/img/birthday/shades.webp" alt="" loading="lazy" />
                <span className="play" aria-hidden="true" />
                <span className="media-info"><span>Private event</span><b>Birthday × Memorica</b></span>
              </button>
              {" "}
              <button type="button" className="reel" data-lightbox="reels" data-video="1UtTU_9veQcb8oqOjg-vD-Qc5twYVe7Ie" data-caption={"Moyna Cholat Cholat — Hasib Dream School & College"} data-cursor="Play" data-reveal="">
                <img src="assets/img/video/dance.webp" alt="" loading="lazy" />
                <span className="play" aria-hidden="true" />
                <span className="media-info"><span>{"Hasib Dream School & College"}</span><b>Moyna Cholat Cholat</b></span>
              </button>
            </div>
          </div>
          <div className="panel" data-panel="videos" hidden>
            <p className="lede" style={{ "margin": "40px 0 32px" }}>
              Trailers, wedding films and documentaries — produced end to end by Memorica.
            </p>
            <div className="videos">
              <button type="button" className="video-card feature" data-lightbox="videos" data-video="1T1d8h1_qXSla43Ud_G6Bxbq_3ShVIWAj" data-caption={"The Wedding Trailer — Imrose & Farsad"} data-cursor="Play" data-reveal="">
                <img src="assets/img/wedding/couple-stage.webp" alt="" loading="lazy" />
                <span className="play" aria-hidden="true" />
                <span className="media-info"><span>{"Imrose & Farsad"}</span><b>The Wedding Trailer</b></span>
              </button>
              {" "}
              <button type="button" className="video-card" data-lightbox="videos" data-video="15HAw9bVOr6lIb6bHJoDZkybvjzrXNOB1" data-caption={"Wedding Trailer II — Imrose & Farsad"} data-cursor="Play" data-reveal="">
                <img src="assets/img/video/trailer-2.webp" alt="" loading="lazy" />
                <span className="play" aria-hidden="true" />
                <span className="media-info"><span>{"Imrose & Farsad"}</span><b>Wedding Trailer II</b></span>
              </button>
              {" "}
              <button type="button" className="video-card" data-lightbox="videos" data-video="1vNzZKcMSbmLP8qFO1UdU4VgPIs3Z_2Nh" data-caption="The Wedding Film — Full film" data-cursor="Play" data-reveal="">
                <img src="assets/img/wedding/veil.webp" alt="" loading="lazy" />
                <span className="play" aria-hidden="true" />
                <span className="media-info"><span>Full film</span><b>The Wedding Film</b></span>
              </button>
              {" "}
              <button type="button" className="video-card" data-lightbox="videos" data-video="1xAD9LYMKWvuymPkmqHn3Rsf65HSj0ucV" data-caption="Holud Trailer — Gaye Holud" data-cursor="Play" data-reveal="">
                <img src="assets/img/video/holud-trailer.webp" alt="" loading="lazy" />
                <span className="play" aria-hidden="true" />
                <span className="media-info"><span>Gaye Holud</span><b>Holud Trailer</b></span>
              </button>
              {" "}
              <button type="button" className="video-card" data-lightbox="videos" data-video="17YjMGw6IZepjsU1BBkN9JW2LLIYS6mif" data-caption="The Holud Film — Gaye Holud" data-cursor="Play" data-reveal="">
                <img src="assets/img/video/holud-film.webp" alt="" loading="lazy" />
                <span className="play" aria-hidden="true" />
                <span className="media-info"><span>Gaye Holud</span><b>The Holud Film</b></span>
              </button>
              {" "}
              <button type="button" className="video-card" data-lightbox="videos" data-video="1BJ6xAglprW7zOfT1JbHdQc832K9C0C8z" data-caption="Civic Spark — Documentary" data-cursor="Play" data-reveal="">
                <img src="assets/img/academic/assembly.webp" alt="" loading="lazy" />
                <span className="play" aria-hidden="true" />
                <span className="media-info"><span>Documentary</span><b>Civic Spark</b></span>
              </button>
              {" "}
              <button type="button" className="video-card" data-lightbox="videos" data-video="1icaBgc8GDTCu3C02PRbN0OEYXWT97hlW" data-caption={"Hasib Dream School & College — Event film"} data-cursor="Play" data-reveal="">
                <img src="assets/img/video/dance.webp" alt="" loading="lazy" />
                <span className="play" aria-hidden="true" />
                <span className="media-info"><span>Event film</span><b>{"Hasib Dream School & College"}</b></span>
              </button>
              {" "}
              <button type="button" className="video-card" data-lightbox="videos" data-video="1G0N1Oe48pQnqVD47PE3hBQpfmUBUwgqx" data-caption="HDSC Documentary — Documentary" data-cursor="Play" data-reveal="">
                <img src="assets/img/academic/delegates.webp" alt="" loading="lazy" />
                <span className="play" aria-hidden="true" />
                <span className="media-info"><span>Documentary</span><b>HDSC Documentary</b></span>
              </button>
              {" "}
              <button type="button" className="video-card" data-lightbox="videos" data-video="1qcnHCUgdfEtAvBLg-wMewhAMGfhTrvZh" data-caption="HDSC Advertisement — Advertisement" data-cursor="Play" data-reveal="">
                <img src="assets/img/academic/group.webp" alt="" loading="lazy" />
                <span className="play" aria-hidden="true" />
                <span className="media-info"><span>Advertisement</span><b>HDSC Advertisement</b></span>
              </button>
            </div>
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
