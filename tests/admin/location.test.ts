/**
 * BR-112 / SEC-118 / TC-021: location data in uploads, checked on the bytes.
 * - pictures: Cloudinary clears metadata on arrival (fl_force_strip); the
 *   server then scans the stored file for EXIF or XMP GPS;
 * - videos: the browser blanks the MP4 metadata boxes before upload (same
 *   size, picture and sound untouched); the server scans the stored file.
 */
import { describe, expect, it } from "vitest";
import { findMp4Location, stripMp4Location, type Reader } from "@/admin/mp4-location";
import { imageHasLocation } from "@/server/media/image-location";
import {
  ascii, box, concat, exifTiff, fixture, fullBox, mp4, png, quicktimeMeta, rawProfile, track, u32be, XMP_GPS, zTXt,
} from "./media-fixtures";

const reader = (b: Uint8Array): Reader => async (start, end) => b.slice(start, end);
const find = (b: Uint8Array) => findMp4Location(reader(b), b.length);
const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());
const indexOf = (b: Uint8Array, text: string) => Buffer.from(b).indexOf(text, 0, "latin1");

describe("MP4 location (videos are not re-encoded)", () => {
  it("finds the location an iPhone or Android phone writes (real ffmpeg file), and the blanked copy has none", async () => {
    const original = fixture("phone-location.mp4");
    expect(await find(original)).toBe("location");
    const r = await stripMp4Location(new Blob([original]));
    if (!r.ok) throw new Error(r.reason);
    expect(r.blanked).toBeGreaterThan(0);
    const out = await bytesOf(r.blob);
    expect(out.length).toBe(original.length);
    expect(await find(out)).toBeNull();
    for (const text of ["+01.0341+004.0850", "ISO6709", "Fixture"]) {
      expect(indexOf(original, text)).toBeGreaterThan(-1);
      expect(indexOf(out, text), text).toBe(-1);
    }
    // Picture data (mdat) is byte-for-byte the same; only metadata boxes changed.
    const mdat = indexOf(original, "mdat");
    expect(indexOf(out, "mdat")).toBe(mdat);
    expect(Buffer.from(out.slice(mdat - 4)).equals(Buffer.from(original.slice(mdat - 4)))).toBe(true);
    expect(Buffer.from(out.slice(0, 8)).equals(Buffer.from(original.slice(0, 8)))).toBe(true);
  });

  it("finds nothing in a file without location; blanking its empty tag box keeps it the same size", async () => {
    const clean = fixture("clean.mp4"); // ffmpeg still writes moov/udta/meta with an empty tag list
    expect(await find(clean)).toBeNull();
    const r = await stripMp4Location(new Blob([clean]));
    if (!r.ok) throw new Error(r.reason);
    expect(r.blanked).toBe(1);
    expect((await bytesOf(r.blob)).length).toBe(clean.length);
    const bare = mp4();
    const same = await stripMp4Location(new Blob([bare]));
    expect(same.ok && same.blanked).toBe(0);
  });

  const located: [string, Uint8Array<ArrayBuffer>][] = [
    ["udta/©xyz (Android)", mp4({ moov: [box("udta", box("\u00a9xyz", ascii("\u0000\u0012\u0015\u00c7+01.0341+004.0850/")))] })],
    ["udta/loci (3GPP)", mp4({ moov: [box("udta", fullBox("loci", new Uint8Array(20)))] })],
    ["moov/meta keys (iPhone)", mp4({ moov: [quicktimeMeta("com.apple.quicktime.make", "com.apple.quicktime.location.ISO6709")] })],
    ["meta inside a track", mp4({ moov: [box("trak", box("meta", fullBox("hdlr", new Uint8Array(20)), ascii("com.apple.quicktime.location.ISO6709")))] })],
    ["a top-level udta, moov last", mp4({ top: [box("udta", box("\u00a9xyz", ascii("+01+004/")))], moovLast: true })],
  ];
  for (const [name, file] of located) {
    it(`finds and blanks ${name}`, async () => {
      expect(await find(file)).toBe("location");
      const r = await stripMp4Location(new Blob([file]));
      if (!r.ok) throw new Error(r.reason);
      const out = await bytesOf(r.blob);
      expect(out.length).toBe(file.length);
      expect(await find(out)).toBeNull();
    });
  }

  it("does not mistake ordinary words for location (a title with 'velocity')", async () => {
    expect(await find(mp4({ moov: [box("udta", box("\u00a9nam", ascii("Velocity edit")))] }))).toBeNull();
  });

  it("refuses GPS tracks it can't remove without re-encoding (GoPro gpmd, camm, mebx with location keys)", async () => {
    for (const t of [track("gpmd"), track("camm"), track("mebx", concat(new Uint8Array(8), fullBox("keys", ascii("mdtacom.apple.quicktime.location.ISO6709"))))]) {
      const file = mp4({ moov: [t] });
      expect(await find(file)).toBe("gps-track");
      expect(await stripMp4Location(new Blob([file]))).toEqual({ ok: false, reason: "gps-track" });
    }
    expect(await find(mp4({ moov: [track("mebx", ascii("com.apple.quicktime.camera.focal_length"))] }))).toBeNull();
  });

  it("handles 64-bit box sizes and says 'unreadable' when there's no moov or the structure breaks", async () => {
    const big = concat(u32be(1), ascii("mdat"), u32be(0), u32be(16 + 32), new Uint8Array(32));
    const file = concat(box("ftyp", ascii("isom")), big, box("moov", fullBox("mvhd", new Uint8Array(96)), box("udta", box("\u00a9xyz", ascii("+1+4/")))));
    expect(await find(file)).toBe("location");
    expect(await find(concat(box("ftyp", ascii("isom")), box("mdat", new Uint8Array(32))))).toBe("unreadable");
    expect(await find(concat(box("ftyp", ascii("isom")), u32be(9999), ascii("moov")))).toBe("unreadable");
    expect(await stripMp4Location(new Blob([ascii("not a video at all")]))).toEqual({ ok: false, reason: "unreadable" });
  });
});

describe("picture location (TC-021)", () => {
  it("finds the dummy GPS block in a real JPEG and nothing in a clean one", () => {
    expect(imageHasLocation(fixture("gps.jpg"))).toBe(true);
    expect(imageHasLocation(fixture("clean.jpg"))).toBe(false);
  });

  it("finds EXIF GPS in every format's container, big- or little-endian", () => {
    expect(imageHasLocation(png(["IHDR", new Uint8Array(13)], ["eXIf", exifTiff()], ["IDAT", new Uint8Array(20)]))).toBe(true);
    const webp = concat(ascii("RIFF"), u32be(0), ascii("WEBPVP8X"), new Uint8Array(14), ascii("EXIF"), u32be(0), exifTiff({ bigEndian: true }));
    expect(imageHasLocation(webp)).toBe(true);
    expect(imageHasLocation(concat(box("ftyp", ascii("avif")), box("mdat", ascii("\u0000\u0000\u0000\u0006Exif\u0000\u0000"), exifTiff())))).toBe(true);
  });

  it("finds XMP GPS, plain or in compressed PNG text, and ImageMagick's hex EXIF profile", () => {
    expect(imageHasLocation(concat(new Uint8Array([0xff, 0xd8]), ascii(XMP_GPS)))).toBe(true);
    expect(imageHasLocation(png(["IHDR", new Uint8Array(13)], zTXt("XML:com.adobe.xmp", XMP_GPS)))).toBe(true);
    expect(imageHasLocation(png(["IHDR", new Uint8Array(13)], zTXt("Raw profile type exif", rawProfile(concat(ascii("Exif\u0000\u0000"), exifTiff())))))).toBe(true);
    expect(imageHasLocation(png(["IHDR", new Uint8Array(13)], ["tEXt", concat(ascii("Raw profile type exif\u0000"), ascii(rawProfile(exifTiff())))]))).toBe(true);
  });

  it("does not flag a GPS directory holding only its version, or random bytes that look like a TIFF start", () => {
    expect(imageHasLocation(concat(new Uint8Array([0xff, 0xd8]), exifTiff({ gpsTags: [0] })))).toBe(false);
    const noise = new Uint8Array(4096).map((_, i) => (i * 7919) % 251);
    noise.set(ascii("II*\u0000"), 100);
    noise.set(ascii("MM\u0000*"), 2000);
    expect(imageHasLocation(noise)).toBe(false);
  });
});
