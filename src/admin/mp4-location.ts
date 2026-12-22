/**
 * Location data in MP4 videos (BR-112, SEC-118), handled without re-encoding.
 *
 * Phones store where a video was taken in metadata boxes:
 * - udta/©xyz (Android, older iPhones) and udta/loci (3GPP);
 * - meta with keys such as com.apple.quicktime.location.ISO6709 (iPhone);
 * action cameras and some apps add a whole GPS track instead (sample entries
 * "gpmd", "camm", or "mebx" with location keys).
 *
 * - `findMp4Location` (server, on the stored file) reports what it finds.
 * - `stripMp4Location` (browser, before upload) turns every udta and meta box
 *   into a "free" box of the same size with zeroed contents. Players skip free
 *   boxes and no offset changes, so picture and sound stay byte-for-byte the
 *   same. A GPS track can't be removed this way; the file is refused instead.
 *
 * Shared by the browser and the server: no Node or DOM-only APIs.
 */

/** Reads bytes [start, end) of the file. */
export type Reader = (start: number, end: number) => Promise<Uint8Array>;

type Box = { type: string; start: number; size: number; header: number };

/** Boxes larger than this are not read whole (a moov box is normally well under 10 MB). */
export const MAX_BOX_READ = 64 * 1024 * 1024;
const GPS_TRACKS = new Set(["gpmd", "camm"]);
const LOCATION_BOXES = new Set(["\u00a9xyz", "loci"]);
const LOCATION_TEXT = ["location", "iso6709", "\u00a9xyz"];

const u32 = (b: Uint8Array, p: number) => b[p] * 2 ** 24 + (b[p + 1] << 16) + (b[p + 2] << 8) + b[p + 3];
const type4 = (b: Uint8Array, p: number) => String.fromCharCode(b[p], b[p + 1], b[p + 2], b[p + 3]);

/**
 * The box whose header starts at `p` in `b`. `limit` is where the box must
 * end at the latest (its parent's end); null if the header is malformed.
 */
function header(b: Uint8Array, p: number, limit: number, base = 0): Box | null {
  if (p + 8 > b.length) return null;
  let size = u32(b, p);
  let head = 8;
  if (size === 1) {
    if (p + 16 > b.length) return null;
    size = u32(b, p + 8) * 2 ** 32 + u32(b, p + 12);
    head = 16;
  } else if (size === 0) {
    size = limit - (base + p);
  }
  if (size < head || base + p + size > limit) return null;
  return { type: type4(b, p + 4), start: base + p, size, header: head };
}

/** Child boxes of an in-memory buffer between `from` and `end`. */
function childrenOf(b: Uint8Array, from: number, end: number): Box[] {
  const out: Box[] = [];
  for (let p = from; p + 8 <= end; ) {
    const box = header(b, p, end);
    if (!box) break;
    out.push(box);
    p += box.size;
  }
  return out;
}

/** Top-level boxes of the file, reading only their headers. */
async function topLevel(read: Reader, size: number): Promise<Box[]> {
  const out: Box[] = [];
  for (let p = 0; p + 8 <= size; ) {
    const head = await read(p, Math.min(size, p + 16));
    const box = header(head, 0, size, p);
    if (!box) break;
    out.push(box);
    p += box.size;
  }
  return out;
}

function hasText(b: Uint8Array, from: number, to: number, needles: string[]): boolean {
  let s = "";
  for (let i = from; i < to; i++) s += String.fromCharCode(b[i]);
  s = s.toLowerCase();
  return needles.some((n) => s.includes(n));
}

/** Whether a udta or meta box (held in `b`) contains location data. */
function metaHasLocation(b: Uint8Array, box: Box): boolean {
  const from = box.start + box.header;
  const to = box.start + box.size;
  if (box.type === "udta" && childrenOf(b, from, to).some((c) => LOCATION_BOXES.has(c.type))) return true;
  return hasText(b, from, to, LOCATION_TEXT);
}

type SampleEntry = { type: string; start: number; end: number };

/** udta/meta boxes and the tracks' sample entries inside one moov box held in memory. */
function scanMoov(moov: Uint8Array): { metaBoxes: Box[]; sampleEntries: SampleEntry[] } {
  const metaBoxes: Box[] = [];
  const sampleEntries: SampleEntry[] = [];
  const root = header(moov, 0, moov.length);
  if (!root) return { metaBoxes, sampleEntries };
  const walk = (from: number, end: number, depth: number) => {
    for (const c of childrenOf(moov, from, end)) {
      const inner = c.start + c.header;
      if (c.type === "udta" || c.type === "meta") metaBoxes.push(c);
      else if (c.type === "stsd") {
        // A full box: version and flags (4 bytes), entry count (4), then the sample entries.
        for (const e of childrenOf(moov, inner + 8, c.start + c.size)) sampleEntries.push({ type: e.type, start: e.start, end: e.start + e.size });
      } else if (depth < 6 && ["trak", "mdia", "minf", "stbl", "edts"].includes(c.type)) walk(inner, c.start + c.size, depth + 1);
    }
  };
  walk(root.header, root.size, 0);
  return { metaBoxes, sampleEntries };
}

const isGpsTrack = (moov: Uint8Array, e: SampleEntry) =>
  GPS_TRACKS.has(e.type) || (e.type === "mebx" && hasText(moov, e.start + 8, e.end, ["location", "iso6709"]));

export type Mp4Finding = null | "location" | "gps-track" | "unreadable";

/**
 * Whether the stored video still says where it was taken. "unreadable": the
 * file's structure couldn't be followed far enough to be sure.
 */
export async function findMp4Location(read: Reader, size: number): Promise<Mp4Finding> {
  const boxes = await topLevel(read, size);
  const moovBoxes = boxes.filter((b) => b.type === "moov");
  if (!moovBoxes.length) return "unreadable";
  for (const b of boxes) {
    if (b.type !== "udta" && b.type !== "meta") continue;
    if (b.size > MAX_BOX_READ) return "unreadable";
    const bytes = await read(b.start, b.start + b.size);
    if (metaHasLocation(bytes, { ...b, start: 0 })) return "location";
  }
  for (const m of moovBoxes) {
    if (m.size > MAX_BOX_READ) return "unreadable";
    const moov = await read(m.start, m.start + m.size);
    const { metaBoxes, sampleEntries } = scanMoov(moov);
    if (sampleEntries.some((e) => isGpsTrack(moov, e))) return "gps-track";
    if (metaBoxes.some((b) => metaHasLocation(moov, b))) return "location";
  }
  return null;
}

/** Overwrites a box in place with a "free" box of the same size and zeroed contents. */
function blank(b: Uint8Array, box: Box) {
  b.set([0x66, 0x72, 0x65, 0x65], box.start + 4); // "free"
  b.fill(0, box.start + box.header, box.start + box.size);
}

export type StripResult =
  | { ok: true; blob: Blob; blanked: number }
  | { ok: false; reason: "gps-track" | "unreadable" };

/**
 * Blanks the metadata boxes that hold location (and other tags such as the
 * device model) in an MP4 file, before upload. The result has the same size.
 */
export async function stripMp4Location(file: Blob): Promise<StripResult> {
  const read = async (start: number, end: number) => new Uint8Array(await file.slice(start, end).arrayBuffer());
  const boxes = await topLevel(read, file.size);
  if (!boxes.some((b) => b.type === "moov")) return { ok: false, reason: "unreadable" };
  const parts: BlobPart[] = [];
  let at = 0;
  let blanked = 0;
  for (const b of boxes) {
    if (b.type !== "udta" && b.type !== "meta" && b.type !== "moov") continue;
    if (b.size > MAX_BOX_READ) return { ok: false, reason: "unreadable" };
    const bytes = await read(b.start, b.start + b.size);
    if (b.type === "moov") {
      const { metaBoxes, sampleEntries } = scanMoov(bytes);
      if (sampleEntries.some((e) => isGpsTrack(bytes, e))) return { ok: false, reason: "gps-track" };
      if (!metaBoxes.length) continue;
      for (const m of metaBoxes) blank(bytes, m);
      blanked += metaBoxes.length;
    } else {
      blank(bytes, { ...b, start: 0 });
      blanked++;
    }
    if (b.start > at) parts.push(file.slice(at, b.start));
    parts.push(bytes);
    at = b.start + b.size;
  }
  if (!blanked) return { ok: true, blob: file, blanked: 0 };
  if (at < file.size) parts.push(file.slice(at));
  const blob = new Blob(parts, { type: file.type || "video/mp4" });
  return blob.size === file.size ? { ok: true, blob, blanked } : { ok: false, reason: "unreadable" };
}
