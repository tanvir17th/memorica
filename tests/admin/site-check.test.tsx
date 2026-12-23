/** Sprint 7: the overview's "Site check" card, from a report of the daily check (FR-127). */
import * as cheerio from "cheerio";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SiteCheck } from "@/components/studio/SiteCheck";
import type { IntegrityReport } from "@/server/integrity";

const BASE = "/studio-test-path-x7";
const empty: IntegrityReport = {
  at: "2026-12-23T21:15:00.000Z", files: 88, unused: [], broken: [], failed: [], missing: [], deadVideos: [],
  oldTrash: { items: 0, files: 0 }, totals: { unused: 0, broken: 0, failed: 0, missing: 0, deadVideos: 0 }, skipped: [],
};
const card = (report: IntegrityReport | null) => cheerio.load(renderToStaticMarkup(<SiteCheck base={BASE} report={report} />));

describe("the Site check card", () => {
  it("before the first run, says when it runs", () => {
    expect(card(null)("p").text()).toContain("Nothing has been checked yet");
  });

  it("with nothing wrong, says so, with the time in Dhaka", () => {
    const $ = card(empty);
    expect($(".notice.ok").text()).toBe("No problems found.");
    expect($("p.small").first().text()).toBe("Last checked 24 Dec 2026, 03:15 · 88 files checked. It reports only; it never deletes anything.");
  });

  it("lists problems with links to the item or the file, and the housekeeping counts", () => {
    const $ = card({
      ...empty,
      broken: [
        { type: "home", id: "12", mediaId: "m1", state: "published", problem: "in Trash" },
        { type: "gallery", id: "7", mediaId: "m2", state: "pending", problem: "missing" },
        { type: "media", id: "a1b2", mediaId: "m3", state: "published", problem: "failed" },
      ],
      missing: [{ id: "f1", name: "couple-stage.webp", detail: "file missing on Cloudinary" }],
      deadVideos: [{ id: "v1", name: "Google Drive video abc", detail: "not shared" }],
      unused: [{ id: "u1", name: "spare.jpg", detail: "picture" }],
      oldTrash: { items: 2, files: 1 },
      totals: { unused: 1, broken: 3, failed: 0, missing: 1, deadVideos: 1 },
      skipped: ["Google Drive video xyz: couldn't be checked"],
    });
    expect($(".notice.error strong").text()).toBe("5 problems found");
    const items = $(".notice.error li").map((_, li) => $(li).text()).get();
    expect(items).toEqual([
      "Home page item 12 (published) uses a file that is in Trash",
      "Gallery item 7 (unpublished changes) uses a file that no longer exists",
      "A video uses a file whose upload failed as its thumbnail",
      "couple-stage.webp: file missing on Cloudinary",
      "Google Drive video abc: not shared",
    ]);
    expect($(".notice.error a").map((_, a) => $(a).attr("href")).get()).toEqual([
      `${BASE}/content/home/12`, `${BASE}/content/gallery/7`, `${BASE}/media/a1b2`, `${BASE}/media/f1`, `${BASE}/media/v1`,
    ]);
    const notes = $("p.small").map((_, p) => $(p).text()).get().join("\n");
    expect(notes).toContain("1 file is not used anywhere");
    expect(notes).toContain("In Trash for over 30 days: 2 items and 1 file.");
    expect(notes).toContain("Not checked this time: Google Drive video xyz: couldn't be checked.");
  });
});
