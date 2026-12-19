/** Reads pixel size from WebP/PNG/JPEG headers, without an image library. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export type ImageInfo = { width: number; height: number; bytes: number; mime: string; format: string; sha256: string };

function webpSize(b: Buffer): [number, number] {
  const chunk = b.toString("ascii", 12, 16);
  if (chunk === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (chunk === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (chunk === "VP8L") {
    const bits = b.readUInt32LE(21);
    return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
  }
  throw new Error(`unknown WebP chunk ${chunk}`);
}

function jpegSize(b: Buffer): [number, number] {
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) throw new Error("bad JPEG marker");
    const marker = b[i + 1];
    const len = b.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    }
    i += 2 + len;
  }
  throw new Error("JPEG size not found");
}

export function readImageInfo(file: string): ImageInfo {
  const b = readFileSync(file);
  const sha256 = createHash("sha256").update(b).digest("hex");
  let size: [number, number];
  let mime: string;
  let format: string;
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
    size = webpSize(b); mime = "image/webp"; format = "webp";
  } else if (b.readUInt32BE(0) === 0x89504e47) {
    size = [b.readUInt32BE(16), b.readUInt32BE(20)]; mime = "image/png"; format = "png";
  } else if (b[0] === 0xff && b[1] === 0xd8) {
    size = jpegSize(b); mime = "image/jpeg"; format = "jpg";
  } else {
    throw new Error(`${file}: not a WebP, PNG or JPEG file`);
  }
  return { width: size[0], height: size[1], bytes: b.length, mime, format, sha256 };
}
