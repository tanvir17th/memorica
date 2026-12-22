/**
 * Sprint 4: pointing the database's media at Cloudinary (and YouTube), and back.
 * Uses a manifest built from the real legacy files with made-up Cloudinary
 * versions, so it runs without an account. The key check: after the switch
 * every page renders the same HTML as before, except for the media URLs.
 */
import * as cheerio from "cheerio";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { migrateUp } from "@/db/migrator";
import { seedDatabase } from "@/seed/seed";
import { applyMediaManifest, revertMediaManifest, type MediaManifest } from "@/seed/media-manifest";
import { loadContent } from "@/data/load";
import { cloudinaryPlayerUrl, cloudinaryUrl, youtubePlayerUrl } from "@/data/media";
import { LONG_FILMS, SHORT_VIDEOS } from "@/seed/short-videos";
import { fakeManifest } from "./fake-manifest";
import { freshTestDatabase, query } from "./helpers";
import { renderHtml, VIEWS, type ViewKey } from "./render";

const m = fakeManifest();
const savedCloud = process.env.CLOUDINARY_CLOUD_NAME;
let url: string;

const snapshot = () => query(url, `select id, kind, status, provider, public_id, provider_version, legacy_path, legacy_variants, variants,
  mime, format, bytes, width, height, duration_s, orientation, checksum_sha256, poster_media_id from media_assets order by id`);

async function allPages(): Promise<Record<ViewKey, string>> {
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    const c = await loadContent(drizzle(pool, { schema }));
    return Object.fromEntries(Object.keys(VIEWS).map((k) => [k, renderHtml(k as ViewKey, c)])) as Record<ViewKey, string>;
  } finally {
    await pool.end();
  }
}

/** Every media URL of the manifest -> what the legacy page has there (escaped as in HTML attributes). */
function legacyEquivalents(man: MediaManifest): [string, string][] {
  const attr = (s: string) => s.replace(/&/g, "&amp;");
  return [
    ...Object.entries(man.images).map(([p, e]) => [cloudinaryUrl("image", e.publicId, e.version, e.format), p] as [string, string]),
    ...Object.entries(man.videos).map(([drive, v]) => [attr(cloudinaryPlayerUrl(v.publicId)), drive] as [string, string]),
    ...Object.entries(man.youtube).map(([drive, yt]) => [attr(youtubePlayerUrl(yt)), drive] as [string, string]),
  ];
}
const unswap = (html: string) => legacyEquivalents(m).reduce((h, [from, to]) => h.split(from).join(to), html);

let seeded: Awaited<ReturnType<typeof snapshot>>;
let localPages: Record<ViewKey, string>;

beforeAll(async () => {
  process.env.CLOUDINARY_CLOUD_NAME = m.cloudName;
  url = await freshTestDatabase("media");
  await migrateUp(url);
  await seedDatabase(url);
  seeded = await snapshot();
  localPages = await allPages();
});
afterAll(() => {
  if (savedCloud === undefined) delete process.env.CLOUDINARY_CLOUD_NAME;
  else process.env.CLOUDINARY_CLOUD_NAME = savedCloud;
});

describe("media switch", () => {
  it("points images, short videos and long films at their new homes, in one audited step", async () => {
    expect(await applyMediaManifest(url, m)).toEqual({ images: 75, videos: 9, youtube: 4, unchanged: 0 });
    const counts = await query<{ kind: string; provider: string; n: string; with_variants: string }>(url,
      "select kind::text, provider::text, count(*) as n, count(variants) as with_variants from media_assets group by 1, 2 order by 1, 2");
    expect(counts.map((r) => [r.kind, r.provider, Number(r.n), Number(r.with_variants)])).toEqual([
      ["external_video", "youtube", 4, 0], ["image", "cloudinary", 75, 11], ["video", "cloudinary", 9, 0],
    ]);
    const audit = await query<{ action: string; details: Record<string, unknown> }>(url, "select action, details from audit_log where action like 'media.%'");
    expect(audit).toEqual([{ action: "media.switch", details: { images: 75, videos: 9, youtube: 4, unchanged: 0, cloudName: m.cloudName } }]);
  });

  it("running it again changes nothing", async () => {
    const before = await snapshot();
    expect(await applyMediaManifest(url, m)).toEqual({ images: 0, videos: 0, youtube: 0, unchanged: 88 });
    expect(await snapshot()).toEqual(before);
    expect(await query(url, "select 1 from audit_log where action like 'media.%'")).toHaveLength(1);
  });

  it("every page renders the same HTML as before, except for the media URLs", async () => {
    const now = await allPages();
    for (const k of Object.keys(VIEWS) as ViewKey[]) {
      // the contact page shows no media from the database, so it doesn't change at all
      if (k !== "contact") expect(now[k], k).not.toBe(localPages[k]);
      expect(now[k], k).not.toMatch(/(src|srcSet|srcset|data-src)="assets\/img\//);
      expect(unswap(now[k]), k).toBe(localPages[k]);
    }
  });

  it("reels and short films open the Cloudinary player; the long films open YouTube", async () => {
    const $ = cheerio.load((await allPages()).gallery);
    const players = $("[data-video]").map((_, e) => $(e).attr("data-video")).get();
    const cloud = players.filter((p) => p.startsWith("https://player.cloudinary.com/embed/?"));
    const yt = players.filter((p) => p.startsWith("https://www.youtube-nocookie.com/embed/"));
    expect([cloud.length, yt.length, players.length]).toEqual([SHORT_VIDEOS.length, LONG_FILMS.length, 13]);
    expect($("[data-vertical]").map((_, e) => new URL($(e).attr("data-video")!).searchParams.get("public_id")).get())
      .toEqual(["memorica/site/video/reel-welcome-to-the-wedding", "memorica/site/video/reel-grand-entrance"]);
  });

  it("revert puts every row back exactly as the seed created it", async () => {
    expect(await revertMediaManifest(url, m)).toEqual({ images: 75, videos: 9, youtube: 4, unchanged: 0 });
    expect(await snapshot()).toEqual(seeded);
    expect(await allPages()).toEqual(localPages);
    expect((await query<{ action: string }>(url, "select action from audit_log where action like 'media.%' order by id")).map((r) => r.action))
      .toEqual(["media.switch", "media.revert"]);
  });

  it("refuses a manifest that doesn't match the legacy files, and changes nothing", async () => {
    const wrongSize = structuredClone(m);
    wrongSize.images["assets/img/hero/bike.webp"].width = 1799;
    await expect(applyMediaManifest(url, wrongSize)).rejects.toThrow("assets/img/hero/bike.webp: 1800×1200 in the database, 1799×1200 uploaded");
    const wrongFile = structuredClone(m);
    wrongFile.images["assets/img/hero/bike.webp"].sha256 = "f".repeat(64);
    await expect(applyMediaManifest(url, wrongFile)).rejects.toThrow("the uploaded file is not the legacy file");
    const noVariant = structuredClone(m);
    delete noVariant.images["assets/img/xl/hero-bike.webp"];
    await expect(applyMediaManifest(url, noVariant)).rejects.toThrow("variant assets/img/xl/hero-bike.webp is not in the manifest");
    expect(await snapshot()).toEqual(seeded);
  });

  it("the database refuses variants on an asset that isn't on Cloudinary", async () => {
    await expect(query(url, "update media_assets set variants = '{}'::jsonb where legacy_path = 'assets/img/hero/bike.webp'"))
      .rejects.toThrow(/media_assets_variants_cloudinary/);
  });
});
