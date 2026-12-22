/**
 * Sprint 5: the media library through the admin API, with a fake Cloudinary
 * and a stubbed YouTube. SRS TC-020 to TC-026 (as far as they don't need the
 * real services or the Sprint 7 schedules), FR-120 to FR-125, BR-105 to
 * BR-112, SEC-109.
 */
import * as cheerio from "cheerio";
import { and, count, eq, isNotNull } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { imageSize } from "@/admin/image-size";
import * as s from "@/db/schema";
import { loadContent } from "@/data/load";
import { toImg } from "@/data/media";
import type { MediaView } from "@/server/media/library";
import { IMAGE_INCOMING, youtubeId } from "@/server/media/upload";
import { stripMp4Location } from "@/admin/mp4-location";
import { ascii, box, concat, fixture, mp4, png, track, XMP_GPS, zTXt } from "./media-fixtures";
import { renderHtml, type ViewKey } from "../db/render";
import { adminDatabase, fakeCloud, fakeRefresher, MAGIC, refreshCalls, signedIn, type AdminClient, type FakeCloud, type FakeFile, type TestDb } from "./harness";

let t: TestDb;
let cloud: FakeCloud;
let editor: AdminClient;
let owner: AdminClient;

beforeAll(async () => {
  t = await adminDatabase("admin_media");
  fakeRefresher();
  cloud = fakeCloud();
  editor = (await signedIn(t.db, "editor", "editor@example.com")).client;
  owner = (await signedIn(t.db, "owner", "owner@example.com")).client;
});
afterAll(async () => {
  vi.unstubAllGlobals();
  await t.close();
});

const MB = 1024 * 1024;
const page = async (key: ViewKey) => cheerio.load(renderHtml(key, await loadContent(t.db)));
const ifMatch = (v: number) => ({ "if-match": String(v) });
const audits = (action: string, targetId: string) =>
  t.db.select({ n: count() }).from(s.auditLog).where(and(eq(s.auditLog.action, action), eq(s.auditLog.targetId, targetId))).then((r) => Number(r[0].n));
const row = async (id: string) => (await t.db.select().from(s.mediaAssets).where(eq(s.mediaAssets.id, id)))[0];

type Start = { id: string; uploadUrl: string; fields: Record<string, string>; chunkBytes: number; chunkAbove: number };

/** Start an upload, "send" the file to the fake Cloudinary, and confirm it. */
async function upload(opts: { kind?: "image" | "video"; name?: string; type?: string; size?: number; file?: Partial<FakeFile> & { format: string } } = {}) {
  const kind = opts.kind ?? "image";
  const start = await editor.call<Start>("POST", "media/uploads", {
    kind, name: opts.name ?? (kind === "image" ? "photo.jpg" : "clip.mp4"), size: opts.size ?? 1000, type: opts.type ?? (kind === "image" ? "image/jpeg" : "video/mp4"),
  });
  expect(start.status, start.text).toBe(201);
  cloud.put(kind, start.body.fields.public_id, opts.file ?? { format: kind === "image" ? "jpg" : "mp4" });
  const done = await editor.call<{ item: MediaView; title?: string; code?: string }>("POST", `media/uploads/${start.body.id}/complete`);
  return { id: start.body.id, publicId: start.body.fields.public_id, done };
}

async function readyImage(name = "picture.jpg", file: Partial<FakeFile> & { format: string } = { format: "jpg" }) {
  const u = await upload({ name, file });
  expect(u.done.status, u.done.text).toBe(200);
  await editor.call("PATCH", `media/${u.id}`, { altText: `Alt for ${name}`, isDecorative: false, caption: null, credit: null, showsMinor: false, consentNote: null });
  return u;
}

async function galleryItem(mediaId: string, publish: boolean) {
  const c = await editor.call<{ id: string; version: number }>("POST", "content/gallery?scope=photos", { form: { mediaId, alt: null, caption: "", filterTags: ["wedding"] } });
  expect(c.status, c.text).toBe(201);
  if (!publish) return c.body;
  const p = await editor.call<{ version: number }>("POST", `content/gallery/${c.body.id}/publish`, undefined, ifMatch(c.body.version));
  expect(p.status, p.text).toBe(200);
  return { id: c.body.id, version: p.body.version };
}

describe("starting an upload (FR-120, SEC-109)", () => {
  it("signs only this one file: its own name under memorica/site/uploads, no overwriting, allowed formats, re-encoding", async () => {
    const r = await editor.call<Start>("POST", "media/uploads", { kind: "image", name: "../../Wedding\u0007 photo.jpg", size: 2 * MB, type: "image/jpeg", width: 4000, height: 3000 });
    expect(r.status, r.text).toBe(201);
    expect(r.body.fields).toMatchObject({
      public_id: `memorica/site/uploads/${r.body.id}`, asset_folder: "memorica/site/uploads", overwrite: "false", unique_filename: "false",
      allowed_formats: "jpg,png,webp,avif", transformation: IMAGE_INCOMING, tags: "memorica,memorica-admin", api_key: "test-key", signature: "sig",
    });
    expect(IMAGE_INCOMING).toBe("c_limit,w_4000,h_4000,q_90,fl_force_strip");
    expect(cloud.signed.at(-1)).toEqual(Object.fromEntries(Object.entries(r.body.fields).filter(([k]) => !["timestamp", "api_key", "signature"].includes(k))));
    const a = await row(r.body.id);
    expect(a).toMatchObject({ status: "processing", originalName: "Wedding photo.jpg", provider: "cloudinary", kind: "image" });
    // Nothing usable yet: not in the library, not on any page.
    const lib = await editor.call<{ items: { id: string }[] }>("GET", "media");
    expect(lib.body.items.map((x) => x.id)).not.toContain(r.body.id);
    const processing = await editor.call<{ items: { id: string }[] }>("GET", "media?state=processing");
    expect(processing.body.items.map((x) => x.id)).toContain(r.body.id);
  });

  it("TC-020: too big, empty, SVG and 13,000 px are each refused with their own message, and nothing is stored", async () => {
    const before = Number((await t.db.select({ n: count() }).from(s.mediaAssets))[0].n);
    const cases: [Record<string, unknown>, string, RegExp][] = [
      [{ kind: "image", name: "big.jpg", size: 30 * MB, type: "image/jpeg" }, "too_large", /30 MB; the limit is 10 MB/],
      [{ kind: "image", name: "empty.jpg", size: 0, type: "image/jpeg" }, "empty", /empty/],
      [{ kind: "image", name: "logo.svg", size: 2000, type: "image/svg+xml" }, "bad_type", /JPEG, PNG, WebP or AVIF/],
      [{ kind: "image", name: "huge.png", size: 9 * MB, type: "image/png", width: 13_000, height: 2000 }, "too_many_pixels", /13,000 × 2,000 px; pictures can be at most 12,000 px/],
      [{ kind: "video", name: "film.mp4", size: 300 * MB, type: "video/mp4" }, "too_large", /YouTube/],
      [{ kind: "video", name: "film.mov", size: 20 * MB, type: "video/quicktime" }, "bad_type", /MP4/],
    ];
    for (const [body, code, message] of cases) {
      const r = await editor.call<{ code: string; title: string }>("POST", "media/uploads", body);
      expect(r.status, JSON.stringify(body)).toBe(422);
      expect(r.body.code).toBe(code);
      expect(r.body.title).toMatch(message);
    }
    expect(Number((await t.db.select({ n: count() }).from(s.mediaAssets))[0].n)).toBe(before);
    expect((await editor.call("POST", "media/uploads", { kind: "image", name: "x.jpg", size: 10, type: "image/jpeg", extra: 1 })).status).toBe(422);
  });

  it("reads a picture's size from its first bytes (the browser's BR-110 check)", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, ...Buffer.from("IHDR"), 0, 0, 0x32, 0xc8, 0, 0, 0x07, 0xd0, 8, 6, 0, 0, 0]);
    expect(imageSize(png)).toEqual({ width: 13_000, height: 2000 });
    // JPEG: an EXIF segment first, then the frame header.
    const app1 = [0xff, 0xe1, 0, 8, ...Buffer.from("Exif"), 0, 0];
    const sof0 = [0xff, 0xc0, 0, 17, 8, 0x0b, 0xb8, 0x0f, 0xa0, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1];
    expect(imageSize(new Uint8Array([0xff, 0xd8, ...app1, ...sof0]))).toEqual({ width: 4000, height: 3000 });
    const vp8x = new Uint8Array([...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBPVP8X"), 10, 0, 0, 0, 0, 0, 0, 0, 0x7f, 0x0c, 0, 0xcf, 0x08, 0]);
    expect(imageSize(vp8x)).toEqual({ width: 3200, height: 2256 });
    const vp8l = new Uint8Array([...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBPVP8L"), 0, 0, 0, 0, 0x2f, 0x63, 0xc0, 0x09, 0]);
    expect(imageSize(vp8l)).toEqual({ width: 100, height: 40 });
    const avif = new Uint8Array([0, 0, 0, 0x18, ...Buffer.from("ftypavif"), 0, 0, 0, 0, 0, 0, 0, 0x14, ...Buffer.from("ispe"), 0, 0, 0, 0, 0, 0, 0x0f, 0xa0, 0, 0, 0x0b, 0xb8]);
    expect(imageSize(avif)).toEqual({ width: 4000, height: 3000 });
    expect(imageSize(new Uint8Array(MAGIC.html))).toBeNull();
    expect(imageSize(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBeNull();
  });
});

describe("confirming an upload: the server checks what Cloudinary stored", () => {
  it("a good picture becomes ready with its real size, and the confirmation is audited once", async () => {
    const u = await upload({ name: "ceremony.jpg", file: { format: "jpg", width: 3000, height: 2000, bytes: 1_500_000 } });
    expect(u.done.status, u.done.text).toBe(200);
    expect(u.done.body.item).toMatchObject({ status: "ready", width: 3000, height: 2000, bytes: 1_500_000, format: "jpg", orientation: "landscape", uploaded: true, name: "ceremony.jpg" });
    expect(u.done.body.item.thumb).toBe(`https://res.cloudinary.com/test-cloud/image/upload/c_fill,w_320,h_240,q_auto,f_auto/v1700000001/${u.publicId}.jpg`);
    expect((await row(u.id)).mime).toBe("image/jpeg");
    // Confirming twice changes nothing.
    expect((await editor.call("POST", `media/uploads/${u.id}/complete`)).status).toBe(200);
    expect(await audits("media.upload", u.id)).toBe(1);
  });

  it("before the file has arrived, confirming says so and keeps the upload open", async () => {
    const r = await editor.call<Start>("POST", "media/uploads", { kind: "image", name: "slow.jpg", size: 1000, type: "image/jpeg" });
    const done = await editor.call<{ code: string }>("POST", `media/uploads/${r.body.id}/complete`);
    expect(done.status).toBe(409);
    expect(done.body.code).toBe("not_uploaded");
    expect((await row(r.body.id)).status).toBe("processing");
  });

  const rejected: [string, Partial<FakeFile> & { format: string }, RegExp][] = [
    ["TC-020: a .jpg that is really HTML", { format: "jpg", head: MAGIC.html }, /contents don't match its type/],
    ["TC-021: a picture whose stored file still has GPS data", { format: "jpg", content: fixture("gps.jpg") }, /location \(GPS\)/],
    ["a stored PNG with GPS in compressed XMP", { format: "png", content: png(["IHDR", new Uint8Array(13)], zTXt("XML:com.adobe.xmp", XMP_GPS)) }, /location \(GPS\)/],
    ["a picture over 12,000 px", { format: "png", width: 12_500, height: 3000, head: MAGIC.png }, /12000 px/],
    ["an SVG that got through", { format: "svg" }, /JPEG, PNG, WebP or AVIF/],
  ];
  for (const [name, file, reason] of rejected) {
    it(`${name} is deleted from Cloudinary and marked failed with the reason`, async () => {
      const u = await upload({ file });
      expect(u.done.status).toBe(422);
      expect(u.done.body.code).toBe("upload_rejected");
      expect(u.done.body.title).toMatch(reason);
      expect(cloud.destroyed).toContain(u.publicId);
      expect(cloud.files.has(u.publicId)).toBe(false);
      const a = await row(u.id);
      expect(a.status).toBe("failed");
      expect(a.failureReason).toMatch(reason);
      expect(await audits("media.upload_failed", u.id)).toBe(1);
      // Not offered anywhere: not in the library, can't be placed.
      expect((await editor.call<{ items: { id: string }[] }>("GET", "media")).body.items.map((x) => x.id)).not.toContain(u.id);
      const use = await editor.call<{ fields: Record<string, string> }>("POST", "content/gallery?scope=photos", { form: { mediaId: u.id, alt: null, caption: "", filterTags: [] } });
      expect(use.status).toBe(201);
      const pub = await editor.call<{ fields: Record<string, string> }>("POST", `content/gallery/${(use.body as unknown as { id: string }).id}/publish`, undefined, ifMatch((use.body as unknown as { version: number }).version));
      expect(pub.status).toBe(422);
      expect(pub.body.fields.mediaId).toMatch(/failed/);
    });
  }

  it("TC-023: a vertical MP4 is ready as portrait; a long one or one with location data is refused", async () => {
    const reel = await upload({ kind: "video", name: "reel.mp4", file: { format: "mp4", width: 1080, height: 1920, duration: 42, head: MAGIC.mp4 } });
    expect(reel.done.status, reel.done.text).toBe(200);
    expect(reel.done.body.item).toMatchObject({ kind: "video", orientation: "portrait", durationS: 42, status: "ready" });
    expect(reel.done.body.item.url).toBe(`https://res.cloudinary.com/test-cloud/video/upload/v1700000001/${reel.publicId}.mp4`);
    const long = await upload({ kind: "video", file: { format: "mp4", duration: 601, head: MAGIC.mp4 } });
    expect(long.done.status).toBe(422);
    expect(long.done.body.title).toMatch(/at most 10 minutes/);
    const located = await upload({ kind: "video", file: { format: "mp4", duration: 20, content: fixture("phone-location.mp4") } });
    expect(located.done.status).toBe(422);
    expect(located.done.body.title).toMatch(/contains location data/);
    expect(cloud.destroyed).toContain(located.publicId);
  });

  it("BR-112: videos are judged by the stored file, not Cloudinary's report (which lists no location for videos)", async () => {
    // What the admin's browser sends after blanking the metadata boxes.
    const stripped = await stripMp4Location(new Blob([fixture("phone-location.mp4")]));
    if (!stripped.ok) throw new Error("strip failed");
    const clean = await upload({ kind: "video", file: { format: "mp4", duration: 1, content: new Uint8Array(await stripped.blob.arrayBuffer()) } });
    expect(clean.done.status, clean.done.text).toBe(200);
    expect(cloud.reads.some((r) => r.startsWith(clean.publicId))).toBe(true);

    const gopro = await upload({ kind: "video", file: { format: "mp4", duration: 3, content: mp4({ moov: [track("gpmd")] }) } });
    expect(gopro.done.status).toBe(422);
    expect(gopro.done.body.title).toMatch(/GPS track/);
    const odd = await upload({ kind: "video", file: { format: "mp4", duration: 3, content: concat(box("ftyp", ascii("isom")), box("mdat", new Uint8Array(32))) } });
    expect(odd.done.status).toBe(422);
    expect(odd.done.body.title).toMatch(/couldn't be checked for location/);
  });

  it("BR-112: a picture Cloudinary reports GPS for, whose stored file is clean, is kept (the report describes the upload)", async () => {
    const u = await upload({ file: { format: "jpg", content: fixture("clean.jpg"), metadata: { GPSLatitude: "1 deg 2' 3\" N" } } });
    expect(u.done.status, u.done.text).toBe(200);
    expect(u.done.body.item.status).toBe("ready");
  });

  it("if the stored file can't be read back for the location check, the upload stays open (502, try again)", async () => {
    cloud.failRead = true;
    try {
      const u = await upload({ file: { format: "jpg", content: fixture("clean.jpg") } });
      expect(u.done.status).toBe(502);
      expect((await row(u.id)).status).toBe("processing");
      expect(cloud.destroyed).not.toContain(u.publicId);
    } finally {
      cloud.failRead = false;
    }
  });

  it("TC-022: a cancelled or broken upload leaves no half file: abandoned or stale uploads end up failed", async () => {
    const r = await editor.call<Start>("POST", "media/uploads", { kind: "image", name: "cut-off.jpg", size: 1000, type: "image/jpeg" });
    cloud.put("image", r.body.fields.public_id, { format: "jpg" }); // a piece arrived
    expect((await editor.call("POST", `media/uploads/${r.body.id}/abandon`, { reason: "The connection to Cloudinary failed." })).status).toBe(200);
    expect(cloud.destroyed).toContain(r.body.fields.public_id);
    expect(await row(r.body.id)).toMatchObject({ status: "failed", failureReason: "The connection to Cloudinary failed." });
    expect((await editor.call("POST", `media/uploads/${r.body.id}/complete`)).status).toBe(409);

    const stale = await editor.call<Start>("POST", "media/uploads", { kind: "image", name: "forgotten.jpg", size: 1000, type: "image/jpeg" });
    await t.db.update(s.mediaAssets).set({ createdAt: new Date(Date.now() - 3 * 60 * 60_000) }).where(eq(s.mediaAssets.id, stale.body.id));
    const failed = await editor.call<{ items: { id: string; failureReason: string }[] }>("GET", "media?state=failed");
    expect(failed.body.items.find((x) => x.id === stale.body.id)?.failureReason).toBe("The upload didn't finish.");
  });

  it("Cloudinary being unreachable is a 502, and the upload stays open to retry", async () => {
    const r = await editor.call<Start>("POST", "media/uploads", { kind: "image", name: "retry.jpg", size: 1000, type: "image/jpeg" });
    const spy = vi.spyOn(cloud, "resource").mockRejectedValueOnce(new Error("network down"));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await editor.call("POST", `media/uploads/${r.body.id}/complete`)).status).toBe(502);
    spy.mockRestore();
    quiet.mockRestore();
    expect((await row(r.body.id)).status).toBe("processing");
  });
});

describe("YouTube links (FR-121)", () => {
  const oembed = vi.fn(async (input: string | URL | Request) => {
    const target = new URL(String(input)).searchParams.get("url")!;
    const id = new URL(target).searchParams.get("v")!;
    if (id === "PrivateVid1") return new Response("Unauthorized", { status: 401 });
    if (id === "MissingVid1") return new Response("Not Found", { status: 404 });
    if (id === "NetworkErr1") throw new TypeError("fetch failed");
    return Response.json({ title: `Film ${id}\u0007`, width: 480, height: 270 });
  });
  beforeAll(() => vi.stubGlobal("fetch", oembed));

  it("understands the usual link shapes and nothing else", () => {
    const ok: [string, string, boolean][] = [
      ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s", "dQw4w9WgXcQ", false],
      ["https://youtu.be/dQw4w9WgXcQ?si=abc", "dQw4w9WgXcQ", false],
      ["https://m.youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ", false],
      ["https://music.youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ", false],
      ["https://www.youtube.com/shorts/ShortsVid01", "ShortsVid01", true],
      ["https://www.youtube.com/embed/dQw4w9WgXcQ", "dQw4w9WgXcQ", false],
      ["https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ", "dQw4w9WgXcQ", false],
      ["https://www.youtube.com/live/dQw4w9WgXcQ", "dQw4w9WgXcQ", false],
      ["  https://youtube.com/watch?v=dQw4w9WgXcQ  ", "dQw4w9WgXcQ", false],
    ];
    for (const [url, id, short] of ok) expect(youtubeId(url), url).toEqual({ id, short });
    for (const bad of [
      "https://www.youtube.com.evil.example/watch?v=dQw4w9WgXcQ", "https://vimeo.com/123456", "javascript:alert(1)//youtu.be/dQw4w9WgXcQ",
      "https://youtu.be/short", "https://www.youtube.com/watch?v=dQw4w9WgXcQ<script>", "https://www.youtube.com/channel/UC123", "not a link",
    ]) expect(youtubeId(bad), bad).toBeNull();
  });

  it("adds a public or unlisted video with its title; a Short is portrait; the same video twice is refused", async () => {
    const r = await editor.call<{ item: MediaView }>("POST", "media/youtube", { url: "https://youtu.be/dQw4w9WgXcQ" });
    expect(r.status, r.text).toBe(201);
    expect(r.body.item).toMatchObject({ kind: "external_video", provider: "youtube", status: "ready", orientation: "landscape", name: "Film dQw4w9WgXcQ" });
    expect(r.body.item.embed).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0");
    expect(r.body.item.thumb).toBe("https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg");
    const again = await editor.call<{ code: string; id: string }>("POST", "media/youtube", { url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" });
    expect(again.status).toBe(409);
    expect(again.body).toMatchObject({ code: "exists", id: r.body.item.id });
    const short = await editor.call<{ item: MediaView }>("POST", "media/youtube", { url: "https://www.youtube.com/shorts/ShortsVid01" });
    expect(short.body.item.orientation).toBe("portrait");
  });

  it("TC-023: a private video, a missing one, a non-YouTube link and an unreachable YouTube are each reported", async () => {
    const priv = await editor.call<{ fields: Record<string, string>; title: string }>("POST", "media/youtube", { url: "https://www.youtube.com/watch?v=PrivateVid1" });
    expect(priv.status).toBe(422);
    expect(priv.body.fields.url).toBe("Private or not embeddable.");
    const missing = await editor.call<{ fields: Record<string, string> }>("POST", "media/youtube", { url: "https://youtu.be/MissingVid1" });
    expect(missing.status).toBe(422);
    expect(missing.body.fields.url).toBe("No video found.");
    const other = await editor.call<{ fields: Record<string, string> }>("POST", "media/youtube", { url: "https://vimeo.com/123456" });
    expect(other.status).toBe(422);
    expect(other.body.fields.url).toMatch(/Not a YouTube/);
    expect((await editor.call("POST", "media/youtube", { url: "https://youtu.be/NetworkErr1" })).status).toBe(502);
    expect(await t.db.select().from(s.mediaAssets).where(eq(s.mediaAssets.publicId, "PrivateVid1"))).toHaveLength(0);
  });
});

describe("descriptions are live at once (FR-124, BR-108, SEC-118)", () => {
  it("alt text can't be emptied while the picture is published; consent needs a note; markup stays text", async () => {
    const u = await readyImage("couple.jpg");
    await galleryItem(u.id, true);
    const base = { isDecorative: false, caption: null, credit: null, showsMinor: false, consentNote: null };
    const empty = await editor.call<{ fields: Record<string, string> }>("PATCH", `media/${u.id}`, { ...base, altText: "  " });
    expect(empty.status).toBe(422);
    expect(empty.body.fields.altText).toMatch(/Required while the picture is published/);
    const minor = await editor.call<{ fields: Record<string, string> }>("PATCH", `media/${u.id}`, { ...base, altText: "Two people", showsMinor: true });
    expect(minor.status).toBe(422);
    expect(minor.body.fields.consentNote).toBeDefined();
    const twoLines = await editor.call<{ fields: Record<string, string> }>("PATCH", `media/${u.id}`, { ...base, altText: "One\nTwo" });
    expect(twoLines.status).toBe(422);

    refreshCalls.length = 0;
    const alt = `Bride & groom <b>laughing</b> "outside"`;
    const ok = await editor.call<{ item: MediaView; refreshed: boolean }>("PATCH", `media/${u.id}`, { ...base, altText: alt, showsMinor: true, consentNote: "Parents signed the form, 2026-12-01" });
    expect(ok.status, ok.text).toBe(200);
    expect(ok.body.refreshed).toBe(true);
    expect(refreshCalls).toHaveLength(1);
    expect((await row(u.id)).consentRecordedAt).not.toBeNull();
    const $ = await page("gallery");
    const img = $(`img[src*="${u.publicId}"]`);
    expect(img.attr("alt")).toBe(alt);
    expect($("b").filter((_, el) => $(el).text() === "laughing")).toHaveLength(0);
  });

  it("a file nobody uses can be described without refreshing the site", async () => {
    const u = await readyImage("unused.jpg");
    refreshCalls.length = 0;
    const r = await editor.call<{ refreshed: unknown }>("PATCH", `media/${u.id}`, { altText: "", isDecorative: false, caption: "x", credit: null, showsMinor: false, consentNote: null });
    expect(r.status).toBe(200);
    expect(r.body.refreshed).toBeNull();
    expect(refreshCalls).toHaveLength(0);
  });
});

describe("finding files (FR-125)", () => {
  it("search, kinds, missing alt, unused and uploaded filters; lookup by id", async () => {
    const u = await readyImage("findme-sunset.jpg");
    const noAlt = await upload({ name: "no-alt.jpg" });
    const ids = async (q: string) => (await editor.call<{ items: { id: string }[]; total: number }>("GET", `media?${q}`)).body.items.map((x) => x.id);
    expect(await ids("q=FINDME")).toEqual([u.id]);
    expect(await ids("q=%25")).toEqual([]); // "%" is searched for literally
    expect(await ids("filter=missing_alt")).toContain(noAlt.id);
    expect(await ids("filter=missing_alt")).not.toContain(u.id);
    expect(await ids("filter=orphaned")).toContain(u.id);
    expect(await ids("filter=uploaded&sort=old")).toContain(u.id);
    const clips = await editor.call<{ items: MediaView[] }>("GET", "media?kind=clip&state=all");
    expect(clips.body.items.length).toBeGreaterThan(0);
    expect(clips.body.items.every((x) => x.kind === "video" || x.kind === "external_video")).toBe(true);
    const legacy = await editor.call<{ items: MediaView[]; counts: Record<string, number> }>("GET", "media?kind=image");
    expect(legacy.body.counts.ready).toBeGreaterThan(80);
    expect((await editor.call("GET", "media?sort=sideways")).status).toBe(422);
    const looked = await editor.call<{ items: MediaView[] }>("POST", "media/lookup", { ids: [u.id, "not-an-id", u.id] });
    expect(looked.body.items.map((x) => x.id)).toEqual([u.id]);
  });
});

describe("Trash and delete for good (FR-123, BR-105, BR-106)", () => {
  it("TC-025: a picture used only by a draft can't go to Trash; the answer names the draft", async () => {
    const u = await readyImage("draft-only.jpg");
    const draft = await galleryItem(u.id, false);
    const r = await editor.call<{ code: string; usages: { type: string; id: string; states: string[]; typeLabel: string }[] }>("POST", `media/${u.id}/trash`);
    expect(r.status).toBe(409);
    expect(r.body.code).toBe("in_use");
    // The draft, and its own history, which also refers to the picture.
    expect(r.body.usages).toEqual([expect.objectContaining({ type: "gallery", id: draft.id, typeLabel: "Gallery", states: ["draft", "revision"] })]);
    const detail = await editor.call<{ usages: { id: string }[]; item: MediaView }>("GET", `media/${u.id}`);
    expect(detail.body.usages.map((x) => x.id)).toEqual([draft.id]);
    expect(detail.body.item.uses).toBe(1);
  });

  it("TC-026: an unused picture goes to Trash, comes back, and only the Owner deletes it for good, from Cloudinary too", async () => {
    const u = await readyImage("unloved.jpg");
    expect((await editor.call("POST", `media/${u.id}/trash`)).status).toBe(200);
    expect((await editor.call<{ items: { id: string }[] }>("GET", "media?state=trashed")).body.items.map((x) => x.id)).toContain(u.id);
    // In Trash it can't be placed.
    const use = await editor.call<{ fields: Record<string, string> }>("POST", "content/gallery?scope=photos", { form: { mediaId: u.id, alt: null, caption: "", filterTags: [] } });
    expect(use.status).toBe(422);
    expect(use.body.fields.mediaId).toMatch(/Trash/);
    expect((await editor.call("POST", `media/${u.id}/restore`)).status).toBe(200);
    expect((await editor.call("POST", `media/${u.id}/trash`)).status).toBe(200);

    expect((await editor.call("DELETE", `media/${u.id}`, { confirm: "unloved.jpg" })).status).toBe(403);
    expect((await owner.call("DELETE", `media/${u.id}`, { confirm: "loved.jpg" })).status).toBe(422);
    const gone = await owner.call<{ ok: boolean; filesNotDeleted: number }>("DELETE", `media/${u.id}`, { confirm: "unloved.jpg" });
    expect(gone.status, gone.text).toBe(200);
    expect(gone.body.filesNotDeleted).toBe(0);
    expect(cloud.destroyed).toContain(u.publicId);
    expect(await row(u.id)).toBeUndefined();
    expect(await audits("media.purge", u.id)).toBe(1);
  });

  it("a picture in an item's history can go to Trash but not be deleted for good", async () => {
    const first = await readyImage("first-choice.jpg");
    const second = await readyImage("second-choice.jpg");
    const item = await galleryItem(first.id, false);
    const saved = await editor.call("PATCH", `content/gallery/${item.id}`, { form: { mediaId: second.id, alt: null, caption: "", filterTags: ["wedding"] } }, ifMatch(item.version));
    expect(saved.status, saved.text).toBe(200);
    expect((await editor.call("POST", `media/${first.id}/trash`)).status).toBe(200);
    const r = await owner.call<{ code: string; usages: { states: string[] }[] }>("DELETE", `media/${first.id}`, { confirm: "first-choice.jpg" });
    expect(r.status).toBe(409);
    expect(r.body.usages[0].states).toEqual(["revision"]);
    expect(cloud.destroyed).not.toContain(first.publicId);
  });

  it("deleting for good removes earlier files and size copies, and never touches files outside memorica/site/", async () => {
    const [a] = await t.db.insert(s.mediaAssets).values({
      kind: "image", status: "ready", provider: "cloudinary", publicId: "memorica/site/test/current", providerVersion: "3", format: "jpg", width: 800, height: 600,
      altText: "x", originalName: "layered.jpg", deletedAt: new Date(),
      variants: { 1600: { publicId: "memorica/site/test/current-1600", version: "3", format: "jpg" } },
      previousFiles: [
        { fileVersion: 1, provider: "cloudinary", publicId: "memorica/legacy/someone-elses", providerVersion: "1", legacyPath: null, format: "png", bytes: 1, width: 1, height: 1, variants: null, replacedAt: new Date().toISOString() },
        { fileVersion: 2, provider: "cloudinary", publicId: "memorica/site/test/older", providerVersion: "2", legacyPath: null, format: "jpg", bytes: 1, width: 1, height: 1, variants: null, replacedAt: new Date().toISOString() },
      ],
    }).returning();
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await owner.call<{ filesNotDeleted: number }>("DELETE", `media/${a.id}`, { confirm: "layered.jpg" });
    quiet.mockRestore();
    expect(r.status, r.text).toBe(200);
    expect(r.body.filesNotDeleted).toBe(1);
    expect(cloud.destroyed).toEqual(expect.arrayContaining(["memorica/site/test/current", "memorica/site/test/current-1600", "memorica/site/test/older"]));
    expect(cloud.destroyed).not.toContain("memorica/legacy/someone-elses");
    expect(await audits("media.purge_files_failed", a.id)).toBe(1);
  });
});

describe("replacing a file keeps its id and every use (FR-122, BR-107; TC-024)", () => {
  it("both published uses show the new file at once; the old one can be used again", async () => {
    const original = await readyImage("original.jpg", { format: "jpg", width: 2000, height: 1500 });
    const one = await galleryItem(original.id, true);
    const two = await galleryItem(original.id, true);
    expect(one.id).not.toBe(two.id);
    let $ = await page("gallery");
    expect($(`img[src*="${original.publicId}"]`)).toHaveLength(2);

    const fresh = await upload({ name: "retouched.png", type: "image/png", file: { format: "png", width: 2400, height: 1600, head: MAGIC.png } });
    expect(fresh.done.status).toBe(200);
    refreshCalls.length = 0;
    const r = await editor.call<{ item: MediaView; refreshed: boolean }>("POST", `media/${original.id}/replace`, { from: fresh.id });
    expect(r.status, r.text).toBe(200);
    expect(r.body.refreshed).toBe(true);
    expect(refreshCalls).toHaveLength(1);
    expect(r.body.item).toMatchObject({ id: original.id, fileVersion: 2, format: "png", width: 2400, name: "retouched.png", altText: "Alt for original.jpg" });
    expect(r.body.item.previousFiles).toEqual([expect.objectContaining({ fileVersion: 1, name: "original.jpg", format: "jpg", width: 2000 })]);
    expect(await row(fresh.id)).toBeUndefined();
    $ = await page("gallery");
    expect($(`img[src*="${fresh.publicId}"]`)).toHaveLength(2);
    expect($(`img[src*="${original.publicId}"]`)).toHaveLength(0);
    expect($(`img[src*="${fresh.publicId}"]`).first().attr("alt")).toBe("Alt for original.jpg");
    expect(await audits("media.replace", original.id)).toBe(1);

    const back = await editor.call<{ item: MediaView }>("POST", `media/${original.id}/revert`, { fileVersion: 1 });
    expect(back.status, back.text).toBe(200);
    expect(back.body.item).toMatchObject({ fileVersion: 3, format: "jpg", width: 2000, name: "original.jpg" });
    expect((await row(original.id)).mime).toBe("image/jpeg");
    expect(back.body.item.previousFiles.map((p) => p.fileVersion)).toEqual([2]);
    $ = await page("gallery");
    expect($(`img[src*="${original.publicId}"]`)).toHaveLength(2);
    expect(cloud.destroyed).not.toContain(original.publicId);
  });

  it("refuses a different kind, a file that's already used, or one that isn't a fresh upload", async () => {
    const target = await readyImage("target.jpg");
    const video = await upload({ kind: "video", file: { format: "mp4", duration: 5, head: MAGIC.mp4 } });
    expect((await editor.call("POST", `media/${target.id}/replace`, { from: video.id })).status).toBe(422);
    const used = await readyImage("used-elsewhere.jpg");
    await galleryItem(used.id, false);
    expect((await editor.call("POST", `media/${target.id}/replace`, { from: used.id })).status).toBe(409);
    const [legacy] = await t.db.select().from(s.mediaAssets).where(and(eq(s.mediaAssets.kind, "image"), isNotNull(s.mediaAssets.legacyPath))).limit(1);
    expect(legacy.legacyPath).not.toBeNull();
    expect((await editor.call("POST", `media/${target.id}/replace`, { from: legacy.id })).status).toBe(409);
    expect((await editor.call("POST", `media/${target.id}/replace`, { from: target.id })).status).toBe(422);
    expect((await editor.call("POST", `media/${target.id}/revert`, { fileVersion: 9 })).status).toBe(404);
  });
});

describe("how uploaded pictures are served (BR-111)", () => {
  const asset = (width: number, height: number) => ({
    id: "00000000-0000-4000-8000-000000000001", kind: "image", status: "ready", provider: "cloudinary", publicId: "memorica/site/uploads/abc",
    providerVersion: "17", format: "jpg", width, height, legacyPath: null, variants: null, legacyVariants: null, altText: "A", isDecorative: false,
  }) as unknown as typeof s.mediaAssets.$inferSelect;
  const at = (w: number) => `https://res.cloudinary.com/test-cloud/image/upload/c_limit,w_${w},f_auto,q_auto/v17/memorica/site/uploads/abc.jpg`;

  it("resized copies at 480, 800, 1200, 1800 and 2560 px, never larger than the file", () => {
    expect(toImg(asset(4000, 3000), null)).toEqual({
      src: at(1800), alt: "A", width: 1800, height: 1350,
      srcSet: [480, 800, 1200, 1800, 2560].map((w) => `${at(w)} ${w}w`).join(", "),
    });
    expect(toImg(asset(1000, 1500), "")).toEqual({ src: at(1800), alt: "", width: 1000, height: 1500, srcSet: `${at(480)} 480w, ${at(800)} 800w, ${at(1000)} 1000w` });
    expect(toImg(asset(400, 300), null).srcSet).toBeNull();
  });
});
