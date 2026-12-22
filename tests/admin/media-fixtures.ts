/**
 * Small files for the location checks (BR-112): MP4 boxes and EXIF/XMP blocks
 * built byte by byte, plus real files from ffmpeg in tests/fixtures/media
 * (phone-location.mp4 carries the tags an iPhone or Android phone writes:
 * com.apple.quicktime.location.ISO6709 in moov/meta and ©xyz in moov/udta;
 * gps.jpg carries a dummy EXIF GPS block, 1°2'3" N 4°5'6" E).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const FIXTURES = join(process.cwd(), "tests", "fixtures", "media");
export const fixture = (name: string) => new Uint8Array(readFileSync(join(FIXTURES, name)));

export const ascii = (s: string) => new Uint8Array([...s].map((c) => c.charCodeAt(0)));
export const u32be = (n: number) => new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
export const concat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

/** An MP4 box: size, four-character type, contents. */
export const box = (type: string, ...parts: Uint8Array[]) => {
  const body = concat(...parts);
  return concat(u32be(8 + body.length), ascii(type), body);
};
/** A full box (version and flags first). */
export const fullBox = (type: string, ...parts: Uint8Array[]) => box(type, new Uint8Array(4), ...parts);

/** A track whose only sample entry has this type (e.g. "avc1", or "gpmd" for a GoPro GPS track). */
export const track = (entryType: string, entryBody: Uint8Array = new Uint8Array(8)) =>
  box("trak", box("mdia", box("minf", box("stbl", fullBox("stsd", u32be(1), box(entryType, entryBody))))));

/** QuickTime metadata (moov/meta) listing these keys, as iPhones write it. */
export const quicktimeMeta = (...keys: string[]) =>
  box("meta",
    fullBox("hdlr", new Uint8Array(4), ascii("mdta"), new Uint8Array(12), new Uint8Array(1)),
    fullBox("keys", u32be(keys.length), ...keys.map((k) => concat(u32be(8 + k.length), ascii("mdta"), ascii(k)))),
    box("ilst", ...keys.map((_, i) => box(String.fromCharCode(0, 0, 0, i + 1), box("data", u32be(1), u32be(0), ascii("+01.0341+004.0850/"))))));

/** A complete small MP4: ftyp, moov (mvhd, a video track, extra boxes), extra top-level boxes, mdat. */
export function mp4(o: { moov?: Uint8Array[]; top?: Uint8Array[]; moovLast?: boolean } = {}) {
  const ftyp = box("ftyp", ascii("isom"), u32be(512), ascii("isomiso2mp41"));
  const moov = box("moov", fullBox("mvhd", new Uint8Array(96)), track("avc1"), ...(o.moov ?? []));
  const mdat = box("mdat", new Uint8Array(64).fill(0x55));
  return o.moovLast ? concat(ftyp, ...(o.top ?? []), mdat, moov) : concat(ftyp, moov, ...(o.top ?? []), mdat);
}

export const MINIMAL_MP4 = mp4();

/** A TIFF (EXIF) block whose first directory points to a GPS directory with these tags. */
export function exifTiff(o: { bigEndian?: boolean; gpsTags?: number[] } = {}) {
  const le = !o.bigEndian;
  const tags = o.gpsTags ?? [0, 1, 2, 3, 4];
  const b = new Uint8Array(26 + 6 + tags.length * 12);
  const v = new DataView(b.buffer);
  b.set(ascii(le ? "II" : "MM"), 0);
  v.setUint16(2, 42, le);
  v.setUint32(4, 8, le);
  v.setUint16(8, 1, le); // IFD0: one entry, the GPS pointer
  v.setUint16(10, 0x8825, le);
  v.setUint16(12, 4, le);
  v.setUint32(14, 1, le);
  v.setUint32(18, 26, le);
  v.setUint32(22, 0, le);
  v.setUint16(26, tags.length, le); // GPS directory
  tags.forEach((tag, i) => {
    const e = 28 + i * 12;
    v.setUint16(e, tag, le);
    v.setUint16(e + 2, tag === 0 ? 1 : 2, le);
    v.setUint32(e + 4, tag === 0 ? 4 : 2, le);
    v.setUint32(e + 8, tag === 0 ? 0x02030000 : 0x4e000000, le);
  });
  return b;
}

/** A PNG made of a signature and these chunks (CRCs are not checked by the scanner, so zeros). */
export const png = (...chunks: [string, Uint8Array][]) =>
  concat(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), ...chunks.map(([type, data]) => concat(u32be(data.length), ascii(type), data, new Uint8Array(4))));

export const zTXt = (keyword: string, text: string | Uint8Array): [string, Uint8Array] =>
  ["zTXt", concat(ascii(keyword), new Uint8Array([0, 0]), new Uint8Array(deflateSync(typeof text === "string" ? Buffer.from(text, "latin1") : text)))];

export const XMP_GPS = `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF><rdf:Description exif:GPSLatitude="1,2.05N" exif:GPSLongitude="4,5.1E"/></rdf:RDF></x:xmpmeta>`;

/** ImageMagick's hex text form of an EXIF profile. */
export const rawProfile = (bytes: Uint8Array) => `\nexif\n${String(bytes.length).padStart(8)}\n${Buffer.from(bytes).toString("hex").replace(/(.{72})/g, "$1\n")}\n`;
