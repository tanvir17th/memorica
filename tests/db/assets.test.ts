/**
 * The site's copies of the legacy CSS and JS. site.css is byte-identical to
 * legacy; site.js differs by exactly one line (Sprint 4: the lightbox also
 * accepts a full player URL), and its cache-busting token follows its content
 * so browsers that cached the legacy file fetch the new one.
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

  it("site.js differs from legacy only in the lightbox's iframe src line", () => {
    const legacy = read("legacy/assets/js/site.js").split("\n");
    const next = read("public/assets/js/site.js").split("\n");
    expect(next).toHaveLength(legacy.length);
    const changed = next.map((l, i) => (l === legacy[i] ? -1 : i)).filter((i) => i >= 0);
    expect(changed).toEqual([443]);
    expect(legacy[443].trim()).toBe("f.src = 'https://drive.google.com/file/d/' + it.video + '/preview';");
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
