/**
 * Width and height of a picture read from its first bytes (PNG, JPEG, WebP,
 * AVIF), without decoding it. The browser uses it to refuse pictures larger
 * than BR-110 allows (12,000 px per side) before sending anything; the
 * server repeats the check with the numbers it is given. Null when the
 * header isn't within the bytes given.
 */
export function imageSize(b: Uint8Array): { width: number; height: number } | null {
  const u16be = (i: number) => (b[i] << 8) | b[i + 1];
  const u32be = (i: number) => b[i] * 0x1000000 + ((b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]);
  const u16le = (i: number) => b[i] | (b[i + 1] << 8);
  const u24le = (i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
  const ascii = (i: number, text: string) => i + text.length <= b.length && [...text].every((c, k) => b[i + k] === c.charCodeAt(0));

  // PNG: the IHDR chunk comes first.
  if (b[0] === 0x89 && ascii(1, "PNG") && ascii(12, "IHDR") && b.length >= 24) return { width: u32be(16), height: u32be(20) };

  // JPEG: walk the segments to the first frame header (SOFn).
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      if (marker === 0xff) { i += 1; continue; }
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) { i += 2; continue; }
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: u16be(i + 7), height: u16be(i + 5) };
      }
      i += 2 + u16be(i + 2);
    }
    return null;
  }

  // WebP: lossy, lossless or extended.
  if (ascii(0, "RIFF") && ascii(8, "WEBP")) {
    if (ascii(12, "VP8 ") && b.length >= 30) return { width: u16le(26) & 0x3fff, height: u16le(28) & 0x3fff };
    if (ascii(12, "VP8L") && b.length >= 25) {
      const bits = (b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24)) >>> 0;
      return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
    if (ascii(12, "VP8X") && b.length >= 30) return { width: u24le(24) + 1, height: u24le(27) + 1 };
    return null;
  }

  // AVIF: the first image spatial extents ("ispe") property.
  if (ascii(4, "ftyp")) {
    for (let i = 8; i + 16 <= b.length; i++) {
      if (b[i] === 0x69 && ascii(i, "ispe")) return { width: u32be(i + 8), height: u32be(i + 12) };
    }
  }
  return null;
}
