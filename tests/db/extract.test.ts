/** The extractor must fail loudly rather than drop content it doesn't understand. */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { extractLegacy } from "@/seed/extract";

const LEGACY = path.resolve(process.cwd(), "legacy");
let dir: string | null = null;

function legacyCopyWith(page: string, from: string, to: string): string {
  dir = mkdtempSync(path.join(os.tmpdir(), "memorica-legacy-"));
  for (const f of ["index", "events", "services", "gallery", "journey", "about", "contact", "404"]) {
    cpSync(path.join(LEGACY, `${f}.html`), path.join(dir, `${f}.html`));
  }
  const p = path.join(dir, page);
  const src = readFileSync(p, "utf8");
  if (!src.includes(from)) throw new Error(`fixture: "${from}" not found in ${page}`);
  writeFileSync(p, src.replace(from, to));
  return dir;
}

afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = null;
});

describe("legacy extractor", () => {
  it("extracts the unmodified site", () => {
    expect(extractLegacy(LEGACY).categories).toHaveLength(8);
  });
  it("fails on unexpected markup inside a plain-text field", () => {
    const d = legacyCopyWith("events.html", "“Where love stories unfold.”", "“Where <em>love</em> stories unfold.”");
    expect(() => extractLegacy(d)).toThrow(/contains markup/);
  });
  it("fails when a chip and the #sub-events JSON disagree", () => {
    const d = legacyCopyWith("events.html", 'data-sub="wedding|Mehendi">Mehendi', 'data-sub="wedding|Henna">Henna');
    expect(() => extractLegacy(d)).toThrow(/chips and JSON sub-events differ/);
  });
  it("fails when a hand-typed gallery count drifts from the items", () => {
    const d = legacyCopyWith("gallery.html", "Photos<sup>41</sup>", "Photos<sup>42</sup>");
    expect(() => extractLegacy(d)).toThrow(/tab says 42, found 41/);
  });
  it("fails when a home card label can't be derived from its chapter", () => {
    const d = legacyCopyWith("index.html", "No. 02 · Knight — The Strategic Leap", "No. 02 · Knight — Something Else");
    expect(() => extractLegacy(d)).toThrow(/not derived|!= derived/);
  });
});
