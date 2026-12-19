/**
 * Page content: contact.html
 * Ported from legacy/contact.html by scripts/legacy-to-jsx.ts (Sprint 2). Markup must stay identical
 * to the legacy site; the parity tests in tests/e2e compare them.
 */
export default function ContactView() {
  return (
    <>
    <main id="main">
      <section className="section" style={{ "paddingTop": "calc(var(--header-h) + clamp(60px,8vw,120px))" }}>
        <div className="container contact-grid">
          <div>
            <p className="crumb" data-reveal=""><a href="index.html">Home</a><span>/</span>Contact</p>
            <p className="eyebrow" data-reveal="" style={{ "marginTop": "26px" }}>Get in Touch</p>
            <h1 className="display-xl" data-split="" style={{ "margin": "22px 0 26px" }}>{"Let’s craft something "}<em>remarkable.</em></h1>
            <p className="lede" data-reveal="">
              Tell us about your vision, your goals and your date. We’ll get back to you within 24 hours with ideas — the first consultation is on us.
            </p>
            <div className="contact-list" data-stagger=".06">
              <a href="mailto:hello@memorica.events" data-reveal=""><span>Email</span><b>hello@memorica.events</b></a>
              {" "}
              <a href="tel:+8801761684968" data-reveal=""><span>Phone</span><b>+880 1761-684968</b></a>
              {" "}
              <a href="tel:+8801793626731" data-reveal=""><span>Phone</span><b>+880 1793-626731</b></a>
              <div data-reveal=""><span>Studio</span><b>10, RCRC Road, Courtpara,<br />Kushtia-7000, Bangladesh</b></div>
              <a href="https://www.instagram.com/memorica.events/" target="_blank" rel="noopener" data-reveal="">
                <span>Instagram</span>
                <b>@memorica.events</b>
              </a>
              {" "}
              <a href="https://www.facebook.com/profile.php?id=61573569511811" target="_blank" rel="noopener" data-reveal="">
                <span>Facebook</span>
                <b>Memorica</b>
              </a>
            </div>
            <ul className="promise" data-stagger=".06">
              <li data-reveal="">Response within 24 hours</li>
              <li data-reveal="">Free initial consultation — no strings attached</li>
              <li data-reveal="">A dedicated expert assigned to your event</li>
              <li data-reveal="">Personalised solutions for your budget</li>
            </ul>
          </div>
          <div className="form-card" data-reveal="">
            <form data-contact-form="" noValidate>
              <p className="eyebrow">Book a Consultation</p>
              <h2 style={{ "marginTop": "16px" }}>Tell us about your event</h2>
              <div className="form-grid">
                <div className="field">
                  <input id="f-name" name="name" type="text" autoComplete="name" placeholder=" " required />
                  {" "}
                  <label htmlFor="f-name">Your name *</label>
                  <p className="err" aria-live="polite" />
                </div>
                <div className="field">
                  <input id="f-email" name="email" type="email" autoComplete="email" placeholder=" " required />
                  {" "}
                  <label htmlFor="f-email">Email address *</label>
                  <p className="err" aria-live="polite" />
                </div>
                <div className="field">
                  <input id="f-phone" name="phone" type="tel" autoComplete="tel" placeholder=" " />
                  {" "}
                  <label htmlFor="f-phone">Phone number</label>
                  <p className="err" />
                </div>
                <div className="field">
                  <select id="f-type" name="eventType" required defaultValue="">
                    <option value="" disabled hidden />
                    <option>Wedding</option>
                    <option>Corporate Event</option>
                    <option>Festive Celebration</option>
                    <option>Academic Event</option>
                    <option>Charity Event</option>
                    <option>Government Event</option>
                    <option>Private Event</option>
                    <option>Virtual Event</option>
                    <option>Social Media Marketing</option>
                    <option>Other</option>
                  </select>
                  {" "}
                  <label htmlFor="f-type">What are you planning? *</label>
                  <p className="err" aria-live="polite" />
                </div>
                <div className="field is-date">
                  <input id="f-date" name="date" type="date" />
                  {" "}
                  <label htmlFor="f-date">Preferred date</label>
                  <p className="err" />
                </div>
                <div className="field">
                  <input id="f-guests" name="guests" type="number" min="1" inputMode="numeric" placeholder=" " />
                  {" "}
                  <label htmlFor="f-guests">Estimated guests</label>
                  <p className="err" />
                </div>
                <div className="field full">
                  <select id="f-time" name="time" defaultValue="">
                    <option value="" disabled hidden />
                    <option>Morning (9am–12pm)</option>
                    <option>Afternoon (12pm–4pm)</option>
                    <option>Evening (4pm–7pm)</option>
                    <option>Flexible</option>
                  </select>
                  {" "}
                  <label htmlFor="f-time">Best time to call</label>
                  <p className="err" />
                </div>
                <div className="field full">
                  <textarea id="f-msg" name="message" rows={4} placeholder=" " required />
                  {" "}
                  <label htmlFor="f-msg">Tell us about your vision *</label>
                  <p className="err" aria-live="polite" />
                </div>
              </div>
              <input type="text" name="_honey" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ "position": "absolute", "left": "-9999px", "width": "1px", "height": "1px", "opacity": "0" }} />
              <p className="form-error" data-form-error="" role="alert" hidden>
                {"Sorry — your request couldn’t be sent just now. Please try again, or "}
                <a href="mailto:hello@memorica.events">email it to us directly</a>
                .
              </p>
              <div className="form-foot">
                <p>Your request goes straight to our team at hello@memorica.events, and you’ll get a confirmation email.</p>
                <button type="submit" className="btn btn-brand" data-magnetic="">
                  <span>Send Request</span>
                  <i className="btn-arrow" />
                </button>
              </div>
            </form>
            <div className="form-success" role="status">
              <img src="assets/brand/feather.svg" alt="" />
              <h2>Thank you.</h2>
              <p className="muted">
                Your request has reached our team. We’ve sent a confirmation to your inbox and will get back to you within 24 hours.
              </p>
              <a href="index.html" className="link-line">Back to home</a>
            </div>
          </div>
        </div>
        <div className="container">
          <div className="map" data-reveal="">
            <iframe title="Memorica studio location — Courtpara, Kushtia" src={"https://www.google.com/maps?q=RCRC%20Road%2C%20Courtpara%2C%20Kushtia%207000%2C%20Bangladesh&output=embed"} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
            <div className="map-pin"><b>Memorica Studio</b><span>10, RCRC Road, Courtpara, Kushtia-7000</span></div>
          </div>
        </div>
      </section>
    </main>
    </>
  );
}
