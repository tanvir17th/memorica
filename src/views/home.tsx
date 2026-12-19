/**
 * Page content: index.html
 * Ported from legacy/index.html by scripts/legacy-to-jsx.ts (Sprint 2). Markup must stay identical
 * to the legacy site; the parity tests in tests/e2e compare them.
 */
export default function HomeView() {
  return (
    <>
    <main id="main">
      {/* ============ HERO ============ */}
      <section className="hero" data-hero="">
        <div className="hero-slides" aria-hidden="true">
          <div className="hero-slide" data-caption={"Imrose & Farsad — The Wedding"}>
            <img src="assets/img/hero/couple-stage.webp" srcSet="assets/img/hero/couple-stage.webp 1800w, assets/img/xl/hero-couple-stage.webp 2560w" sizes="100vw" alt="" fetchPriority="high" />
          </div>
          <div className="hero-slide" data-caption={"Sweet beginnings — Imrose & Farsad"}>
            <img src="assets/img/hero/feeding.webp" srcSet="assets/img/hero/feeding.webp 1800w, assets/img/xl/hero-feeding.webp 2560w" sizes="100vw" alt="" />
          </div>
          <div className="hero-slide" data-caption="Mowlee’s Gaye Holud">
            <img src="assets/img/hero/bride-friend.webp" srcSet="assets/img/hero/bride-friend.webp 1800w, assets/img/xl/hero-bride-friend.webp 2560w" sizes="100vw" alt="" />
          </div>
          <div className="hero-slide" data-caption="Civic Spark — Future Leaders Assembly">
            <img src="assets/img/hero/assembly.webp" srcSet="assets/img/hero/assembly.webp 1800w, assets/img/xl/hero-assembly.webp 2560w" sizes="100vw" alt="" />
          </div>
          <div className="hero-slide" data-caption="A first birthday, beautifully kept">
            <img src="assets/img/hero/bike.webp" srcSet="assets/img/hero/bike.webp 1800w, assets/img/xl/hero-bike.webp 2560w" sizes="100vw" alt="" />
          </div>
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
              <p className="hero-count"><b data-hero-num="">01</b>{" / 05"}</p>
              <div className="hero-progress">
                <button type="button" aria-label="Slide 1"><span /></button>
                {" "}
                <button type="button" aria-label="Slide 2"><span /></button>
                {" "}
                <button type="button" aria-label="Slide 3"><span /></button>
                {" "}
                <button type="button" aria-label="Slide 4"><span /></button>
                {" "}
                <button type="button" aria-label="Slide 5"><span /></button>
              </div>
              <p className="hero-caption" data-hero-caption="">{"Imrose & Farsad — The Wedding"}</p>
            </div>
          </div>
        </div>
        <div className="stats-bar">
          <div className="container stats">
            <a className="stat" href="#reviews" data-reveal="" style={{ "--d": ".9s" }}>
              <span className="stat-num" data-count="25" data-suffix="+">25+</span>
              {" "}
              <span className="stat-label">Events<br />Delivered<small>Read their stories →</small></span>
            </a>
            {" "}
            <a className="stat" href="events.html" data-reveal="" style={{ "--d": "1s" }}>
              <span className="stat-num" data-count="8">8</span>
              {" "}
              <span className="stat-label">Event<br />Types<small>Explore events →</small></span>
            </a>
            {" "}
            <a className="stat" href="services.html" data-reveal="" style={{ "--d": "1.1s" }}>
              <span className="stat-num" data-count="2">2</span>
              {" "}
              <span className="stat-label">Key<br />Services<small>See services →</small></span>
            </a>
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
              <img src="assets/img/wedding/hands.webp" alt="A bride and groom holding hands" loading="lazy" />
            </figure>
          </aside>
          <div>
            <p className="manifesto-text" data-highlight="">
              {"At Memorica, we provide end-to-end event planning, management & promotional solutions for individuals, organizations & businesses. We don’t want you running around arranging food, fixing decorations or worrying about small details. We want you to dress up, show up, take photos — "}
              <em>and actually live the moment.</em>
            </p>
            <div className="manifesto-sign" data-reveal="">
              <p><b>Planning to post-event</b>Every detail, one team</p>
              <p><b>Events + brand growth</b>Two disciplines, one studio</p>
              <p><b>Kushtia, Bangladesh</b>10, RCRC Road, Courtpara</p>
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
            <a href="events.html#wedding" className="chapter-card" data-reveal="" data-cursor="Explore">
              <img src="assets/img/wedding/portrait.webp" alt="Bride and groom on their wedding stage" loading="lazy" />
              {" "}
              <span className="piece" aria-hidden="true">♙︎</span>
              <div className="chapter-card-body">
                <p className="no">No. 01 · Pawn — The Opening Move</p>
                <h3>Wedding</h3>
                <p className="tag">“Where love stories unfold.”</p>
                <div className="subs">
                  <span>Engagement</span>
                  <span>Mehendi</span>
                  <span>Haldi Night</span>
                  <span>Ceremony</span>
                  <span>Reception</span>
                </div>
              </div>
            </a>
            {" "}
            <a href="events.html#corporate" className="chapter-card" data-reveal="" data-cursor="Explore">
              <img src="assets/img/academic/assembly.webp" alt="A conference assembly with delegates seated around a stage" loading="lazy" />
              {" "}
              <span className="piece" aria-hidden="true">♘︎</span>
              <div className="chapter-card-body">
                <p className="no">No. 02 · Knight — The Strategic Leap</p>
                <h3>Corporate</h3>
                <p className="tag">“Elevating brands through events.”</p>
                <div className="subs">
                  <span>Conference</span>
                  <span>Product Launch</span>
                  <span>Award Ceremony</span>
                  <span>Team Building</span>
                </div>
              </div>
            </a>
            {" "}
            <a href="events.html#festive" className="chapter-card" data-reveal="" data-cursor="Explore">
              <img src="assets/img/catalogue/festive-kites.webp" alt="The entrance gate of Ghuri Utsob kite festival" loading="lazy" />
              {" "}
              <span className="piece" aria-hidden="true">♗︎</span>
              <div className="chapter-card-body">
                <p className="no">No. 03 · Bishop — The Celebration of Colors</p>
                <h3>Festive</h3>
                <p className="tag">“Celebrations that inspire joy.”</p>
                <div className="subs">
                  <span>Stage Show</span>
                  <span>Cultural Event</span>
                  <span>Comedy Show</span>
                  <span>Sports Event</span>
                </div>
              </div>
            </a>
          </div>
          <div className="chapters-half-wrap">
            <div className="chapters-half">
              <a href="events.html#academic" className="chapter-card" tabIndex={-1}>
                <img src="assets/img/academic/trophies.webp" alt="" loading="lazy" />
                <div className="chapter-card-body"><p className="no">No. 04 · Rook</p><h3>Academic</h3></div>
              </a>
              {" "}
              <a href="events.html#private" className="chapter-card" tabIndex={-1}>
                <img src="assets/img/birthday/shades.webp" alt="" loading="lazy" />
                <div className="chapter-card-body"><p className="no">No. 07 · Bishop</p><h3>Private</h3></div>
              </a>
              {" "}
              <a href="events.html#charity" className="chapter-card" tabIndex={-1}>
                <img src="assets/img/catalogue/charity.webp" alt="" loading="lazy" />
                <div className="chapter-card-body"><p className="no">No. 05 · Queen</p><h3>Charity</h3></div>
              </a>
            </div>
            <div className="see-more-shadow">
              <a href="events.html" className="btn btn-ghost" data-magnetic=""><span>See all 8 events</span><i className="btn-arrow" /></a>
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
            <a href="services.html#social" className="duo-panel" data-cursor="Discover">
              <img src="assets/img/brand/bag.webp" alt="A product shoot of a metallic handbag on a shelf" loading="lazy" />
              {" "}
              <span className="duo-index"><b>01</b>Option one</span>
              <h3>Social Media Marketing</h3>
              <p>Strategy, content, design, video and paid growth — a dedicated creative team for your brand’s digital presence.</p>
              <ul className="duo-list">
                <li>Social Media Strategy</li>
                <li>Content Creation</li>
                <li>{"Graphic Design & Video"}</li>
                <li>Paid Advertising</li>
                <li>Influencer Marketing</li>
                <li>{"Analytics & Reporting"}</li>
              </ul>
              <span className="link-line">Explore 10 services</span>
            </a>
            {" "}
            <a href="services.html#events" className="duo-panel" data-cursor="Discover">
              <img src="assets/img/wedding/couple-stage-wide.webp" alt="A wedding stage dressed in flowers" loading="lazy" />
              {" "}
              <span className="duo-index"><b>02</b>Option two</span>
              <h3>{"Event Planning & Management"}</h3>
              <p>
                From the first idea to the last guest’s goodbye — planning, design, vendors, guests, technology and everything in between.
              </p>
              <ul className="duo-list">
                <li>{"Planning & Strategy"}</li>
                <li>{"Design & Décor"}</li>
                <li>Vendor Management</li>
                <li>Guest Management</li>
                <li>{"Audio-Visual & Tech"}</li>
                <li>Post-Event Services</li>
              </ul>
              <span className="link-line">Explore 12 services</span>
            </a>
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
            <figure className="hs-item">
              <div className="media" data-lightbox="highlights" data-caption="The Bride" data-cursor="View">
                <img src="assets/img/holud/aroni-portrait.webp" alt="A bride in a marigold sari" loading="lazy" />
              </div>
              <figcaption><b>The Bride</b><span>Gaye Holud</span></figcaption>
            </figure>
            <figure className="hs-item">
              <div className="media" data-lightbox="highlights" data-caption="The Vow" data-cursor="View">
                <img src="assets/img/wedding/signing.webp" alt="The bride and groom signing their marriage papers" loading="lazy" />
              </div>
              <figcaption><b>The Vow</b><span>Wedding</span></figcaption>
            </figure>
            <figure className="hs-item">
              <div className="media" data-lightbox="highlights" data-caption="The Couple" data-cursor="View">
                <img src="assets/img/wedding/field.webp" alt="A couple in a green field" loading="lazy" />
              </div>
              <figcaption><b>The Couple</b><span>Wedding</span></figcaption>
            </figure>
            <figure className="hs-item land">
              <div className="media" data-lightbox="highlights" data-caption="The Gathering" data-cursor="View">
                <img src="assets/img/holud/group-hearts.webp" alt="Friends making heart shapes around the bride" loading="lazy" />
              </div>
              <figcaption><b>The Gathering</b><span>Holud Night</span></figcaption>
            </figure>
            <figure className="hs-item">
              <div className="media" data-lightbox="highlights" data-caption="The Little Star" data-cursor="View">
                <img src="assets/img/birthday/shades.webp" alt="A toddler in a pink dress and sunglasses" loading="lazy" />
              </div>
              <figcaption><b>The Little Star</b><span>Birthday</span></figcaption>
            </figure>
            <figure className="hs-item land">
              <div className="media" data-lightbox="highlights" data-caption="The Recognition" data-cursor="View">
                <img src="assets/img/academic/award.webp" alt="Award presentation at Civic Spark" loading="lazy" />
              </div>
              <figcaption><b>The Recognition</b><span>Academic</span></figcaption>
            </figure>
            <figure className="hs-item land">
              <div className="media" data-lightbox="highlights" data-caption="The Ritual" data-cursor="View">
                <img src="assets/img/holud/feed.webp" alt="Family feeding the bride at her Gaye Holud" loading="lazy" />
              </div>
              <figcaption><b>The Ritual</b><span>Gaye Holud</span></figcaption>
            </figure>
            <figure className="hs-item land">
              <div className="media" data-lightbox="highlights" data-caption="The Details" data-cursor="View">
                <img src="assets/img/holud/fruit.webp" alt="Carved fruit platters" loading="lazy" />
              </div>
              <figcaption><b>The Details</b><span>Catering</span></figcaption>
            </figure>
            <figure className="hs-item land">
              <div className="media" data-lightbox="highlights" data-caption="The Launch" data-cursor="View">
                <img src="assets/img/brand/joy.webp" alt="A smiling guest at a store launch" loading="lazy" />
              </div>
              <figcaption><b>The Launch</b><span>Brand Event</span></figcaption>
            </figure>
            <figure className="hs-item">
              <div className="media" data-lightbox="highlights" data-caption="The Portrait" data-cursor="View">
                <img src="assets/img/wedding/veil.webp" alt="A groom lifting the bride’s veil" loading="lazy" />
              </div>
              <figcaption><b>The Portrait</b><span>Wedding</span></figcaption>
            </figure>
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
              <div><b className="gold-text" data-count="25" data-suffix="+">25+</b><span>Happy clients</span></div>
              <div><b className="gold-text" data-count="8">8</b><span>Event types</span></div>
              <div><b className="gold-text" data-count="2">2</b><span>Key services</span></div>
            </div>
            <figure className="media why-media frame" data-reveal="media">
              <img src="assets/img/holud/stage.webp" alt="A Gaye Holud stage designed in marigold yellow" loading="lazy" />
            </figure>
          </div>
          <ol className="reasons">
            <li className="reason" data-reveal="">
              <span className="num">01</span>
              <div>
                <h3>End-to-End Execution</h3>
                <p>
                  From the first consultation to post-event analysis, we handle every detail so you never have to worry about a single thing.
                </p>
              </div>
            </li>
            <li className="reason" data-reveal="">
              <span className="num">02</span>
              <div>
                <h3>Custom Event Planning</h3>
                <p>
                  Every event is a blank canvas. We design custom concepts — no templates, no recycled ideas. Your event is genuinely one of a kind.
                </p>
              </div>
            </li>
            <li className="reason" data-reveal="">
              <span className="num">03</span>
              <div>
                <h3>Trusted Vendor Network</h3>
                <p>
                  Years of partnerships with the finest vendors in the region — florists, caterers, AV specialists, photographers — all vetted and reliable.
                </p>
              </div>
            </li>
            <li className="reason" data-reveal="">
              <span className="num">04</span>
              <div>
                <h3>Trend-Driven Planning</h3>
                <p>
                  Leveraging emerging trends, innovative technologies, and evolving industry insights to create modern, impactful and memorable event experiences that stay ahead of expectations.
                </p>
              </div>
            </li>
            <li className="reason" data-reveal="">
              <span className="num">05</span>
              <div>
                <h3>Post-Event Legacy</h3>
                <p>
                  Professional photography, curated highlights, and detailed post-event reports — so the memory lives on long after the last guest leaves.
                </p>
              </div>
            </li>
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
            <div className="step" data-reveal="">
              <div className="step-dot">01</div>
              <h3>Consultation</h3>
              <p>We listen carefully to understand your vision, preferences, budget and expectations.</p>
            </div>
            <div className="step" data-reveal="">
              <div className="step-dot">02</div>
              <h3>Planning</h3>
              <p>We craft a detailed plan, timeline, vendors and themes tailored to your event.</p>
            </div>
            <div className="step" data-reveal="">
              <div className="step-dot">03</div>
              <h3>Design</h3>
              <p>Creative concepts take shape: décor, branding, budgeting, layout and aesthetic direction.</p>
            </div>
            <div className="step" data-reveal="">
              <div className="step-dot">04</div>
              <h3>Execution</h3>
              <p>Our team handles every on-ground detail, from setup to flawless delivery.</p>
            </div>
            <div className="step" data-reveal="">
              <div className="step-dot">05</div>
              <h3>Follow-Up</h3>
              <p>We gather feedback, provide analytics, and deliver full post-event documentation.</p>
            </div>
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
                <img src="assets/img/wedding/couple-sofa.webp" alt="Nushrat Imrose and her husband on their wedding day" loading="lazy" />
                {" "}
                <img src="assets/img/holud/aroni-couple.webp" alt="" loading="lazy" />
                {" "}
                <img src="assets/img/holud/aroni-brick.webp" alt="" loading="lazy" />
                {" "}
                <img src="assets/img/academic/award-2.webp" alt="" loading="lazy" />
                {" "}
                <img src="assets/img/academic/delegates.webp" alt="" loading="lazy" />
              </div>
            </div>
            <div>
              <div className="review-stack">
                <article className="review is-active">
                  <div className="review-mark" aria-hidden="true">“</div>
                  <blockquote>
                    I had the most wonderful experience with Memorica for my wedding. They arranged my mehendi artist, wedding hall, decoration, photography and cinematography — all exactly as I wanted and within my budget. Everything was executed on time, smoothly and stress-free, which is every bride’s dream!
                  </blockquote>
                  <cite><b>Nushrat Imrose</b><span>Wedding client</span></cite>
                </article>
                <article className="review">
                  <div className="review-mark" aria-hidden="true">“</div>
                  <blockquote>
                    The production quality of Memorica is truly impressive. Their attention to detail, visual storytelling, and professional execution reflect a high standard of creativity and dedication.
                  </blockquote>
                  <cite><b>Athar Nabil</b><span>Client</span></cite>
                </article>
                <article className="review">
                  <div className="review-mark" aria-hidden="true">“</div>
                  <blockquote className="bn" lang="bn">
                    <span className="poem">
                      কিছু মুহূর্ত আসে নিঃশব্দে,
                      <br />
                      হাসির আড়ালে লুকিয়ে থাকে অশ্রুর আলো।
                      <br />
                      সময় চলে যায়, কিন্তু স্মৃতি থেকে যায়—
                      <br />
                      একটি ফ্রেমে বাঁধা চিরকাল ভালো।
                    </span>
                    কুষ্টিয়াতে যদি কেউ সত্যিকারের ইমোশন, যত্ন আর কোয়ালিটি একসাথে পেতে চান, তাহলে আমি মন থেকে Memorica-কে রিকমেন্ড করবো।
                  </blockquote>
                  <cite><b>Sonda Rahman</b><span>Photoshoot client</span></cite>
                </article>
                <article className="review">
                  <div className="review-mark" aria-hidden="true">“</div>
                  <blockquote>
                    A big round of applause to Memorica Event Management! Your dedication, creativity, and flawless presentation turned the event into an unforgettable experience. You didn’t just manage an event — you created memories that will be cherished forever.
                  </blockquote>
                  <cite><b>Sabiha Rasna</b><span>Event client</span></cite>
                </article>
                <article className="review">
                  <div className="review-mark" aria-hidden="true">“</div>
                  <blockquote>
                    The video on SAFE, a Soft Skills evaluation test, effectively highlights the growing importance of soft skills in today’s competitive job market. The creative storytelling and clear message effectively highlight a crucial aspect of career success. Thanks to Memorica.
                  </blockquote>
                  <cite><b>Sadiya Iqbal Aronno</b><span>Video production client</span></cite>
                </article>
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
                <p className="review-count"><b data-review-num="">01</b>{" / 05"}</p>
              </div>
            </div>
          </div>
        </div>
      </section>
      {/* ============ JOURNEY TEASER ============ */}
      <section className="section">
        <div className="container story-teaser">
          <figure className="media frame ratio-team" data-reveal="media">
            <img src="assets/img/catalogue/opening-team.webp" alt="The Memorica team on opening day" loading="lazy" />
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
              <a href="tel:+8801761684968" className="gold-text">+880 1761-684968</a>
              {" — the first consultation is free."}
            </p>
          </div>
          <div className="faq" data-accordion="" data-single="">
            <div className="faq-item is-open" data-acc-item="" data-reveal="">
              <button className="faq-q" type="button" data-acc-head="" aria-expanded="true">
                <span className="num">01</span>
                <span>What makes Memorica different from other event agencies?</span>
                <i className="faq-icon" />
              </button>
              <div className="faq-a">
                <div>
                  <p>
                    We are a complete one-stop solution — planning, vendors, design, production and promotion all under one roof. Instead of running from one service provider to another, you focus on enjoying your event while we handle the planning, coordination and execution. And because we also run social media marketing, your event can be promoted and documented as beautifully as it is staged.
                  </p>
                </div>
              </div>
            </div>
            <div className="faq-item" data-acc-item="" data-reveal="">
              <button className="faq-q" type="button" data-acc-head="" aria-expanded="false">
                <span className="num">02</span>
                <span>What types of events does Memorica specialize in?</span>
                <i className="faq-icon" />
              </button>
              <div className="faq-a">
                <div>
                  <p>
                    Eight chapters: weddings, corporate events, festive celebrations, academic events, charity events, government events, private celebrations and virtual or hybrid events. No event is too big or too small for our team.
                  </p>
                </div>
              </div>
            </div>
            <div className="faq-item" data-acc-item="" data-reveal="">
              <button className="faq-q" type="button" data-acc-head="" aria-expanded="false">
                <span className="num">03</span>
                <span>Do you also handle social media marketing?</span>
                <i className="faq-icon" />
              </button>
              <div className="faq-a">
                <div>
                  <p>
                    Yes — it is one of our two key services. We offer social media strategy, content creation, graphic design and video production, page and community management, paid advertising, lead generation, brand campaigns, influencer marketing and performance reporting.
                  </p>
                </div>
              </div>
            </div>
            <div className="faq-item" data-acc-item="" data-reveal="">
              <button className="faq-q" type="button" data-acc-head="" aria-expanded="false">
                <span className="num">04</span>
                <span>How far in advance should I book?</span>
                <i className="faq-icon" />
              </button>
              <div className="faq-a">
                <div>
                  <p>
                    For weddings and large events we recommend 3–6 months. We also take on shorter timelines for smaller events — the earlier you book, the more time we have to craft something truly extraordinary.
                  </p>
                </div>
              </div>
            </div>
            <div className="faq-item" data-acc-item="" data-reveal="">
              <button className="faq-q" type="button" data-acc-head="" aria-expanded="false">
                <span className="num">05</span>
                <span>Can Memorica work within my budget?</span>
                <i className="faq-icon" />
              </button>
              <div className="faq-a">
                <div>
                  <p>
                    Absolutely. We plan transparently and build the most impactful experience possible within your budget — our clients often tell us we deliver top-notch quality at a lower cost than anyone else in the market.
                  </p>
                </div>
              </div>
            </div>
            <div className="faq-item" data-acc-item="" data-reveal="">
              <button className="faq-q" type="button" data-acc-head="" aria-expanded="false">
                <span className="num">06</span>
                <span>Where is Memorica based?</span>
                <i className="faq-icon" />
              </button>
              <div className="faq-a">
                <div>
                  <p>
                    Our studio is at 10, RCRC Road, Courtpara, Kushtia-7000. Planning something outside Kushtia? Talk to us — we’ll tell you honestly how we can make it happen.
                  </p>
                </div>
              </div>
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
