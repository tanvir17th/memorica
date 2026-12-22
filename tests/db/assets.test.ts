/**
 * The site's copies of the legacy CSS and JS. site.css is byte-identical to
 * legacy; site.js differs in exactly two places (Sprint 4: the lightbox also
 * accepts a full player URL; Sprint 6: the contact form sends to the site's
 * own backend instead of FormSubmit), and its cache-busting token follows its
 * content so browsers that cached the legacy file fetch the new one.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LEGACY_SCRIPTS } from "@/components/site/assets";

const read = (p: string) => readFileSync(p, "utf8");

describe("site assets", () => {
  it("site.css is the legacy file, byte for byte", () => {
    expect(read("public/assets/css/site.css")).toBe(read("legacy/assets/css/site.css"));
  });

  it("site.js is legacy with exactly two changes: the lightbox's iframe src and the contact form's request", () => {
    const legacy = read("legacy/assets/js/site.js");
    const lightbox = "      f.src = 'https://drive.google.com/file/d/' + it.video + '/preview';\n";
    const formStart = legacy.indexOf("      var payload = {\n        _subject:");
    const formEnd = legacy.indexOf("      })\n        .then(function (r) { return r.json(); })");
    expect(legacy.split(lightbox)).toHaveLength(2);
    expect(formStart).toBeGreaterThan(0);
    expect(formEnd).toBeGreaterThan(formStart);
    const contact = [
      "      // Sprint 6: requests go to the site's own backend, which stores them and",
      "      // emails the team and a confirmation to the visitor.",
      "      var payload = {",
      "        name: v('name'), email: v('email'), phone: v('phone'), eventType: v('eventType'),",
      "        date: v('date'), guests: v('guests'), time: v('time'), message: v('message'),",
      "        sub: sub || '', sourceUrl: location.href, _honey: v('_honey')",
      "      };",
      "",
      "      fetch('/api/contact', {",
      "        method: 'POST',",
      "        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },",
      "        body: JSON.stringify(payload)",
      "",
    ].join("\n");
    const expected = (legacy.slice(0, formStart) + contact + legacy.slice(formEnd))
      .replace(lightbox, "      f.src = /^https:\\/\\//.test(it.video) ? it.video : 'https://drive.google.com/file/d/' + it.video + '/preview';\n");
    expect(read("public/assets/js/site.js")).toBe(expected);
  });

  it("the form's checks, button states, success panel and email fallback are untouched", () => {
    const form = (file: string) => {
      const js = read(file);
      const mail = js.indexOf("      var mail = 'mailto:'");
      return js.slice(js.indexOf("function initForm()"), js.indexOf("\n", mail));
    };
    expect(form("public/assets/js/site.js")).toBe(form("legacy/assets/js/site.js"));
    const tail = (file: string) => {
      const js = read(file);
      return js.slice(js.indexOf("        .then(function (r) { return r.json(); })"), js.indexOf("Boot"));
    };
    expect(tail("public/assets/js/site.js")).toBe(tail("legacy/assets/js/site.js"));
  });

  it("the new line keeps Drive ids working and passes player URLs through", () => {
    const line = read("public/assets/js/site.js").split("\n")[443].trim();
    const expr = line.replace(/^f\.src = /, "").replace(/;$/, "");
    const src = new Function("it", `return ${expr};`) as (it: { video: string }) => string;
    expect(src({ video: "1hAe0cXZrOnBTzxBB1WdtTxKM6oco6ZDo" })).toBe("https://drive.google.com/file/d/1hAe0cXZrOnBTzxBB1WdtTxKM6oco6ZDo/preview");
    const player = "https://player.cloudinary.com/embed/?cloud_name=c&public_id=memorica%2Fvideo%2Fx";
    expect(src({ video: player })).toBe(player);
    expect(src({ video: "https://www.youtube-nocookie.com/embed/abc?rel=0" })).toBe("https://www.youtube-nocookie.com/embed/abc?rel=0");
  });

  it("site.js's ?v= token is the first 8 hex digits of its SHA-256", () => {
    const token = LEGACY_SCRIPTS.find((s) => s.startsWith("assets/js/site.js?v="))!.split("?v=")[1];
    const sha = createHash("sha256").update(readFileSync("public/assets/js/site.js")).digest("hex");
    expect(token).toBe(sha.slice(0, 8));
  });
});
