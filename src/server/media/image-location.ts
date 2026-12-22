/**
 * Location (GPS) data left in a stored picture (BR-112, TC-021). Checks the
 * bytes Cloudinary actually serves, never its metadata report (which, the
 * Sprint 6 live test showed, describes the file as uploaded):
 * - EXIF: JPEG APP1, PNG eXIf, WebP EXIF and AVIF Exif items all hold a TIFF
 *   block; any TIFF block whose first directory points to a GPS directory
 *   with entries counts;
 * - XMP: GPS properties (exif:GPSLatitude, exif:GPSLongitude), as plain text
 *   or inside compressed PNG text chunks (also ImageMagick's hex-encoded
 *   "Raw profile type exif").
 */
import { inflateSync } from "node:zlib";

const XMP_GPS = ["GPSLatitude", "GPSLongitude"];

/** Whether the TIFF block starting at `at` has a GPS directory with entries besides its version. */
function tiffHasGps(b: Uint8Array, at: number): boolean {
  const le = b[at] === 0x49;
  const r16 = (p: number) => (le ? b[p] | (b[p + 1] << 8) : (b[p] << 8) | b[p + 1]);
  const r32 = (p: number) => (le ? b[p] + (b[p + 1] << 8) + (b[p + 2] << 16) + b[p + 3] * 2 ** 24 : b[p] * 2 ** 24 + (b[p + 1] << 16) + (b[p + 2] << 8) + b[p + 3]);
  const ifd = (offset: number) => {
    const p = at + offset;
    if (offset < 8 || p + 2 > b.length) return null;
    const n = r16(p);
    if (n === 0 || n > 1000 || p + 2 + n * 12 > b.length) return null;
    const entries: { tag: number; value: number }[] = [];
    for (let i = 0; i < n; i++) {
      const e = p + 2 + i * 12;
      const type = r16(e + 2);
      if (type < 1 || type > 13) return null; // not a real directory
      entries.push({ tag: r16(e), value: r32(e + 8) });
    }
    return entries;
  };
  const ifd0 = ifd(r32(at + 4));
  const pointer = ifd0?.find((e) => e.tag === 0x8825);
  if (!pointer) return false;
  const gps = ifd(pointer.value);
  // A pointer to an unreadable GPS directory still counts: better to refuse than to guess.
  return gps === null || gps.some((e) => e.tag !== 0x0000);
}

function hasTiffGps(b: Uint8Array): boolean {
  for (let i = 0; i + 8 <= b.length; i++) {
    const le = b[i] === 0x49 && b[i + 1] === 0x49 && b[i + 2] === 0x2a && b[i + 3] === 0x00;
    const be = b[i] === 0x4d && b[i + 1] === 0x4d && b[i + 2] === 0x00 && b[i + 3] === 0x2a;
    if ((le || be) && tiffHasGps(b, i)) return true;
  }
  return false;
}

const hasXmpGps = (b: Uint8Array) => {
  const buf = Buffer.from(b.buffer, b.byteOffset, b.byteLength);
  return XMP_GPS.some((t) => buf.includes(t, 0, "latin1"));
};

/** ImageMagick's text profile: "\n<name>\n<length>\n<hex lines>"; returns the hex digits. */
const rawProfileHex = (text: Buffer) => text.toString("latin1").split("\n").slice(3).join("").replace(/[^0-9a-f]/gi, "");

/** PNG text chunks worth a second look: compressed ones inflated, hex profiles decoded. */
function pngCompressedText(b: Uint8Array): Uint8Array[] {
  const out: Uint8Array[] = [];
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!sig.every((x, i) => b[i] === x)) return out;
  const buf = Buffer.from(b.buffer, b.byteOffset, b.byteLength);
  for (let p = 8; p + 12 <= buf.length; ) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString("latin1", p + 4, p + 8);
    const data = buf.subarray(p + 8, Math.min(buf.length, p + 8 + len));
    p += 12 + len;
    if (type !== "zTXt" && type !== "iTXt" && type !== "tEXt") continue;
    const nul = data.indexOf(0);
    if (nul < 0) continue;
    const keyword = data.toString("latin1", 0, nul);
    if (type === "tEXt") {
      if (/^Raw profile type/i.test(keyword)) out.push(Buffer.from(rawProfileHex(data.subarray(nul + 1)), "hex"));
      continue;
    }
    let compressed: Buffer | null = null;
    if (type === "zTXt") compressed = data.subarray(nul + 2);
    else if (data[nul + 1] === 1) {
      // iTXt: flag, method, language\0, translated keyword\0, text
      const lang = data.indexOf(0, nul + 3);
      const translated = lang < 0 ? -1 : data.indexOf(0, lang + 1);
      if (translated >= 0) compressed = data.subarray(translated + 1);
    }
    if (!compressed) continue;
    try {
      const text = inflateSync(compressed);
      out.push(text);
      if (/^Raw profile type/i.test(keyword)) out.push(Buffer.from(rawProfileHex(text), "hex"));
    } catch {
      // Not valid compressed data: nothing to check.
    }
  }
  return out;
}

/** True when the picture's bytes still carry GPS coordinates. */
export function imageHasLocation(b: Uint8Array): boolean {
  if (hasTiffGps(b) || hasXmpGps(b)) return true;
  return pngCompressedText(b).some((t) => hasTiffGps(t) || hasXmpGps(t));
}
