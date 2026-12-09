"use client";

import { useState } from "react";
import type { AdminMedia } from "@/lib/admin/cms";
import { getUploadSignature, registerUploadedFile } from "@/lib/admin/media-actions";

/** Cloudinary's per-file limits on the free plan. */
const MAX_IMAGE = 10 * 1024 * 1024;
const MAX_VIDEO = 100 * 1024 * 1024;
export const ACCEPT_IMAGES = "image/jpeg,image/png,image/webp,image/avif,image/gif";
export const ACCEPT_ALL = `${ACCEPT_IMAGES},video/mp4,video/quicktime,video/webm`;

export type UploadProgress = { name: string; percent: number; error?: string };

function check(file: File): string | null {
  if (file.type.startsWith("image/")) return file.size > MAX_IMAGE ? "Images must be 10 MB or smaller." : null;
  if (file.type.startsWith("video/")) return file.size > MAX_VIDEO ? "Videos must be 100 MB or smaller." : null;
  return "Only images and videos can be uploaded.";
}

/** XHR rather than fetch, for upload progress. */
function send(url: string, body: FormData, onProgress: (p: number) => void) {
  return new Promise<{ public_id: string; resource_type: "image" | "video" }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      const json = JSON.parse(xhr.responseText || "{}");
      if (xhr.status >= 200 && xhr.status < 300) resolve(json);
      else reject(new Error(json.error?.message ?? `Upload failed (${xhr.status}).`));
    };
    xhr.onerror = () => reject(new Error("Network error during upload."));
    xhr.send(body);
  });
}

/** Signed direct-to-Cloudinary uploads (one signature per file), then registered in the library. */
export function useUploader() {
  const [progress, setProgress] = useState<UploadProgress[]>([]);
  const [busy, setBusy] = useState(false);

  async function upload(files: File[]): Promise<AdminMedia[]> {
    setBusy(true);
    setProgress(files.map((f) => ({ name: f.name, percent: 0, error: check(f) ?? undefined })));
    const update = (i: number, patch: Partial<UploadProgress>) =>
      setProgress((prev) => prev.map((p, j) => (j === i ? { ...p, ...patch } : p)));

    const results = await Promise.all(
      files.map(async (file, i) => {
        if (check(file)) return null;
        try {
          const sig = await getUploadSignature();
          const body = new FormData();
          body.append("file", file);
          body.append("api_key", sig.apiKey);
          body.append("timestamp", String(sig.timestamp));
          body.append("folder", sig.folder);
          body.append("signature", sig.signature);
          const res = await send(`https://api.cloudinary.com/v1_1/${sig.cloudName}/auto/upload`, body, (p) => update(i, { percent: p }));
          const media = await registerUploadedFile({ publicId: res.public_id, resourceType: res.resource_type, filename: file.name });
          update(i, { percent: 100 });
          return media;
        } catch (err) {
          update(i, { error: err instanceof Error ? err.message : "Upload failed." });
          return null;
        }
      }),
    );
    setBusy(false);
    return results.filter((m): m is AdminMedia => m !== null);
  }

  return { upload, progress, busy, clear: () => setProgress([]) };
}

export function UploadList({ progress }: { progress: UploadProgress[] }) {
  if (!progress.length) return null;
  return (
    <ul className="space-y-2 text-sm" aria-live="polite">
      {progress.map((p, i) => (
        <li key={i}>
          <div className="flex justify-between gap-3">
            <span className="truncate text-slate-700">{p.name}</span>
            <span className={p.error ? "text-red-600" : "text-slate-500"}>{p.error ?? `${p.percent}%`}</span>
          </div>
          {!p.error && (
            <div className="mt-1 h-1.5 overflow-hidden rounded bg-slate-100">
              <div className="h-full bg-brand-violet transition-[width]" style={{ width: `${p.percent}%` }} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
