/**
 * Page content: events.html
 * Ported from legacy/events.html by scripts/legacy-to-jsx.ts (Sprint 2). Markup must stay identical
 * to the legacy site; the parity tests in tests/e2e compare them.
 */
export default function EventsView() {
  return (
    <>
    <main id="main">
      <section className="page-hero">
        <div className="page-hero-media" aria-hidden="true">
          <img src="assets/img/wedding/couple-stage-wide.webp" srcSet="assets/img/wedding/couple-stage-wide.webp 1600w, assets/img/xl/couple-stage-wide.webp 2560w" sizes="100vw" alt="" fetchPriority="high" />
        </div>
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
            <a className="troop" href="#wedding" style={{ "--accent": "#e8939b" }} data-reveal="">
              <span className="t-no">01</span>
              {" "}
              <span className="t-piece" aria-hidden="true">♙︎</span>
              {" "}
              <span className="t-name">Wedding<span className="t-role">Pawn</span></span>
            </a>
            {" "}
            <a className="troop" href="#corporate" style={{ "--accent": "#7fa8d9" }} data-reveal="">
              <span className="t-no">02</span>
              {" "}
              <span className="t-piece" aria-hidden="true">♘︎</span>
              {" "}
              <span className="t-name">Corporate<span className="t-role">Knight</span></span>
            </a>
            {" "}
            <a className="troop" href="#festive" style={{ "--accent": "#f2a65a" }} data-reveal="">
              <span className="t-no">03</span>
              {" "}
              <span className="t-piece" aria-hidden="true">♗︎</span>
              {" "}
              <span className="t-name">Festive<span className="t-role">Bishop</span></span>
            </a>
            {" "}
            <a className="troop" href="#academic" style={{ "--accent": "#a99be0" }} data-reveal="">
              <span className="t-no">04</span>
              {" "}
              <span className="t-piece" aria-hidden="true">♖︎</span>
              {" "}
              <span className="t-name">Academic<span className="t-role">Rook</span></span>
            </a>
            {" "}
            <a className="troop" href="#charity" style={{ "--accent": "#e07fa6" }} data-reveal="">
              <span className="t-no">05</span>
              {" "}
              <span className="t-piece" aria-hidden="true">♕︎</span>
              {" "}
              <span className="t-name">Charity<span className="t-role">Queen</span></span>
            </a>
            {" "}
            <a className="troop" href="#government" style={{ "--accent": "#d4ae6e" }} data-reveal="">
              <span className="t-no">06</span>
              {" "}
              <span className="t-piece" aria-hidden="true">♔︎</span>
              {" "}
              <span className="t-name">Government<span className="t-role">King</span></span>
            </a>
            {" "}
            <a className="troop" href="#private" style={{ "--accent": "#ef8566" }} data-reveal="">
              <span className="t-no">07</span>
              {" "}
              <span className="t-piece" aria-hidden="true">♗︎</span>
              {" "}
              <span className="t-name">Private<span className="t-role">Bishop</span></span>
            </a>
            {" "}
            <a className="troop" href="#virtual" style={{ "--accent": "#4fc6c8" }} data-reveal="">
              <span className="t-no">08</span>
              {" "}
              <span className="t-piece" aria-hidden="true">♘︎</span>
              {" "}
              <span className="t-name">Virtual<span className="t-role">Knight</span></span>
            </a>
          </nav>
        </div>
      </section>
      <nav className="chapter-rail" aria-label="Jump to chapter">
        <a href="#wedding" style={{ "--accent": "#e8939b" }}><i />Wedding</a>
        {" "}
        <a href="#corporate" style={{ "--accent": "#7fa8d9" }}><i />Corporate</a>
        {" "}
        <a href="#festive" style={{ "--accent": "#f2a65a" }}><i />Festive</a>
        {" "}
        <a href="#academic" style={{ "--accent": "#a99be0" }}><i />Academic</a>
        {" "}
        <a href="#charity" style={{ "--accent": "#e07fa6" }}><i />Charity</a>
        {" "}
        <a href="#government" style={{ "--accent": "#d4ae6e" }}><i />Government</a>
        {" "}
        <a href="#private" style={{ "--accent": "#ef8566" }}><i />Private</a>
        {" "}
        <a href="#virtual" style={{ "--accent": "#4fc6c8" }}><i />Virtual</a>
      </nav>
      <section className="chapter" id="wedding" style={{ "--accent": "#e8939b" }}>
        <div className="container chapter-grid">
          <div className="chapter-media-col">
            <figure className="media chapter-media frame" data-reveal="media">
              <img src="assets/img/wedding/couple-stage.webp" alt="Wedding event by Memorica" loading="lazy" />
            </figure>
            <figure className="media chapter-media-sub" data-reveal="scale" style={{ "--d": ".3s" }}>
              <img src="assets/img/holud/bride-friend.webp" alt="" loading="lazy" />
            </figure>
          </div>
          <div className="chapter-body">
            <div className="chapter-piece-row" data-reveal="">
              <span className="chapter-piece" aria-hidden="true">♙︎</span>
              <p className="chapter-kicker">No. 01 · Chapter 01 of Eight<b>Pawn — The Opening Move</b></p>
            </div>
            <h2 data-split="">Wedding</h2>
            <p className="tagline" data-reveal="">“Where love stories unfold.”</p>
            <p className="desc" data-reveal="">
              We craft the perfect wedding — from intimate ceremonies to grand receptions — with every detail thoughtfully planned to reflect your love story. We handle the logistics, the vendors and the timeline, so you and your family can be fully present for every moment.
            </p>
            <p className="chapter-label" data-reveal="">Sub-events · tap to explore</p>
            <div className="chips" data-reveal="">
              <button type="button" className="chip" data-sub="wedding|Engagement">
                Engagement
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="wedding|Mehendi">
                Mehendi
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="wedding|Haldi Night">
                Haldi Night
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="wedding|Wedding Ceremony">
                Wedding Ceremony
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="wedding|Reception">
                Reception
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="wedding|Honeymoon Planning">
                Honeymoon Planning
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
            </div>
            <p className="chapter-label" data-reveal="">Wedding services</p>
            <ol className="svc-cols" data-reveal="">
              <li><span>01</span>{"Unique Wedding Planning & Theme Design"}</li>
              <li><span>02</span>{"Catering & Menu Design"}</li>
              <li><span>03</span>{"Hotel Booking & Parking Management"}</li>
              <li><span>04</span>{"Audio-Visual & Technical Support"}</li>
              <li><span>05</span>{"Photography & Videography"}</li>
              <li><span>06</span>Customized Photobooth</li>
              <li><span>07</span>Wedding Content Creator</li>
              <li><span>08</span>Bridal Coordination</li>
              <li><span>09</span>{"Wedding Card & Logistics"}</li>
              <li><span>10</span>{"Venue Selection & Décor"}</li>
              <li><span>11</span>{"Transportation & Rent-A-Car"}</li>
              <li><span>12</span>Dance Trainer</li>
              <li><span>13</span>Makeup Artist</li>
              <li><span>14</span>Mehendi Artist</li>
              <li><span>15</span>{"Live Bands & Fun Games"}</li>
              <li><span>16</span>{"Thank-You Notes & Return Gifts"}</li>
            </ol>
            <div className="chapter-actions" data-reveal="">
              <a href="contact.html?event=Wedding" className="btn btn-brand" data-magnetic="">
                <span>Book a Call</span>
                <i className="btn-arrow" />
              </a>
              {" "}
              <a href="gallery.html" className="btn btn-ghost" data-magnetic=""><span>See the Gallery</span></a>
            </div>
          </div>
        </div>
      </section>
      <section className="chapter flip" id="corporate" style={{ "--accent": "#7fa8d9" }}>
        <div className="container chapter-grid">
          <div className="chapter-media-col">
            <figure className="media chapter-media frame" data-reveal="media">
              <img src="assets/img/academic/panel.webp" alt="Corporate event by Memorica" loading="lazy" />
            </figure>
            <figure className="media chapter-media-sub" data-reveal="scale" style={{ "--d": ".3s" }}>
              <img src="assets/img/brand/handover.webp" alt="" loading="lazy" />
            </figure>
          </div>
          <div className="chapter-body">
            <div className="chapter-piece-row" data-reveal="">
              <span className="chapter-piece" aria-hidden="true">♘︎</span>
              <p className="chapter-kicker">No. 02 · Chapter 02 of Eight<b>Knight — The Strategic Leap</b></p>
            </div>
            <h2 data-split="">Corporate</h2>
            <p className="tagline" data-reveal="">“Elevating brands through events.”</p>
            <p className="desc" data-reveal="">
              Elevate your corporate gatherings with expert planning and flawless execution. We handle everything from venue selection to AV setup, ensuring your event leaves a lasting professional impression on every stakeholder in the room.
            </p>
            <p className="chapter-label" data-reveal="">Sub-events · tap to explore</p>
            <div className="chips" data-reveal="">
              <button type="button" className="chip" data-sub={"corporate|Conference & Seminar"}>
                {"Conference & Seminar"}
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="corporate|Team Building">
                Team Building
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="corporate|Award Ceremony">
                Award Ceremony
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="corporate|Product Launch">
                Product Launch
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="corporate|Executive Retreats">
                Executive Retreats
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
            </div>
            <p className="chapter-label" data-reveal="">Corporate services</p>
            <ol className="svc-cols" data-reveal="">
              <li><span>01</span>{"Customized Event Design & Venue Selection"}</li>
              <li><span>02</span>{"Budget & Scheduling of the Event"}</li>
              <li><span>03</span>{"Live Show, Sound System & Live Streaming"}</li>
              <li><span>04</span>{"Logistics & Transportation"}</li>
              <li><span>05</span>{"Event Safety & Security"}</li>
              <li><span>06</span>{"Photography & Cinematography"}</li>
              <li><span>07</span>{"Photobooth & Decoration"}</li>
              <li><span>08</span>{"Food & Beverage Coordination"}</li>
              <li><span>09</span>RSVP Management</li>
              <li><span>10</span>Post-Event Analytics</li>
            </ol>
            <div className="chapter-actions" data-reveal="">
              <a href="contact.html?event=Corporate%20Event" className="btn btn-brand" data-magnetic="">
                <span>Book a Call</span>
                <i className="btn-arrow" />
              </a>
              {" "}
              <a href="gallery.html" className="btn btn-ghost" data-magnetic=""><span>See the Gallery</span></a>
            </div>
          </div>
        </div>
      </section>
      <section className="chapter" id="festive" style={{ "--accent": "#f2a65a" }}>
        <div className="container chapter-grid">
          <div className="chapter-media-col">
            <figure className="media chapter-media frame" data-reveal="media">
              <img src="assets/img/catalogue/festive-kites.webp" alt="Festive event by Memorica" loading="lazy" />
            </figure>
            <figure className="media chapter-media-sub" data-reveal="scale" style={{ "--d": ".3s" }}>
              <img src="assets/img/holud/group-hearts.webp" alt="" loading="lazy" />
            </figure>
          </div>
          <div className="chapter-body">
            <div className="chapter-piece-row" data-reveal="">
              <span className="chapter-piece" aria-hidden="true">♗︎</span>
              <p className="chapter-kicker">No. 03 · Chapter 03 of Eight<b>Bishop — The Celebration of Colors</b></p>
            </div>
            <h2 data-split="">Festive</h2>
            <p className="tagline" data-reveal="">“Celebrations that inspire joy.”</p>
            <p className="desc" data-reveal="">
              Create memorable celebrations that bring joy and excitement. Our team crafts festive experiences — from community festivals to cultural stages — that capture the spirit of every occasion and leave guests with lasting memories.
            </p>
            <p className="chapter-label" data-reveal="">Sub-events · tap to explore</p>
            <div className="chips" data-reveal="">
              <button type="button" className="chip" data-sub="festive|Stage Show">
                Stage Show
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="festive|Cultural Event">
                Cultural Event
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="festive|Comedy Show">
                Comedy Show
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="festive|Sports Event">
                Sports Event
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
            </div>
            <p className="chapter-label" data-reveal="">Festive services</p>
            <ol className="svc-cols" data-reveal="">
              <li><span>01</span>{"Photography & Videography Coordination"}</li>
              <li><span>02</span>{"Exhibition & Product Launches"}</li>
              <li><span>03</span>Community Gatherings</li>
              <li><span>04</span>{"Theme & Concept Design"}</li>
              <li><span>05</span>{"Food & Beverage Experiences"}</li>
              <li><span>06</span>{"Corporate & Business Events"}</li>
              <li><span>07</span>{"Stage & Entertainment Production"}</li>
              <li><span>08</span>{"Cultural & Seasonal Festivals"}</li>
            </ol>
            <div className="chapter-actions" data-reveal="">
              <a href="contact.html?event=Festive%20Celebration" className="btn btn-brand" data-magnetic="">
                <span>Book a Call</span>
                <i className="btn-arrow" />
              </a>
              {" "}
              <a href="gallery.html" className="btn btn-ghost" data-magnetic=""><span>See the Gallery</span></a>
            </div>
          </div>
        </div>
      </section>
      <section className="chapter flip" id="academic" style={{ "--accent": "#a99be0" }}>
        <div className="container chapter-grid">
          <div className="chapter-media-col">
            <figure className="media chapter-media frame" data-reveal="media">
              <img src="assets/img/catalogue/academic-art.webp" alt="Academic event by Memorica" loading="lazy" />
            </figure>
            <figure className="media chapter-media-sub" data-reveal="scale" style={{ "--d": ".3s" }}>
              <img src="assets/img/academic/medal.webp" alt="" loading="lazy" />
            </figure>
          </div>
          <div className="chapter-body">
            <div className="chapter-piece-row" data-reveal="">
              <span className="chapter-piece" aria-hidden="true">♖︎</span>
              <p className="chapter-kicker">No. 04 · Chapter 04 of Eight<b>Rook — The Foundation of Growth</b></p>
            </div>
            <h2 data-split="">Academic</h2>
            <p className="tagline" data-reveal="">“Honoring achievement with elegance.”</p>
            <p className="desc" data-reveal="">
              From graduation ceremonies to assemblies and competitions, we help educational institutions celebrate milestones with dignity and style. Every programme is managed with precision, protocol and professionalism.
            </p>
            <p className="chapter-label" data-reveal="">Sub-events · tap to explore</p>
            <div className="chips" data-reveal="">
              <button type="button" className="chip" data-sub="academic|Graduation Ceremony">
                Graduation Ceremony
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="academic|Convocation">
                Convocation
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub={"academic|Science & Cultural Fair"}>
                {"Science & Cultural Fair"}
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="academic|Sports Meet">
                Sports Meet
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
            </div>
            <p className="chapter-label" data-reveal="">Academic services</p>
            <ol className="svc-cols" data-reveal="">
              <li><span>01</span>{"Award & Recognition Ceremony Management"}</li>
              <li><span>02</span>{"Event Registration & Check-in Management"}</li>
              <li><span>03</span>Certificate Distribution Coordination</li>
              <li><span>04</span>{"Photography & Videography"}</li>
              <li><span>05</span>{"Guest & VIP Hospitality"}</li>
              <li><span>06</span>{"Stage & Venue Design"}</li>
              <li><span>07</span>{"Protocol & Event Coordination"}</li>
              <li><span>08</span>Academic Procession Management</li>
            </ol>
            <div className="chapter-actions" data-reveal="">
              <a href="contact.html?event=Academic%20Event" className="btn btn-brand" data-magnetic="">
                <span>Book a Call</span>
                <i className="btn-arrow" />
              </a>
              {" "}
              <a href="gallery.html" className="btn btn-ghost" data-magnetic=""><span>See the Gallery</span></a>
            </div>
          </div>
        </div>
      </section>
      <section className="chapter" id="charity" style={{ "--accent": "#e07fa6" }}>
        <div className="container chapter-grid">
          <div className="chapter-media-col">
            <figure className="media chapter-media frame" data-reveal="media">
              <img src="assets/img/catalogue/charity.webp" alt="Charity event by Memorica" loading="lazy" />
            </figure>
          </div>
          <div className="chapter-body">
            <div className="chapter-piece-row" data-reveal="">
              <span className="chapter-piece" aria-hidden="true">♕︎</span>
              <p className="chapter-kicker">No. 05 · Chapter 05 of Eight<b>Queen — The Move of Compassion</b></p>
            </div>
            <h2 data-split="">Charity</h2>
            <p className="tagline" data-reveal="">“Events that touch hearts.”</p>
            <p className="desc" data-reveal="">
              We help nonprofits and organisations host impactful charity events that inspire giving and create lasting community connections. Every detail is handled with care, so the cause stays at the centre.
            </p>
            <p className="chapter-label" data-reveal="">Sub-events · tap to explore</p>
            <div className="chips" data-reveal="">
              <button type="button" className="chip" data-sub="charity|Fundraising Gala">
                Fundraising Gala
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="charity|Charity Auction">
                Charity Auction
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="charity|Donation Drive">
                Donation Drive
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="charity|Awareness Campaign">
                Awareness Campaign
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
            </div>
            <p className="chapter-label" data-reveal="">Charity services</p>
            <ol className="svc-cols" data-reveal="">
              <li><span>01</span>Theme-Based Event Design</li>
              <li><span>02</span>{"Donor & Guest Management"}</li>
              <li><span>03</span>Sponsorship Coordination</li>
              <li><span>04</span>{"Stage Production & Branding"}</li>
              <li><span>05</span>{"Media & Public Relations Support"}</li>
              <li><span>06</span>{"Volunteer & Team Management"}</li>
              <li><span>07</span>{"Event Logistics & Operations"}</li>
              <li><span>08</span>{"Invitation & RSVP Management"}</li>
            </ol>
            <div className="chapter-actions" data-reveal="">
              <a href="contact.html?event=Charity%20Event" className="btn btn-brand" data-magnetic="">
                <span>Book a Call</span>
                <i className="btn-arrow" />
              </a>
              {" "}
              <a href="gallery.html" className="btn btn-ghost" data-magnetic=""><span>See the Gallery</span></a>
            </div>
          </div>
        </div>
      </section>
      <section className="chapter flip" id="government" style={{ "--accent": "#d4ae6e" }}>
        <div className="container chapter-grid">
          <div className="chapter-media-col">
            <figure className="media chapter-media frame" data-reveal="media">
              <img src="assets/img/catalogue/government.webp" alt="Government event by Memorica" loading="lazy" />
            </figure>
          </div>
          <div className="chapter-body">
            <div className="chapter-piece-row" data-reveal="">
              <span className="chapter-piece" aria-hidden="true">♔︎</span>
              <p className="chapter-kicker">No. 06 · Chapter 06 of Eight<b>King — The Seat of Authority</b></p>
            </div>
            <h2 data-split="">Government</h2>
            <p className="tagline" data-reveal="">“Ceremonial precision for every occasion.”</p>
            <p className="desc" data-reveal="">
              Professional management of government events, with protocol, security and logistics handled with the utmost precision. We bring dignity and excellence to every state and public occasion.
            </p>
            <p className="chapter-label" data-reveal="">Sub-events · tap to explore</p>
            <div className="chips" data-reveal="">
              <button type="button" className="chip" data-sub="government|State Ceremony">
                State Ceremony
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="government|Public Forum">
                Public Forum
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="government|National Day Celebration">
                National Day Celebration
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="government|Policy Launch">
                Policy Launch
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
            </div>
            <p className="chapter-label" data-reveal="">Government services</p>
            <ol className="svc-cols" data-reveal="">
              <li><span>01</span>{"Protocol & VIP Management"}</li>
              <li><span>02</span>Security Coordination</li>
              <li><span>03</span>{"Stage & Venue Production"}</li>
              <li><span>04</span>{"Media & Press Coordination"}</li>
              <li><span>05</span>{"Registration & Crowd Management"}</li>
              <li><span>06</span>{"Audio-Visual & Technical Support"}</li>
              <li><span>07</span>{"Government Branding & Communication"}</li>
              <li><span>08</span>End-to-End Event Operations</li>
            </ol>
            <div className="chapter-actions" data-reveal="">
              <a href="contact.html?event=Government%20Event" className="btn btn-brand" data-magnetic="">
                <span>Book a Call</span>
                <i className="btn-arrow" />
              </a>
              {" "}
              <a href="gallery.html" className="btn btn-ghost" data-magnetic=""><span>See the Gallery</span></a>
            </div>
          </div>
        </div>
      </section>
      <section className="chapter" id="private" style={{ "--accent": "#ef8566" }}>
        <div className="container chapter-grid">
          <div className="chapter-media-col">
            <figure className="media chapter-media frame" data-reveal="media">
              <img src="assets/img/birthday/blue-door.webp" alt="Private event by Memorica" loading="lazy" />
            </figure>
            <figure className="media chapter-media-sub" data-reveal="scale" style={{ "--d": ".3s" }}>
              <img src="assets/img/birthday/cake.webp" alt="" loading="lazy" />
            </figure>
          </div>
          <div className="chapter-body">
            <div className="chapter-piece-row" data-reveal="">
              <span className="chapter-piece" aria-hidden="true">♗︎</span>
              <p className="chapter-kicker">No. 07 · Chapter 07 of Eight<b>Bishop — The Personal Masterpiece</b></p>
            </div>
            <h2 data-split="">Private</h2>
            <p className="tagline" data-reveal="">“Intimate moments, perfectly crafted.”</p>
            <p className="desc" data-reveal="">
              Your personal milestones deserve unforgettable celebrations. We bring your vision to life with personal touches — from a first birthday to a surprise proposal — that make every moment uniquely special.
            </p>
            <p className="chapter-label" data-reveal="">Sub-events · tap to explore</p>
            <div className="chips" data-reveal="">
              <button type="button" className="chip" data-sub="private|Birthday Party">
                Birthday Party
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="private|Anniversary">
                Anniversary
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="private|Family Reunion">
                Family Reunion
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="private|Baby Shower">
                Baby Shower
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
            </div>
            <p className="chapter-label" data-reveal="">Private services</p>
            <ol className="svc-cols" data-reveal="">
              <li><span>01</span>{"Theme Concept & Decoration"}</li>
              <li><span>02</span>{"Stage & Backdrop Design"}</li>
              <li><span>03</span>Entertainment Coordination</li>
              <li><span>04</span>{"Photography & Videography"}</li>
              <li><span>05</span>Guest Management</li>
              <li><span>06</span>{"Floral & Lighting Arrangements"}</li>
              <li><span>07</span>{"Invitation & RSVP Management"}</li>
              <li><span>08</span>{"Food & Beverage Coordination"}</li>
            </ol>
            <div className="chapter-actions" data-reveal="">
              <a href="contact.html?event=Private%20Event" className="btn btn-brand" data-magnetic="">
                <span>Book a Call</span>
                <i className="btn-arrow" />
              </a>
              {" "}
              <a href="gallery.html" className="btn btn-ghost" data-magnetic=""><span>See the Gallery</span></a>
            </div>
          </div>
        </div>
      </section>
      <section className="chapter flip" id="virtual" style={{ "--accent": "#4fc6c8" }}>
        <div className="container chapter-grid">
          <div className="chapter-media-col">
            <figure className="media chapter-media frame" data-reveal="media">
              <img src="assets/img/catalogue/virtual.webp" alt="Virtual event by Memorica" loading="lazy" />
            </figure>
          </div>
          <div className="chapter-body">
            <div className="chapter-piece-row" data-reveal="">
              <span className="chapter-piece" aria-hidden="true">♘︎</span>
              <p className="chapter-kicker">No. 08 · Chapter 08 of Eight<b>Knight — The Future Move</b></p>
            </div>
            <h2 data-split="">Virtual</h2>
            <p className="tagline" data-reveal="">“World-class events, beyond borders.”</p>
            <p className="desc" data-reveal="">
              Bridge the physical divide with seamless virtual and hybrid experiences. We handle every technical aspect so your online event is as engaging and professional as an in-person gathering.
            </p>
            <p className="chapter-label" data-reveal="">Sub-events · tap to explore</p>
            <div className="chips" data-reveal="">
              <button type="button" className="chip" data-sub="virtual|Webinar">
                Webinar
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="virtual|Online Concert">
                Online Concert
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="virtual|Virtual Conference">
                Virtual Conference
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {" "}
              <button type="button" className="chip" data-sub="virtual|Hybrid Event">
                Hybrid Event
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
            </div>
            <p className="chapter-label" data-reveal="">Virtual services</p>
            <ol className="svc-cols" data-reveal="">
              <li><span>01</span>End-to-End Event Coordination</li>
              <li><span>02</span>{"Speaker & Session Management"}</li>
              <li><span>03</span>Attendee Registration System</li>
              <li><span>04</span>Live Technical Support</li>
              <li><span>05</span>{"Event Analytics & Reporting"}</li>
              <li><span>06</span>{"Agenda & Program Management"}</li>
              <li><span>07</span>{"Exhibition & Networking Area Management"}</li>
              <li><span>08</span>{"Post-Event Feedback & Follow-up"}</li>
            </ol>
            <div className="chapter-actions" data-reveal="">
              <a href="contact.html?event=Virtual%20Event" className="btn btn-brand" data-magnetic="">
                <span>Book a Call</span>
                <i className="btn-arrow" />
              </a>
              {" "}
              <a href="gallery.html" className="btn btn-ghost" data-magnetic=""><span>See the Gallery</span></a>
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
    <div className="drawer" data-drawer="" aria-hidden="true">
      <div className="drawer-backdrop" data-drawer-close="" />
      <aside className="drawer-panel" role="dialog" aria-modal="true" aria-label="Sub-event details">
        <button className="drawer-close" type="button" data-drawer-close="" aria-label="Close">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.4">
            <path d="M5 5l14 14M19 5L5 19" />
          </svg>
        </button>
        <figure className="media drawer-media"><img data-d-img="" src="assets/img/wedding/couple-stage.webp" alt="" /></figure>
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
    <script type="application/json" id="sub-events" dangerouslySetInnerHTML={{ __html: "{\"wedding\": {\"accent\": \"#e8939b\", \"type\": \"Wedding\", \"img\": \"assets/img/wedding/couple-stage.webp\", \"label\": \"Chapter 01 · Wedding\", \"subs\": {\"Engagement\": {\"img\": \"assets/img/wedding/couple-sofa.webp\", \"desc\": \"The first official “yes” deserves a setting to match. We design intimate or grand engagement evenings — décor, ring ceremony staging, music and photography.\", \"points\": [\"Ring ceremony staging & backdrop\", \"Guest list, invitations & seating\", \"Photography, videography & reels\", \"Catering and dessert table\"]}, \"Mehendi\": {\"img\": \"assets/img/holud/mehendi.webp\", \"desc\": \"Colour, music and henna. We bring in trusted mehendi artists and build a vibrant, photo-ready setting for the bride and her circle.\", \"points\": [\"Professional mehendi artists\", \"Floral & fabric décor, swings and seating\", \"Dance performances & live music\", \"Snacks, mocktails and favours\"]}, \"Haldi Night\": {\"img\": \"assets/img/holud/bride-duo.webp\", \"desc\": \"The Gaye Holud is pure joy — marigolds, turmeric and laughter. We design the stage, the rituals tray, the food art and the flow of the night.\", \"points\": [\"Marigold stage & backdrop design\", \"Holud tray, kula and ritual setup\", \"Carved fruit & food presentation\", \"Dance, music & guest coordination\"]}, \"Wedding Ceremony\": {\"img\": \"assets/img/wedding/signing.webp\", \"desc\": \"The main event, run to the minute. From venue and décor to rituals, makeup and guest care, our team manages the day so nothing is left to chance.\", \"points\": [\"Venue selection & stage décor\", \"Bridal coordination & makeup artists\", \"Ritual and timeline management\", \"Photography & cinematography\"]}, \"Reception\": {\"img\": \"assets/img/wedding/couple-stage-wide.webp\", \"desc\": \"An elegant celebration to welcome the couple. We handle the hall, the stage, the menu, the lighting and every guest at the door.\", \"points\": [\"Hall setup, lighting & sound\", \"Menu design & catering management\", \"Guest reception & seating\", \"Thank-you notes & return gifts\"]}, \"Honeymoon Planning\": {\"img\": \"assets/img/wedding/field.webp\", \"desc\": \"After the celebrations, the escape. We plan travel, stays and surprises so the newlyweds can simply begin their story.\", \"points\": [\"Destination & stay planning\", \"Transportation & rent-a-car\", \"Couple photoshoot on location\", \"Special surprises & arrangements\"]}}}, \"corporate\": {\"accent\": \"#7fa8d9\", \"type\": \"Corporate Event\", \"img\": \"assets/img/academic/panel.webp\", \"label\": \"Chapter 02 · Corporate\", \"subs\": {\"Conference & Seminar\": {\"img\": \"assets/img/academic/assembly.webp\", \"desc\": \"Programmes that run on time and look the part — registration, staging, sound and live streaming handled end to end.\", \"points\": [\"Venue, stage & branding\", \"Registration & delegate management\", \"Sound, screens & live streaming\", \"Speaker and session coordination\"]}, \"Team Building\": {\"img\": \"assets/img/catalogue/opening-team.webp\", \"desc\": \"Activities that actually bring people together — planned around your team, your goals and your culture.\", \"points\": [\"Custom activities & facilitation\", \"Venue, travel & logistics\", \"Food & refreshments\", \"Photo and video coverage\"]}, \"Award Ceremony\": {\"img\": \"assets/img/academic/award.webp\", \"desc\": \"Recognition with a sense of occasion: polished staging, choreographed award flow and media-ready moments.\", \"points\": [\"Stage design & award flow\", \"Trophies, certificates & protocol\", \"Hosts, performers & entertainment\", \"Photography & highlight film\"]}, \"Product Launch\": {\"img\": \"assets/img/brand/handover.webp\", \"desc\": \"Launch moments built to be seen and shared — on the floor and across social media.\", \"points\": [\"Concept, theme & brand décor\", \"Press, influencer & guest invites\", \"Live content & social coverage\", \"Crowd and flow management\"]}, \"Executive Retreats\": {\"img\": \"assets/img/academic/panel.webp\", \"desc\": \"Focused, comfortable retreats for leadership teams, with every detail arranged discreetly.\", \"points\": [\"Venue & accommodation\", \"Agenda & session planning\", \"Transport & hospitality\", \"Evening experiences\"]}}}, \"festive\": {\"accent\": \"#f2a65a\", \"type\": \"Festive Celebration\", \"img\": \"assets/img/catalogue/festive-kites.webp\", \"label\": \"Chapter 03 · Festive\", \"subs\": {\"Stage Show\": {\"img\": \"assets/img/catalogue/festive-kites.webp\", \"desc\": \"Big-stage energy with professional production — lighting, sound, line-ups and showtime management.\", \"points\": [\"Stage & lighting production\", \"Artist & performer management\", \"Sound engineering\", \"Run-of-show & backstage control\"]}, \"Cultural Event\": {\"img\": \"assets/img/holud/group-hearts.webp\", \"desc\": \"Celebrations rooted in tradition, designed with care for every ritual, colour and community.\", \"points\": [\"Theme & concept design\", \"Traditional décor & arrangements\", \"Performances & programme flow\", \"Food & community hospitality\"]}, \"Comedy Show\": {\"img\": \"assets/img/catalogue/festive-kites.webp\", \"desc\": \"An evening of laughter, staged right — intimate seating, crisp sound and smooth hosting.\", \"points\": [\"Venue & seating layout\", \"Artist booking & hospitality\", \"Ticketing and entry\", \"Sound & lighting\"]}, \"Sports Event\": {\"img\": \"assets/img/catalogue/festive-kites.webp\", \"desc\": \"Tournaments and sports days organised with clear schedules, safe grounds and a festival feel.\", \"points\": [\"Fixtures & scheduling\", \"Ground setup & safety\", \"Medals, trophies & ceremonies\", \"Live commentary & coverage\"]}}}, \"academic\": {\"accent\": \"#a99be0\", \"type\": \"Academic Event\", \"img\": \"assets/img/catalogue/academic-art.webp\", \"label\": \"Chapter 04 · Academic\", \"subs\": {\"Graduation Ceremony\": {\"img\": \"assets/img/academic/group.webp\", \"desc\": \"A proud day for students and families, staged with dignity and run to the minute.\", \"points\": [\"Stage & venue design\", \"Procession & seating plan\", \"Guest & VIP hospitality\", \"Photography & videography\"]}, \"Convocation\": {\"img\": \"assets/img/academic/award-2.webp\", \"desc\": \"Formal convocations with full protocol — registration, certificates and the academic procession.\", \"points\": [\"Registration & check-in\", \"Certificate distribution\", \"Academic procession management\", \"Protocol & coordination\"]}, \"Science & Cultural Fair\": {\"img\": \"assets/img/catalogue/academic-art.webp\", \"desc\": \"Exhibitions, competitions and showcases that let young talent shine.\", \"points\": [\"Stall & exhibition layout\", \"Competition & judging flow\", \"Awards & recognition\", \"Promotion & documentation\"]}, \"Sports Meet\": {\"img\": \"assets/img/academic/medal.webp\", \"desc\": \"Annual sports days organised safely and smoothly, from opening march to prize giving.\", \"points\": [\"Event schedule & tracks\", \"Equipment & ground setup\", \"Medals & prize ceremony\", \"Safety & first aid\"]}}}, \"charity\": {\"accent\": \"#e07fa6\", \"type\": \"Charity Event\", \"img\": \"assets/img/catalogue/charity.webp\", \"label\": \"Chapter 05 · Charity\", \"subs\": {\"Fundraising Gala\": {\"img\": \"assets/img/catalogue/charity.webp\", \"desc\": \"An elegant evening with a purpose — designed to move guests and maximise support.\", \"points\": [\"Theme-based event design\", \"Donor & guest management\", \"Stage production & branding\", \"Media & PR support\"]}, \"Charity Auction\": {\"img\": \"assets/img/catalogue/charity.webp\", \"desc\": \"Well-run auctions with clear flow, engaging hosting and transparent handling.\", \"points\": [\"Auction catalogue & flow\", \"Registration & bidding setup\", \"Sponsorship coordination\", \"Post-event reporting\"]}, \"Donation Drive\": {\"img\": \"assets/img/catalogue/charity.webp\", \"desc\": \"On-the-ground drives organised with volunteers, logistics and dignity for every recipient.\", \"points\": [\"Volunteer & team management\", \"Collection & distribution logistics\", \"Awareness materials\", \"Photo documentation\"]}, \"Awareness Campaign\": {\"img\": \"assets/img/catalogue/charity.webp\", \"desc\": \"Campaigns that combine on-ground activation with social media reach.\", \"points\": [\"Campaign concept & messaging\", \"On-ground activation\", \"Social media promotion\", \"Impact reporting\"]}}}, \"government\": {\"accent\": \"#d4ae6e\", \"type\": \"Government Event\", \"img\": \"assets/img/catalogue/government.webp\", \"label\": \"Chapter 06 · Government\", \"subs\": {\"State Ceremony\": {\"img\": \"assets/img/catalogue/government.webp\", \"desc\": \"Formal ceremonies run with exact protocol, seating and security coordination.\", \"points\": [\"Protocol & VIP management\", \"Security coordination\", \"Stage & venue production\", \"Media & press coordination\"]}, \"Public Forum\": {\"img\": \"assets/img/catalogue/government.webp\", \"desc\": \"Open forums organised for order, accessibility and clear communication.\", \"points\": [\"Registration & crowd management\", \"Audio-visual & technical support\", \"Moderation & programme flow\", \"Documentation\"]}, \"National Day Celebration\": {\"img\": \"assets/img/catalogue/government.webp\", \"desc\": \"Celebrations of national pride with ceremony, culture and large-crowd management.\", \"points\": [\"Ceremony design & flow\", \"Cultural programme\", \"Crowd & safety management\", \"Branding & decoration\"]}, \"Policy Launch\": {\"img\": \"assets/img/catalogue/government.webp\", \"desc\": \"Launch events that communicate clearly to press, partners and the public.\", \"points\": [\"Government branding & communication\", \"Press briefing setup\", \"Guest & dignitary management\", \"Live streaming\"]}}}, \"private\": {\"accent\": \"#ef8566\", \"type\": \"Private Event\", \"img\": \"assets/img/birthday/blue-door.webp\", \"label\": \"Chapter 07 · Private\", \"subs\": {\"Birthday Party\": {\"img\": \"assets/img/birthday/cake.webp\", \"desc\": \"From first birthdays to milestone parties: themed backdrops, cakes, balloons and memories captured beautifully.\", \"points\": [\"Theme concept & balloon décor\", \"Stage & backdrop design\", \"Cake, food & beverage\", \"Photography & videography\"]}, \"Anniversary\": {\"img\": \"assets/img/wedding/feeding.webp\", \"desc\": \"Celebrate the years together — intimate dinners, surprise setups or a full renewal of vows.\", \"points\": [\"Surprise & venue setup\", \"Floral & lighting arrangements\", \"Music & entertainment\", \"Couple photoshoot\"]}, \"Family Reunion\": {\"img\": \"assets/img/holud/aroni-family.webp\", \"desc\": \"Bring generations together with a relaxed, well-run gathering everyone will talk about.\", \"points\": [\"Venue & seating\", \"Food & catering\", \"Activities for all ages\", \"Group photography\"]}, \"Baby Shower\": {\"img\": \"assets/img/birthday/crawl.webp\", \"desc\": \"Soft, joyful celebrations for the parents-to-be, designed down to the last detail.\", \"points\": [\"Theme & décor\", \"Games & entertainment\", \"Invitations & RSVP\", \"Desserts & favours\"]}}}, \"virtual\": {\"accent\": \"#4fc6c8\", \"type\": \"Virtual Event\", \"img\": \"assets/img/catalogue/virtual.webp\", \"label\": \"Chapter 08 · Virtual\", \"subs\": {\"Webinar\": {\"img\": \"assets/img/catalogue/virtual.webp\", \"desc\": \"Polished webinars with rehearsed speakers, clean visuals and reliable streaming.\", \"points\": [\"Platform setup & registration\", \"Speaker & session management\", \"Live technical support\", \"Recording & analytics\"]}, \"Online Concert\": {\"img\": \"assets/img/catalogue/virtual.webp\", \"desc\": \"Live performances streamed with broadcast-quality sound and visuals.\", \"points\": [\"Multi-camera production\", \"Audio mixing & streaming\", \"Ticketing & access\", \"Audience engagement\"]}, \"Virtual Conference\": {\"img\": \"assets/img/catalogue/virtual.webp\", \"desc\": \"Multi-session conferences with agendas, breakout rooms and networking.\", \"points\": [\"Agenda & programme management\", \"Attendee registration system\", \"Exhibition & networking areas\", \"Post-event feedback\"]}, \"Hybrid Event\": {\"img\": \"assets/img/catalogue/virtual.webp\", \"desc\": \"The best of both — a live venue and a global online audience, perfectly in sync.\", \"points\": [\"Venue + streaming integration\", \"On-site & remote moderation\", \"Interactive Q&A and polls\", \"Event analytics & reporting\"]}}}}" }} />
    </>
  );
}
