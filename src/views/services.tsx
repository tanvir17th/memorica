/**
 * Page content: services.html
 * Ported from legacy/services.html by scripts/legacy-to-jsx.ts (Sprint 2). Markup must stay identical
 * to the legacy site; the parity tests in tests/e2e compare them.
 */
export default function ServicesView() {
  return (
    <>
    <main id="main">
      <section className="page-hero short">
        <div className="page-hero-media" aria-hidden="true">
          <img src="assets/img/academic/assembly.webp" srcSet="assets/img/academic/assembly.webp 1600w, assets/img/xl/hero-assembly.webp 2560w" sizes="100vw" alt="" fetchPriority="high" />
        </div>
        <div className="container page-hero-content">
          <p className="crumb" data-reveal=""><a href="index.html">Home</a><span>/</span>Services</p>
          <p className="eyebrow" data-reveal="">Our Services · Services We Provide</p>
          <div className="page-hero-row">
            <h1 className="display-xxl" data-split="">{"Two disciplines. "}<em>One creative studio.</em></h1>
            <p className="lede" data-reveal="">
              Twenty-two services across two key areas. Pick the one you need — or combine both, so your event is planned beautifully and seen by everyone who should see it.
            </p>
          </div>
        </div>
      </section>
      <section className="section-tight" style={{ "paddingTop": "0" }}>
        <div className="container switch" data-stagger=".12">
          <a href="#social" className="switch-btn" data-reveal="" data-cursor="Open">
            <img src="assets/img/brand/bag.webp" alt="" loading="lazy" />
            <div className="switch-top">
              <span>Option 01</span>
              <i>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.4">
                  <path d="M7 7h10v10M7 17L17 7" />
                </svg>
              </i>
            </div>
            <div>
              <h2>Social Media Marketing</h2>
              <p>
                {"A dedicated creative and growth team for your brand’s digital presence. "}
                <span className="switch-count">10 services</span>
              </p>
            </div>
          </a>
          {" "}
          <a href="#events" className="switch-btn" data-reveal="" data-cursor="Open">
            <img src="assets/img/wedding/couple-stage-wide.webp" alt="" loading="lazy" />
            <div className="switch-top">
              <span>Option 02</span>
              <i>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.4">
                  <path d="M7 7h10v10M7 17L17 7" />
                </svg>
              </i>
            </div>
            <div>
              <h2>{"Event Planning & Management"}</h2>
              <p>
                {"From the first idea to the final farewell — every detail, one team. "}
                <span className="switch-count">12 services</span>
              </p>
            </div>
          </a>
        </div>
      </section>
      <section className="svc-section" id="social">
        <div className="container">
          <div className="svc-intro">
            <div>
              <p className="eyebrow" data-reveal="">Option 01 · Social Media Marketing</p>
              <h2 className="display-xl" data-split="" style={{ "margin": "22px 0 24px" }}>{"Build a "}<em>stronger brand.</em></h2>
              <p className="lede" data-reveal="">
                A dedicated creative and growth team for your brand’s digital presence — strategy, content, design, video, community and paid growth, measured every month.
              </p>
              <div className="chapter-actions" data-reveal="">
                <a href="contact.html?event=Social%20Media%20Marketing" className="btn btn-brand" data-magnetic="">
                  <span>Book a Call</span>
                  <i className="btn-arrow" />
                </a>
              </div>
            </div>
            <figure className="media frame" data-reveal="media">
              <img src="assets/img/brand/cannon.webp" alt="Product photography for a retail brand" loading="lazy" />
            </figure>
          </div>
          <div className="svc-rows" data-accordion="" data-preview-group="">
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/brand/racks.webp">
                <span className="num">01</span>
                <span className="svc-title">Social Media Strategy</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>
                      A clear, data-led roadmap for your brand — audience, positioning, platforms, content pillars and a posting calendar that builds real momentum.
                    </p>
                    <ul>
                      <li>{"Audience & competitor research"}</li>
                      <li>{"Platform & content-pillar planning"}</li>
                      <li>Monthly content calendar</li>
                      <li>Brand voice guidelines</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/brand/cannon.webp">
                <span className="num">02</span>
                <span className="svc-title">Content Creation</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>Scroll-stopping photos, reels and copy, produced by the same team that captures our events.</p>
                    <ul>
                      <li>{"Product & lifestyle photography"}</li>
                      <li>{"Reels & short-form video"}</li>
                      <li>{"Captions & copywriting"}</li>
                      <li>Event coverage content</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/academic/banner.webp">
                <span className="num">03</span>
                <span className="svc-title">{"Graphic Design & Video Production"}</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>On-brand visuals and films — post designs, campaign creatives, advertisements, documentaries and event films.</p>
                    <ul>
                      <li>{"Social post & campaign design"}</li>
                      <li>{"Promo & advertisement videos"}</li>
                      <li>{"Documentaries & event films"}</li>
                      <li>{"Motion graphics & editing"}</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/brand/shoes.webp">
                <span className="num">04</span>
                <span className="svc-title">Page Management</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>We run your Facebook and Instagram pages day to day — publishing, optimising and keeping everything consistent.</p>
                    <ul>
                      <li>{"Scheduling & publishing"}</li>
                      <li>{"Profile & page optimisation"}</li>
                      <li>{"Highlights, covers & bios"}</li>
                      <li>Monthly content review</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/brand/joy.webp">
                <span className="num">05</span>
                <span className="svc-title">Community Management</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>Every comment, message and review answered in your brand’s voice — turning followers into loyal customers.</p>
                    <ul>
                      <li>{"Inbox & comment moderation"}</li>
                      <li>{"Review & reputation care"}</li>
                      <li>Community engagement</li>
                      <li>{"FAQ & escalation handling"}</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/brand/shoppers.webp">
                <span className="num">06</span>
                <span className="svc-title">Paid Advertising</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>Targeted ad campaigns that put your budget where it converts.</p>
                    <ul>
                      <li>{"Campaign setup & targeting"}</li>
                      <li>{"Ad creative & copy testing"}</li>
                      <li>Budget optimisation</li>
                      <li>Retargeting funnels</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/brand/handover.webp">
                <span className="num">07</span>
                <span className="svc-title">Lead Generation</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>Campaigns and funnels built to bring in real enquiries — not just likes.</p>
                    <ul>
                      <li>{"Lead forms & landing flows"}</li>
                      <li>{"Offer & funnel design"}</li>
                      <li>Organised lead lists</li>
                      <li>Follow-up journeys</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/brand/crowd.webp">
                <span className="num">08</span>
                <span className="svc-title">Brand Promotion Campaigns</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>Launches, seasonal pushes and on-ground + online campaigns that make your brand impossible to miss.</p>
                    <ul>
                      <li>{"Campaign concept & big idea"}</li>
                      <li>{"Launch events & activations"}</li>
                      <li>Cross-platform rollout</li>
                      <li>{"Partnerships & sponsorships"}</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/academic/panel.webp">
                <span className="num">09</span>
                <span className="svc-title">{"Performance Analytics & Reporting"}</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>Clear monthly reports that show what worked, what didn’t, and what we’ll do next.</p>
                    <ul>
                      <li>{"Reach, engagement & growth tracking"}</li>
                      <li>{"Ad performance & ROI"}</li>
                      <li>{"Insights & recommendations"}</li>
                      <li>Monthly review meetings</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/holud/aroni-purple.webp">
                <span className="num">10</span>
                <span className="svc-title">Influencer Marketing</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>The right voices for your brand — matched, briefed and managed end to end.</p>
                    <ul>
                      <li>{"Influencer discovery & matching"}</li>
                      <li>{"Briefs & content approval"}</li>
                      <li>Campaign coordination</li>
                      <li>Results tracking</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="svc-section" id="events" style={{ "background": "var(--ink-2)" }}>
        <div className="container">
          <div className="svc-intro">
            <div>
              <p className="eyebrow" data-reveal="">{"Option 02 · Event Planning & Management"}</p>
              <h2 className="display-xl" data-split="" style={{ "margin": "22px 0 24px" }}>{"Create a "}<em>memorable event.</em></h2>
              <p className="lede" data-reveal="">
                Twelve services that cover every stage of an event, from strategy and décor to safety and the post-event report. Use one, or hand us the whole thing.
              </p>
              <div className="chapter-actions" data-reveal="">
                <a href="contact.html" className="btn btn-brand" data-magnetic=""><span>Book a Call</span><i className="btn-arrow" /></a>
                {" "}
                <a href="events.html" className="btn btn-ghost" data-magnetic=""><span>Events we cover</span></a>
              </div>
            </div>
            <figure className="media frame" data-reveal="media">
              <img src="assets/img/wedding/couple-sofa.webp" alt="A wedding planned by Memorica" loading="lazy" />
            </figure>
          </div>
          <div className="svc-rows" data-accordion="" data-preview-group="">
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/holud/stage.webp">
                <span className="num">01</span>
                <span className="svc-title">{"Event Planning & Strategy"}</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>
                      A well-planned event is a successful event. Every aspect is organised from concept to execution, leaving nothing to chance.
                    </p>
                    <ul>
                      <li>{"Concept development & theme creation"}</li>
                      <li>{"Event objectives & goals setting"}</li>
                      <li>{"Budget planning & management"}</li>
                      <li>{"Timeline creation & scheduling"}</li>
                      <li>{"Venue sourcing & booking"}</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/wedding/couple-stage-wide.webp">
                <span className="num">02</span>
                <span className="svc-title">{"Design & Décor"}</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>Transform any venue into a breathtaking experience that reflects your theme and leaves guests in awe.</p>
                    <ul>
                      <li>{"Event design & theme décor"}</li>
                      <li>{"Venue layout & seating arrangements"}</li>
                      <li>{"Floral arrangements, lighting & ambiance"}</li>
                      <li>{"Stage setup & custom displays"}</li>
                      <li>{"Branding materials, banners & signboards"}</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/holud/fruit.webp">
                <span className="num">03</span>
                <span className="svc-title">Vendor Management</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>We coordinate with the best vendors in the region for seamless collaboration and top-quality delivery.</p>
                    <ul>
                      <li>{"Caterers, decorators & photographers"}</li>
                      <li>{"AV & technical setup providers"}</li>
                      <li>{"Transportation & logistics crew"}</li>
                      <li>Rentals — furniture, tent, linen, vehicles</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/holud/group-hearts.webp">
                <span className="num">04</span>
                <span className="svc-title">{"Guest & Audience Management"}</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>Every guest welcomed, seated and looked after — from the first RSVP to the final farewell.</p>
                    <ul>
                      <li>RSVP tracking</li>
                      <li>Seating arrangements</li>
                      <li>Crowd management</li>
                      <li>{"VIP hospitality & on-site coordination"}</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/holud/canopy.webp">
                <span className="num">05</span>
                <span className="svc-title">{"Entertainment & Activities"}</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>Moments that keep the energy right, curated for your crowd.</p>
                    <ul>
                      <li>{"Live bands, DJs & performers"}</li>
                      <li>Photo booths</li>
                      <li>{"Interactive games & team-building"}</li>
                      <li>Custom entertainment packages</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/academic/banner.webp">
                <span className="num">06</span>
                <span className="svc-title">{"Marketing & Promotion"}</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>Get the right people to your event — and get the event seen long after.</p>
                    <ul>
                      <li>Social media campaigns</li>
                      <li>{"Email marketing & press releases"}</li>
                      <li>Event registration portals</li>
                      <li>Targeted digital promotion</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/academic/assembly.webp">
                <span className="num">07</span>
                <span className="svc-title">{"Audio-Visual & Technical Support"}</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>Sound, light and screens that simply work, with technicians on site throughout.</p>
                    <ul>
                      <li>Professional sound systems</li>
                      <li>{"Lighting rigs & LED screens"}</li>
                      <li>Streaming setup</li>
                      <li>On-site technical support</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/catalogue/festive-kites.webp">
                <span className="num">08</span>
                <span className="svc-title">{"Logistics & Operations"}</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>Everything that moves — people, equipment and timelines — coordinated precisely.</p>
                    <ul>
                      <li>Guest shuttles</li>
                      <li>Cargo logistics</li>
                      <li>Parking management</li>
                      <li>{"Transport for crew & attendees"}</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/holud/cake.webp">
                <span className="num">09</span>
                <span className="svc-title">{"Food & Beverage Coordination"}</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>Menus and presentation your guests will remember, for events of every size.</p>
                    <ul>
                      <li>{"Menu planning & catering selection"}</li>
                      <li>Dietary accommodations</li>
                      <li>Beverage management</li>
                      <li>{"Food styling & presentation"}</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/catalogue/government.webp">
                <span className="num">10</span>
                <span className="svc-title">{"Event Safety & Security"}</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>Peace of mind for hosts and guests alike.</p>
                    <ul><li>Sufficient trained manpower</li><li>Bodyguards</li><li>CCTV control</li><li>Watchman coverage</li></ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/holud/aroni-portrait.webp">
                <span className="num">11</span>
                <span className="svc-title">Exclusive Services</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>Personal touches for the people at the centre of the day.</p>
                    <ul><li>Personalised makeup artist</li><li>Dance trainer</li><li>Personal event advisor</li></ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="svc-row" data-acc-item="" data-reveal="">
              <button className="svc-row-head" type="button" data-acc-head="" aria-expanded="false" data-preview="assets/img/wedding/hands.webp">
                <span className="num">12</span>
                <span className="svc-title">Post-Event Services</span>
                <i className="faq-icon" />
              </button>
              <div className="svc-row-body">
                <div>
                  <div className="svc-row-inner">
                    <span />
                    <p>The event ends; the memory doesn’t. We wrap everything up with care.</p>
                    <ul>
                      <li>Venue teardown</li>
                      <li>Guest thank-you communications</li>
                      <li>Photography delivery</li>
                      <li>{"Event analytics & post-event report"}</li>
                    </ul>
                  </div>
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
