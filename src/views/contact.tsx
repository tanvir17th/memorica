/**
 * Page content: contact.html
 * Ported from legacy/contact.html by scripts/legacy-to-jsx.ts (Sprint 2); contact details, promises
 * and event types come from the database since Sprint 3. Markup must stay identical to the legacy
 * site; the parity tests in tests/e2e compare them.
 */
import { Fragment } from "react";
import type { PageProps } from "@/data/pages";
import { Lines } from "@/components/site/blocks";

export default function ContactView(p: PageProps<"contact">) {
  const { contact } = p.site;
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
              <a href={`mailto:${contact.email}`} data-reveal=""><span>Email</span><b>{contact.email}</b></a>
              {contact.phones.map((ph) => (
                <Fragment key={ph.tel}>
                  {" "}
                  <a href={`tel:${ph.tel}`} data-reveal=""><span>Phone</span><b>{ph.display}</b></a>
                </Fragment>
              ))}
              <div data-reveal=""><span>Studio</span><b><Lines text={contact.address} /></b></div>
              <a href={contact.instagram.url} target="_blank" rel="noopener" data-reveal="">
                <span>Instagram</span>
                <b>{contact.instagram.handle}</b>
              </a>
              {" "}
              <a href={contact.facebook.url} target="_blank" rel="noopener" data-reveal="">
                <span>Facebook</span>
                <b>{contact.facebook.label}</b>
              </a>
            </div>
            <ul className="promise" data-stagger=".06">
              {p.promises.map((x, i) => <li data-reveal="" key={i}>{x.text}</li>)}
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
                    {p.eventTypes.map((t) => <option key={t}>{t}</option>)}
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
                <a href={`mailto:${contact.email}`}>email it to us directly</a>
                .
              </p>
              <div className="form-foot">
                <p>{`Your request goes straight to our team at ${contact.email}, and you’ll get a confirmation email.`}</p>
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
            <div className="map-pin"><b>Memorica Studio</b><span>{contact.addressShort}</span></div>
          </div>
        </div>
      </section>
    </main>
    </>
  );
}
