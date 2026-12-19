/**
 * Page content: 404.html
 * Ported from legacy/404.html by scripts/legacy-to-jsx.ts (Sprint 2). Markup must stay identical
 * to the legacy site; the parity tests in tests/e2e compare them.
 */
export default function NotFoundView() {
  return (
    <>
    <main id="main" className="notfound">
      <div>
        <p className="big" data-reveal="">404</p>
        <h1 className="display-m" data-split="" style={{ "margin": "20px 0 18px" }}>{"This moment "}<em>slipped away.</em></h1>
        <p className="lede center" data-reveal="">The page you’re looking for doesn’t exist — but plenty of beautiful ones do.</p>
        <div className="cta-actions" data-reveal="" style={{ "marginTop": "34px" }}>
          <a href="index.html" className="btn btn-brand" data-magnetic=""><span>Back to Home</span><i className="btn-arrow" /></a>
          {" "}
          <a href="gallery.html" className="btn btn-ghost" data-magnetic=""><span>See the Gallery</span></a>
        </div>
      </div>
    </main>
    </>
  );
}
