"use client";
/**
 * Sending a file (FR-120, FR-121): checks in the browser first (size, type by
 * the file's first bytes), then signed parameters from the server, then
 * straight to Cloudinary (in pieces above 20 MB), then the server checks what
 * arrived. Videos have their metadata boxes blanked first (location data,
 * BR-112; same size, no re-encoding, see src/admin/mp4-location.ts); Cloudinary
 * clears the metadata of pictures on arrival. The browser checks only save
 * time; the server repeats every one of them on the stored file.
 */
import { imageSize } from "@/admin/image-size";
import { stripMp4Location } from "@/admin/mp4-location";
import type { MediaView } from "@/server/media/library";
import { api } from "./api";

const MB = 1024 * 1024;
export const CLIENT_LIMITS = { image: 10 * MB, video: 100 * MB, imageSide: 12_000 };
export const ACCEPT = { image: "image/jpeg,image/png,image/webp,image/avif", video: "video/mp4" };

type Start = { id: string; uploadUrl: string; fields: Record<string, string>; chunkBytes: number; chunkAbove: number };
export type UploadOutcome = { ok: true; item: MediaView } | { ok: false; error: string };

const mb = (n: number) => `${Math.round((n / MB) * 10) / 10} MB`;

async function head(file: Blob, n = 16): Promise<Uint8Array> {
  return new Uint8Array(await file.slice(0, n).arrayBuffer());
}
const has = (b: Uint8Array, text: string, at: number) => [...text].every((c, i) => b[at + i] === c.charCodeAt(0));

/** What the file really is, from its first bytes (the name and the browser's guess are not trusted). */
export async function sniff(file: Blob): Promise<"jpg" | "png" | "webp" | "avif" | "mp4" | null> {
  const b = await head(file);
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b[0] === 0x89 && has(b, "PNG", 1)) return "png";
  if (has(b, "RIFF", 0) && has(b, "WEBP", 8)) return "webp";
  if (has(b, "ftyp", 4) && (has(b, "avif", 8) || has(b, "avis", 8))) return "avif";
  if (has(b, "ftyp", 4)) return "mp4";
  return null;
}

type Checked = { kind: "image" | "video"; type: string; width?: number; height?: number };

export async function checkFile(file: File): Promise<Checked | { error: string }> {
  if (file.size === 0) return { error: `${file.name} is empty (0 bytes).` };
  const real = await sniff(file);
  if (!real) return { error: `${file.name}: not a JPEG, PNG, WebP or AVIF picture or an MP4 video.` };
  const kind = real === "mp4" ? "video" : "image";
  if (file.size > CLIENT_LIMITS[kind]) {
    return { error: `${file.name} is ${mb(file.size)}; ${kind === "image" ? "pictures" : "videos"} can be at most ${mb(CLIENT_LIMITS[kind])}.${kind === "video" ? " Put longer films on YouTube (unlisted) and add the link instead." : ""}` };
  }
  const type = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif", mp4: "video/mp4" }[real];
  if (kind === "image") {
    const size = imageSize(new Uint8Array(await file.slice(0, 512 * 1024).arrayBuffer()));
    if (size && Math.max(size.width, size.height) > CLIENT_LIMITS.imageSide) {
      return { error: `${file.name} is ${size.width.toLocaleString("en")} × ${size.height.toLocaleString("en")} px; pictures can be at most ${CLIENT_LIMITS.imageSide.toLocaleString("en")} px on each side.` };
    }
    if (size) return { kind, type, width: size.width, height: size.height };
  }
  return { kind, type };
}

function post(url: string, form: FormData, headers: Record<string, string>, onProgress: (loaded: number) => void, signal?: AbortSignal): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => resolve({ status: xhr.status, body: xhr.responseText });
    xhr.onerror = () => reject(new Error("The connection to Cloudinary failed."));
    xhr.onabort = () => reject(new Error("Cancelled."));
    signal?.addEventListener("abort", () => xhr.abort());
    xhr.send(form);
  });
}

const cloudError = (body: string) => {
  try {
    return (JSON.parse(body) as { error?: { message?: string } }).error?.message ?? null;
  } catch {
    return null;
  }
};

/** Uploads one file and returns the new library item. `onProgress` gets 0…1. */
export async function uploadFile(base: string, csrf: string, file: File, onProgress: (f: number) => void, signal?: AbortSignal): Promise<UploadOutcome> {
  const checked = await checkFile(file);
  if ("error" in checked) return { ok: false, error: checked.error };
  let body: Blob = file;
  if (checked.kind === "video") {
    const stripped = await stripMp4Location(file);
    if (!stripped.ok) {
      return { ok: false, error: stripped.reason === "gps-track"
        ? `${file.name} has a GPS track (action cameras and some apps record one). Export it again without it and upload that.`
        : `${file.name} couldn't be read as a standard MP4 video. Export it again as MP4 (H.264) and upload that.` };
    }
    body = stripped.blob;
  }
  const start = await api<Start>(base, csrf, "POST", "media/uploads", {
    kind: checked.kind, name: file.name, size: file.size, type: checked.type,
    ...(checked.width && checked.height ? { width: checked.width, height: checked.height } : {}),
  });
  if (!start.ok) return { ok: false, error: start.error.title };
  const { id, uploadUrl, fields, chunkBytes, chunkAbove } = start.data;
  const formFor = (blob: Blob) => {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    form.append("file", blob, file.name);
    return form;
  };
  try {
    if (file.size <= chunkAbove) {
      const r = await post(uploadUrl, formFor(body), {}, (n) => onProgress(Math.min(0.98, n / body.size)), signal);
      if (r.status < 200 || r.status >= 300) throw new Error(cloudError(r.body) ?? `Cloudinary refused the file (HTTP ${r.status}).`);
    } else {
      const uploadId = crypto.randomUUID().replace(/-/g, "");
      for (let from = 0; from < file.size; from += chunkBytes) {
        const to = Math.min(file.size, from + chunkBytes) - 1;
        const r = await post(uploadUrl, formFor(body.slice(from, to + 1)), {
          "X-Unique-Upload-Id": uploadId, "Content-Range": `bytes ${from}-${to}/${file.size}`,
        }, (n) => onProgress(Math.min(0.98, (from + n) / file.size)), signal);
        if (r.status < 200 || r.status >= 300) throw new Error(cloudError(r.body) ?? `Cloudinary refused the file (HTTP ${r.status}).`);
      }
    }
  } catch (e) {
    const reason = e instanceof Error ? e.message : "The upload failed.";
    await api(base, csrf, "POST", `media/uploads/${id}/abandon`, { reason });
    return { ok: false, error: `${file.name}: ${reason}` };
  }
  // Cloudinary may take a moment before its API reports a new file.
  for (let attempt = 0; attempt < 4; attempt++) {
    const done = await api<{ item: MediaView }>(base, csrf, "POST", `media/uploads/${id}/complete`);
    if (done.ok) {
      onProgress(1);
      return { ok: true, item: done.data.item };
    }
    if (done.error.code !== "not_uploaded" && done.status !== 502) return { ok: false, error: `${file.name}: ${done.error.title}` };
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
  return { ok: false, error: `${file.name}: the upload couldn't be confirmed. It shows as Processing in the media library; try again later.` };
}
