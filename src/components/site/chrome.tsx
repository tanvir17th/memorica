/**
 * Shared page chrome (identical on every legacy page)
 * Ported from legacy/index.html by scripts/legacy-to-jsx.ts (Sprint 2); contact
 * details come from site settings since Sprint 3. Markup must stay identical
 * to the legacy site; the parity tests in tests/e2e compare them.
 */
import { Fragment } from "react";
import type { SiteProps } from "@/data/pages";
import { numberWord } from "@/data/load";

export type NavKey = "index" | "events" | "services" | "gallery" | "journey" | "about" | "contact";

/** Skip link, preloader, page curtain, grain and custom cursor. */
export function Overlays() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <div className="preloader" aria-hidden="true">
        <div className="preloader-inner">
          <img className="preloader-feather" src="assets/brand/feather.svg" alt="" />
          {" "}
          <img className="preloader-logo" src="assets/brand/logo.webp" alt="" />
          <p className="preloader-tag">{"Crafting Moments "}<span>·</span>{" Creating Memories"}</p>
          <div className="preloader-bar"><span /></div>
        </div>
      </div>
      <div className="page-curtain" aria-hidden="true"><img src="assets/brand/feather.svg" alt="" /></div>
      <div className="grain" aria-hidden="true" />
      <div className="cursor" aria-hidden="true">
        <span className="cursor-dot" />
        <span className="cursor-ring"><em className="cursor-label" /></span>
      </div>
    </>
  );
}

export function Header({ active }: { active?: NavKey }) {
  return (
    <header className="site-header" data-header="">
      <div className="header-inner">
        <a href="index.html" className="brand" aria-label="Memorica — home">
          <img src="assets/brand/logo.webp" alt="Memorica" width="900" height="300" />
        </a>
        <nav className="nav" aria-label="Primary">
          <a href="index.html" data-nav="index" aria-current={active === "index" ? "page" : undefined}>Home</a>
          {" "}
          <a href="events.html" data-nav="events" aria-current={active === "events" ? "page" : undefined}>Events</a>
          {" "}
          <a href="services.html" data-nav="services" aria-current={active === "services" ? "page" : undefined}>Services</a>
          {" "}
          <a href="gallery.html" data-nav="gallery" aria-current={active === "gallery" ? "page" : undefined}>Gallery</a>
          {" "}
          <a href="journey.html" data-nav="journey" aria-current={active === "journey" ? "page" : undefined}>Our Journey</a>
          {" "}
          <a href="about.html" data-nav="about" aria-current={active === "about" ? "page" : undefined}>About Us</a>
          {" "}
          <a href="contact.html" data-nav="contact" aria-current={active === "contact" ? "page" : undefined}>Contact</a>
        </nav>
        <a href="contact.html" className="btn btn-brand btn-sm header-cta" data-magnetic=""><span>Book a Call</span></a>
        {" "}
        <button className="menu-toggle" type="button" aria-label="Open menu" aria-expanded="false" data-menu-toggle="">
          <span />
          <span />
        </button>
      </div>
    </header>
  );
}

export function Menu({ site }: { site: SiteProps }) {
  const { contact } = site;
  const phone = contact.phones[0];
  return (
    <div className="menu" data-menu="" aria-hidden="true">
      <div className="menu-bg" />
      <nav className="menu-links" aria-label="Mobile">
        <a href="index.html"><small>01</small>Home</a>
        {" "}
        <a href="events.html"><small>02</small>Events</a>
        {" "}
        <a href="services.html"><small>03</small>Services</a>
        {" "}
        <a href="gallery.html"><small>04</small>Gallery</a>
        {" "}
        <a href="journey.html"><small>05</small>Our Journey</a>
        {" "}
        <a href="about.html"><small>06</small>About Us</a>
        {" "}
        <a href="contact.html"><small>07</small>Contact</a>
      </nav>
      <div className="menu-foot">
        <a href="contact.html" className="btn btn-brand menu-cta"><span>Book a Call</span><i className="btn-arrow" /></a>
        {" "}
        <a href={`mailto:${contact.email}`}>{contact.email}</a>
        {" "}
        <a href={`tel:${phone.tel}`}>{phone.display}</a>
        <p>{contact.addressShort}</p>
        <div className="footer-social menu-social">
          <a href={contact.facebook.url} target="_blank" rel="noopener" aria-label="Memorica on Facebook">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
              <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.4H8v3h2.6V21h2.9z" />
            </svg>
          </a>
          {" "}
          <a href={contact.instagram.url} target="_blank" rel="noopener" aria-label="Memorica on Instagram">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.3" cy="6.7" r=".8" fill="currentColor" />
            </svg>
          </a>
        </div>
      </div>
    </div>
  );
}

export function Footer({ site }: { site: SiteProps }) {
  const { contact, footer } = site;
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <img src="assets/brand/logo-full.webp" alt="Memorica — Crafting Moments, Creating Memories" width="1400" height="535" loading="lazy" />
            <p className="footer-quote">
              {`${footer.quote} `}
              <span>{`— ${footer.quoteBy}`}</span>
            </p>
          </div>
          <div className="footer-col">
            <h3>Explore</h3>
            <a href="events.html">Events</a>
            {" "}
            <a href="services.html">Services</a>
            {" "}
            <a href="gallery.html">Gallery</a>
            {" "}
            <a href="journey.html">Our Journey</a>
            {" "}
            <a href="about.html">About Us</a>
          </div>
          <div className="footer-col">
            <h3>Studio</h3>
            <a href="services.html#social">Social Media Marketing</a>
            {" "}
            <a href="services.html#events">{"Event Planning & Management"}</a>
            {" "}
            <a href="events.html">{`${numberWord(site.chapterCount)} Event Chapters`}</a>
            {" "}
            <a href="contact.html">Book a Consultation</a>
          </div>
          <div className="footer-col">
            <h3>Contact</h3>
            <a href={`mailto:${contact.email}`}>{contact.email}</a>
            {contact.phones.map((p) => (
              <Fragment key={p.tel}>
                {" "}
                <a href={`tel:${p.tel}`}>{p.display}</a>
              </Fragment>
            ))}
            <p>{contact.address.map((line, i) => <Fragment key={i}>{i ? <br /> : null}{line}</Fragment>)}</p>
          </div>
        </div>
        <div className="footer-bottom">
          <p>{"© "}<span data-year="">2026</span>{" Memorica. All rights reserved."}</p>
          <p className="footer-tag">{"Crafting Moments "}<span>·</span>{" Creating Memories"}</p>
          <div className="footer-social">
            <a href={contact.facebook.url} target="_blank" rel="noopener" aria-label="Memorica on Facebook">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.4H8v3h2.6V21h2.9z" />
              </svg>
            </a>
            {" "}
            <a href={contact.instagram.url} target="_blank" rel="noopener" aria-label="Memorica on Instagram">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.3" cy="6.7" r=".8" fill="currentColor" />
              </svg>
            </a>
            {" "}
            <a href={`mailto:${contact.email}`} aria-label="Email Memorica">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="M3.5 6l8.5 7 8.5-7" />
              </svg>
            </a>
          </div>
        </div>
      </div>
      <div className="footer-wordmark" aria-hidden="true">Memorica</div>
    </footer>
  );
}

export function Modal() {
  return (
    <div className="modal" data-modal="" hidden>
      <div className="modal-backdrop" data-modal-close="" />
      <div className="modal-shell" role="dialog" aria-modal="true" aria-label="Media viewer">
        <button className="modal-close" data-modal-close="" aria-label="Close">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.4">
            <path d="M5 5l14 14M19 5L5 19" />
          </svg>
        </button>
        {" "}
        <button className="modal-nav modal-prev" data-modal-prev="" aria-label="Previous">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.2">
            <path d="M15 4l-8 8 8 8" />
          </svg>
        </button>
        <div className="modal-stage" data-modal-stage="" />
        <button className="modal-nav modal-next" data-modal-next="" aria-label="Next">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.2">
            <path d="M9 4l8 8-8 8" />
          </svg>
        </button>
        <p className="modal-caption" data-modal-caption="" />
      </div>
    </div>
  );
}
