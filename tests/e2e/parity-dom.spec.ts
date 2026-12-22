/**
 * Structural parity: with JavaScript off, each Next.js page must produce the
 * same DOM as its legacy page: same elements, attributes, classes, inline
 * styles and text, and the same rendered text (innerText).
 *
 * Normalisation, and why it is safe:
 * - Next wraps the page in <div id="__next">: unwrapped (no CSS or JS targets it).
 * - Comments and whitespace-only text nodes are dropped; text runs are collapsed.
 *   Rendered whitespace is still covered by the innerText comparison.
 * - Inline styles are compared via the browser's parsed cssText.
 * - CDN script URLs map to the self-hosted, byte-identical copies.
 * - Sprint 4: media URLs map back to what legacy had there: each Cloudinary image
 *   URL to its legacy path, each Cloudinary/YouTube player URL to the Drive id
 *   (exact maps from the media manifest, see media.ts), and site.js's new
 *   cache-busting token to the legacy one. Nothing else may differ.
 * - Next's empty <noscript data-n-css> placeholder in <head> is ignored (renders nothing).
 * - React 19 adds <link rel="preload" as="image"> hints for non-lazy images and has
 *   no switch to turn them off. They render nothing; they are removed from the
 *   comparison, and a separate assertion checks each one points at an image the
 *   legacy page already loads eagerly (so nothing extra is fetched).
 */
import { expect, test, type Page } from "@playwright/test";
import { MEDIA_EQUIVALENT, SITE_JS_EQUIVALENT, type MediaEquivalent } from "./media";
import { PAGES, url, VENDOR_EQUIVALENT } from "./sites";

test.use({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });

type Node = [string, [string, string][], ...(Node | string)[]] | string;

async function snapshot(page: Page, vendor: Record<string, string>, media: MediaEquivalent) {
  return page.evaluate(({ vendor, media }) => {
    /** Media URLs -> the legacy value (path or Drive id); anything unknown is left as is, so it fails the comparison. */
    const swap = (v: string) => {
      if (v.startsWith("https://player.cloudinary.com/embed/?")) {
        const q = new URL(v).searchParams;
        return q.get("cloud_name") === media.cloud ? media.players[q.get("public_id") ?? ""] ?? v : v;
      }
      if (v.startsWith("https://www.youtube-nocookie.com/embed/")) return media.youtube[new URL(v).pathname.split("/").pop() ?? ""] ?? v;
      return v.replace(/https:\/\/res\.cloudinary\.com\/[^\s,"]+/g, (u) => media.images[u] ?? u);
    };
    const attrValue = (el: Element, a: Attr) => {
      if (a.name === "style") return (el as HTMLElement).style.cssText;
      if (a.name === "class") return [...el.classList].sort().join(" ");
      if (a.name === "src" && vendor[a.value]) return vendor[a.value];
      return swap(a.value);
    };
    const ser = (n: globalThis.Node): (Node | string)[] => {
      if (n.nodeType === 3) {
        const t = (n as Text).data.replace(/\s+/g, " ").trim();
        return t ? [t] : [];
      }
      if (n.nodeType !== 1) return [];
      const el = n as Element;
      if (el.tagName === "LINK" && el.getAttribute("rel") === "preload" && el.getAttribute("as") === "image") return [];
      const kids = [...el.childNodes].flatMap(ser);
      if (el.tagName === "DIV" && el.id === "__next") return kids;
      const attrs = [...el.attributes]
        .filter((a) => !a.name.startsWith("data-next"))
        .map((a) => [a.name, attrValue(el, a)] as [string, string])
        .sort((x, y) => x[0].localeCompare(y[0]));
      if (el.tagName === "SCRIPT" && el.textContent) return [[el.tagName.toLowerCase(), attrs, swap(el.textContent)] as Node];
      return [[el.tagName.toLowerCase(), attrs, ...kids] as Node];
    };
    const head = [...document.head.children]
      .filter((e) => !(e.tagName === "META" && e.getAttribute("charset")?.toLowerCase() === "utf-8"))
      .filter((e) => !(e.tagName === "NOSCRIPT" && e.hasAttribute("data-n-css") && !e.textContent))
      .map((e) => `${e.tagName.toLowerCase()} ${[...e.attributes].filter((a) => !a.name.startsWith("data-next")).map((a) => `${a.name}=${swap(a.value)}`).sort().join(" ")} ${e.textContent ?? ""}`.trim())
      .sort();
    return {
      head,
      charset: document.characterSet,
      htmlAttrs: [...document.documentElement.attributes].map((a) => `${a.name}=${a.value}`).sort(),
      bodyClass: document.body.className,
      body: [...document.body.childNodes].flatMap(ser),
      text: document.body.innerText,
      imagePreloads: [...document.body.querySelectorAll('link[rel="preload"][as="image"]')].map((l) => swap(l.getAttribute("href") ?? l.getAttribute("imagesrcset") ?? "")),
      eagerImages: [...document.images].filter((i) => i.getAttribute("loading") !== "lazy").flatMap((i) => [i.getAttribute("src") ?? "", i.getAttribute("srcset") ?? ""]),
    };
  }, { vendor, media });
}

const EQUIVALENT = { ...VENDOR_EQUIVALENT, ...SITE_JS_EQUIVALENT };

for (const p of PAGES) {
  test(`DOM parity: ${p.key}`, async ({ page }) => {
    const legacyStatus = (await page.goto(url("legacy", p)))?.status();
    const legacy = await snapshot(page, EQUIVALENT, MEDIA_EQUIVALENT);
    const nextStatus = (await page.goto(url("next", p)))?.status();
    const next = await snapshot(page, EQUIVALENT, MEDIA_EQUIVALENT);

    expect(nextStatus, "HTTP status").toBe(legacyStatus);
    expect(next.charset).toBe(legacy.charset);
    expect(next.htmlAttrs).toEqual(legacy.htmlAttrs);
    expect(next.bodyClass).toBe(legacy.bodyClass);
    expect(next.head, "<head> contents").toEqual(legacy.head);
    expect(next.body, "<body> DOM").toEqual(legacy.body);
    expect(next.text, "rendered text").toBe(legacy.text);
    expect(legacy.imagePreloads).toEqual([]);
    for (const href of next.imagePreloads) expect(legacy.eagerImages, `preload ${href}`).toContain(href);
  });
}
