"use client";
/**
 * Media library screens (FR-120 to FR-125): the uploader, the library grid
 * with its filters, the picker used by content forms, and a file's page.
 */
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { MediaView } from "@/server/media/library";
import type { Usage } from "@/server/media/usages";
import { encodeId } from "@/admin/routes";
import { api } from "./api";
import { Dialog } from "./Dialog";
import { MediaThumb } from "./Fields";
import { ACCEPT, uploadFile } from "./uploads";

const kb = (n: number | null) => (n == null ? "" : n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
const kindLabel = (m: MediaView) => (m.kind === "image" ? "Picture" : m.kind === "video" ? "Video" : m.provider === "youtube" ? "YouTube" : "Drive video");

/* --------------------------------------------------------------- uploader */

type Job = { key: string; name: string; progress: number; error: string | null; done: boolean };

export function Uploader({ base, csrf, accept, onUploaded, compact }: {
  base: string; csrf: string; accept: "image" | "clip" | "any"; onUploaded: (m: MediaView) => void; compact?: boolean;
}) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const types = accept === "image" ? ACCEPT.image : accept === "clip" ? ACCEPT.video : `${ACCEPT.image},${ACCEPT.video}`;

  const send = useCallback(async (files: File[]) => {
    for (const file of files) {
      const key = `${file.name}-${file.size}-${Math.random()}`;
      setJobs((j) => [...j, { key, name: file.name, progress: 0, error: null, done: false }]);
      const r = await uploadFile(base, csrf, file, (p) => setJobs((j) => j.map((x) => (x.key === key ? { ...x, progress: p } : x))));
      setJobs((j) => j.map((x) => (x.key === key ? { ...x, done: true, progress: 1, error: r.ok ? null : r.error } : x)));
      if (r.ok) onUploaded(r.item);
    }
  }, [base, csrf, onUploaded]);

  return (
    <div>
      <div className={`dropzone${over ? " over" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void send([...e.dataTransfer.files]); }}>
        <p style={{ margin: compact ? 0 : undefined }}>
          Drop {accept === "image" ? "pictures" : accept === "clip" ? "MP4 videos" : "pictures or MP4 videos"} here, or{" "}
          <button type="button" className="btn small" onClick={() => input.current?.click()}>choose files</button>
        </p>
        {compact ? null : <p className="small muted" style={{ margin: 0 }}>Pictures: JPEG, PNG, WebP or AVIF, up to 10 MB. Videos: MP4 up to 100 MB and 10 minutes; longer films go on YouTube. Location data is removed from pictures; videos with location data are refused.</p>}
        <input ref={input} type="file" multiple accept={types} className="sr-only" tabIndex={-1} aria-hidden="true"
          onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; void send(files); }} />
      </div>
      {jobs.length ? (
        <ul aria-live="polite" style={{ listStyle: "none", padding: 0, margin: "0 0 16px" }}>
          {jobs.map((j) => (
            <li key={j.key} className="small" style={{ marginBottom: 8 }}>
              {j.name} · {j.error ? <span className="error-text" style={{ display: "inline" }}>{j.error}</span> : j.done ? "Ready" : j.progress >= 0.98 ? "Processing…" : `Uploading ${Math.round(j.progress * 100)}%`}
              {!j.done ? <div className="progress" aria-hidden="true"><span style={{ width: `${Math.round(j.progress * 100)}%` }} /></div> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function YouTubeForm({ base, csrf, onAdded }: { base: string; csrf: string; onAdded: (m: MediaView) => void }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const url = String(new FormData(form).get("url") ?? "");
    setBusy(true);
    setError(null);
    const r = await api<{ item: MediaView }>(base, csrf, "POST", "media/youtube", { url });
    setBusy(false);
    if (r.ok) {
      form.reset();
      onAdded(r.data.item);
    } else setError(r.error.title);
  }
  return (
    <form onSubmit={submit} className="field" noValidate>
      <label htmlFor="yt-url">Add a YouTube film (public or unlisted)</label>
      <div className="row">
        <input id="yt-url" name="url" type="text" inputMode="url" placeholder="https://youtu.be/…" maxLength={500} style={{ flex: 1, minWidth: 220 }} aria-invalid={error ? true : undefined} />
        <button className="btn" disabled={busy}>{busy ? "Checking…" : "Add"}</button>
      </div>
      {error ? <div className="error-text" role="alert">{error}</div> : null}
    </form>
  );
}

/* ---------------------------------------------------------------- library */

type ListResult = { page: number; pageSize: number; total: number; counts: Record<string, number>; items: MediaView[] };

function Tile({ m, onClick, href, pressed }: { m: MediaView; onClick?: () => void; href?: string; pressed?: boolean }) {
  const body = (
    <>
      <MediaThumb m={m} />
      <div className="meta">
        <b>{m.name}</b>
        {kindLabel(m)}{m.width ? ` · ${m.width}×${m.height}` : ""}{m.bytes ? ` · ${kb(m.bytes)}` : ""}
        <br />
        {m.status !== "ready" ? <span className={`badge ${m.status}`}>{m.status}</span> : m.deletedAt ? <span className="badge trashed">In Trash</span> : <span>{m.uses ? `Used ${m.uses}×` : "Not used"}</span>}
        {m.kind === "image" && !m.isDecorative && !m.altText.trim() ? <span className="badge failed" style={{ marginLeft: 4 }}>No alt</span> : null}
      </div>
    </>
  );
  return href
    ? <a className="media-tile" href={href}>{body}</a>
    : <button type="button" className="media-tile" onClick={onClick} aria-pressed={pressed}>{body}</button>;
}

const FILTERS = [["", "Everything"], ["in_use", "In use"], ["orphaned", "Not used anywhere"], ["missing_alt", "Missing alt text"], ["uploaded", "Uploaded in the admin"]] as const;

export function MediaLibrary({ base, csrf, initial, initialQuery, canPurge }: { base: string; csrf: string; initial: ListResult; initialQuery: Record<string, string>; canPurge: boolean }) {
  const [data, setData] = useState(initial);
  const [query, setQuery] = useState<Record<string, string>>(initialQuery);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async (q: Record<string, string>) => {
    const params = new URLSearchParams(Object.entries(q).filter(([, v]) => v));
    const r = await api<ListResult>(base, csrf, "GET", `media${params.size ? `?${params}` : ""}`);
    if (r.ok) {
      setData(r.data);
      setError(null);
    } else setError(r.error.title);
  }, [base, csrf]);
  const set = (k: string, v: string) => {
    const q = { ...query, [k]: v, ...(k === "page" ? {} : { page: "" }) };
    setQuery(q);
    const params = new URLSearchParams(Object.entries(q).filter(([, x]) => x));
    history.replaceState(null, "", `${location.pathname}${params.size ? `?${params}` : ""}`);
    void load(q);
  };
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const c = data.counts;
  return (
    <>
      <Uploader base={base} csrf={csrf} accept="any" onUploaded={() => void load(query)} />
      <YouTubeForm base={base} csrf={csrf} onAdded={() => void load(query)} />
      <div className="tabs" role="navigation" aria-label="Media state">
        {([["ready", `Library (${c.ready ?? 0})`], ["processing", `Processing (${c.processing ?? 0})`], ["failed", `Failed (${c.failed ?? 0})`], ["trashed", `Trash (${c.trashed ?? 0})`]] as const).map(([v, label]) => (
          <a key={v} href="#" aria-current={(query.state || "ready") === v ? "page" : undefined} onClick={(e) => { e.preventDefault(); set("state", v === "ready" ? "" : v); }}>{label}</a>
        ))}
      </div>
      <form className="row" style={{ marginBottom: 16 }} role="search" onSubmit={(e) => { e.preventDefault(); set("q", String(new FormData(e.currentTarget).get("q") ?? "")); }}>
        <input type="search" name="q" defaultValue={query.q ?? ""} placeholder="Search name, alt text, caption…" aria-label="Search the media library" style={{ flex: "2 1 220px", width: "auto" }} maxLength={100} />
        <select aria-label="Type" style={{ flex: "1 1 130px", width: "auto" }} value={query.kind ?? ""} onChange={(e) => set("kind", e.target.value)}>
          <option value="">All types</option><option value="image">Pictures</option><option value="video">Uploaded videos</option><option value="external_video">YouTube and Drive</option>
        </select>
        <select aria-label="Filter" style={{ flex: "1 1 170px", width: "auto" }} value={query.filter ?? ""} onChange={(e) => set("filter", e.target.value)}>
          {FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <label className="small muted" style={{ display: "flex", alignItems: "center", gap: 6 }}>Added since
          <input type="date" style={{ width: 150 }} value={query.since ?? ""} onChange={(e) => set("since", e.target.value)} />
        </label>
        <select aria-label="Sort" style={{ flex: "1 1 130px", width: "auto" }} value={query.sort ?? ""} onChange={(e) => set("sort", e.target.value)}>
          <option value="">Newest first</option><option value="old">Oldest first</option><option value="name">By name</option><option value="size">Largest first</option>
        </select>
        <button className="btn">Search</button>
      </form>
      {error ? <div className="notice error" role="alert">{error}</div> : null}
      <p className="small muted" aria-live="polite">{data.total} file{data.total === 1 ? "" : "s"}{canPurge && query.state === "trashed" ? " · open a file to delete it for good" : ""}</p>
      {data.items.length ? (
        <div className="media-grid">
          {data.items.map((m) => <Tile key={m.id} m={m} href={`${base}/media/${m.id}`} />)}
        </div>
      ) : <p className="muted">Nothing here.</p>}
      {pages > 1 ? (
        <div className="row" style={{ marginTop: 18 }}>
          <button className="btn small" disabled={data.page <= 1} onClick={() => set("page", String(data.page - 1))}>Previous</button>
          <span className="small muted">Page {data.page} of {pages}</span>
          <button className="btn small" disabled={data.page >= pages} onClick={() => set("page", String(data.page + 1))}>Next</button>
        </div>
      ) : null}
    </>
  );
}

/* ----------------------------------------------------------------- picker */

export function MediaPicker({ base, csrf, accept, onPick, onClose }: {
  base: string; csrf: string; accept: "image" | "clip"; onPick: (m: MediaView) => void; onClose: () => void;
}) {
  const [data, setData] = useState<ListResult | null>(null);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async (text: string, p: number) => {
    const params = new URLSearchParams({ kind: accept === "image" ? "image" : "clip", page: String(p), ...(text ? { q: text } : {}) });
    const r = await api<ListResult>(base, csrf, "GET", `media?${params}`);
    if (r.ok) setData(r.data);
    else setError(r.error.title);
  }, [accept, base, csrf]);
  useEffect(() => {
    void load("", 1);
  }, [load]);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  return (
    <Dialog title={accept === "image" ? "Choose a picture" : "Choose a video"} onClose={onClose}>
      <Uploader base={base} csrf={csrf} accept={accept} compact onUploaded={(m) => { onPick(m); onClose(); }} />
      {accept === "clip" ? <YouTubeForm base={base} csrf={csrf} onAdded={(m) => { onPick(m); onClose(); }} /> : null}
      <form className="row" style={{ marginBottom: 14 }} role="search" onSubmit={(e) => { e.preventDefault(); setPage(1); void load(q, 1); }}>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the library" aria-label="Search the library" style={{ flex: 1 }} maxLength={100} />
        <button className="btn">Search</button>
      </form>
      {error ? <div className="notice error" role="alert">{error}</div> : null}
      {!data ? <p className="muted">Loading…</p> : data.items.length ? (
        <div className="media-grid">
          {data.items.map((m) => <Tile key={m.id} m={m} onClick={() => { onPick(m); onClose(); }} />)}
        </div>
      ) : <p className="muted">No files found.</p>}
      {pages > 1 ? (
        <div className="row" style={{ marginTop: 14 }}>
          <button type="button" className="btn small" disabled={page <= 1} onClick={() => { setPage(page - 1); void load(q, page - 1); }}>Previous</button>
          <span className="small muted">Page {page} of {pages}</span>
          <button type="button" className="btn small" disabled={page >= pages} onClick={() => { setPage(page + 1); void load(q, page + 1); }}>Next</button>
        </div>
      ) : null}
    </Dialog>
  );
}

/* -------------------------------------------------------------- file page */

const STATE_LABEL: Record<string, string> = { published: "live", draft: "draft", unpublished: "unpublished", pending: "unpublished change", trashed: "in Trash", revision: "history" };

export function MediaDetail({ base, csrf, initial, usages: initialUsages, canPurge }: {
  base: string; csrf: string; initial: MediaView; usages: Usage[]; canPurge: boolean;
}) {
  const [m, setM] = useState(initial);
  const [usages, setUsages] = useState(initialUsages);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState<Usage[] | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [purging, setPurging] = useState(false);

  const reload = async () => {
    const r = await api<{ item: MediaView; usages: Usage[] }>(base, csrf, "GET", `media/${m.id}`);
    if (r.ok) {
      setM(r.data.item);
      setUsages(r.data.usages);
    }
  };

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = {
      altText: String(f.get("altText") ?? ""), isDecorative: f.get("isDecorative") === "on", caption: String(f.get("caption") ?? "") || null,
      credit: String(f.get("credit") ?? "") || null, showsMinor: f.get("showsMinor") === "on", consentNote: String(f.get("consentNote") ?? "") || null,
      ...(m.kind !== "image" ? { orientation: (String(f.get("orientation") ?? "") || null) } : {}),
    };
    setBusy(true);
    setErrors({});
    setMessage(null);
    const r = await api<{ item: MediaView; refreshed: boolean | null }>(base, csrf, "PATCH", `media/${m.id}`, body);
    setBusy(false);
    if (r.ok) {
      setM(r.data.item);
      setMessage({ ok: r.data.refreshed !== false, text: r.data.refreshed === false ? "Saved, but the public pages couldn't be refreshed. Use “Refresh public pages” on the overview." : r.data.refreshed ? "Saved. The pages using it are refreshed." : "Saved." });
    } else {
      setErrors((r.error.fields as Record<string, string>) ?? {});
      setMessage({ ok: false, text: r.error.title });
    }
  }

  async function act(path: string, method = "POST", body?: unknown, done?: string) {
    setBusy(true);
    setMessage(null);
    setBlocked(null);
    const r = await api<{ filesNotDeleted?: number }>(base, csrf, method, path, body);
    setBusy(false);
    if (r.ok) {
      if (method === "DELETE") {
        location.href = `${base}/media?state=trashed`;
        return;
      }
      setMessage({ ok: true, text: done ?? "Done." });
      await reload();
    } else {
      if (r.error.code === "in_use" && Array.isArray(r.error.usages)) setBlocked(r.error.usages as Usage[]);
      setMessage({ ok: false, text: r.error.title });
    }
  }

  const live = !m.deletedAt;
  return (
    <div className="editor">
      <div>
        <div className="card" style={{ marginBottom: 18 }}>
          {m.kind === "image" && m.thumb ? (
            // eslint-disable-next-line @next/next/no-img-element -- admin preview from Cloudinary
            <img src={m.url ?? m.thumb} alt={m.altText || ""} style={{ maxWidth: "100%", maxHeight: 420, display: "block", margin: "0 auto", background: "var(--ink-3)" }} />
          ) : m.embed ? (
            <iframe src={m.embed} title={m.name} style={{ width: "100%", aspectRatio: m.orientation === "portrait" ? "9 / 16" : "16 / 9", maxHeight: 480, border: 0 }} allow="encrypted-media; picture-in-picture" allowFullScreen />
          ) : m.kind === "video" && m.url ? (
            <video src={m.url} controls preload="metadata" style={{ width: "100%", maxHeight: 480, background: "#000" }} />
          ) : <MediaThumb m={m} />}
          <p className="small muted" style={{ marginTop: 12, marginBottom: 0 }}>
            {kindLabel(m)} · {m.format ?? ""}{m.width ? ` · ${m.width}×${m.height} px` : ""}{m.bytes ? ` · ${kb(m.bytes)}` : ""}{m.durationS ? ` · ${Math.round(m.durationS)} s` : ""}
            {" · "}added {when(m.createdAt)}{m.fileVersion > 1 ? ` · file version ${m.fileVersion}` : ""}
            {m.url ? <> · <a href={m.url} target="_blank" rel="noopener noreferrer">Open the file</a></> : null}
          </p>
          {m.failureReason ? <div className="notice error" style={{ marginTop: 12 }}>{m.failureReason}</div> : null}
        </div>

        {message ? <div className={`notice ${message.ok ? "ok" : "error"}`} role={message.ok ? "status" : "alert"}>{message.text}
          {blocked?.length ? <ul>{blocked.map((u) => <li key={`${u.type}:${u.id}`}>{u.typeLabel}: {u.label} ({u.states.map((st) => STATE_LABEL[st] ?? st).join(", ")})</li>)}</ul> : null}
        </div> : null}

        <form className="card" onSubmit={save} noValidate>
          <h2>Description</h2>
          {m.kind === "image" ? (
            <>
              <div className="field">
                <label htmlFor="altText">Alt text</label>
                <input id="altText" name="altText" type="text" maxLength={150} defaultValue={m.altText} readOnly={!live} aria-invalid={errors.altText ? true : undefined} aria-describedby="altText-help" />
                <div className="help" id="altText-help">What the picture shows, for people who can’t see it. Used wherever a page doesn’t set its own. At most 150 characters.</div>
                {errors.altText ? <div className="error-text" role="alert">{errors.altText}</div> : null}
              </div>
              <div className="field"><label className="check"><input type="checkbox" name="isDecorative" defaultChecked={m.isDecorative} disabled={!live} />Decorative (adds nothing to the text; no alt text)</label></div>
            </>
          ) : (
            <>
              <input type="hidden" name="altText" value={m.altText} />
              <div className="field">
                <label htmlFor="orientation">Shape</label>
                <select id="orientation" name="orientation" defaultValue={m.orientation ?? ""} disabled={!live}>
                  <option value="">Unknown</option><option value="landscape">Landscape</option><option value="portrait">Portrait (reel)</option><option value="square">Square</option>
                </select>
                <div className="help">Portrait videos open in the tall player, like the reels.</div>
              </div>
            </>
          )}
          <div className="field">
            <label htmlFor="caption">Caption</label>
            <input id="caption" name="caption" type="text" maxLength={300} defaultValue={m.caption ?? ""} readOnly={!live} aria-invalid={errors.caption ? true : undefined} />
            {errors.caption ? <div className="error-text" role="alert">{errors.caption}</div> : null}
          </div>
          <div className="field">
            <label htmlFor="credit">Credit</label>
            <input id="credit" name="credit" type="text" maxLength={200} defaultValue={m.credit ?? ""} readOnly={!live} />
          </div>
          <fieldset className="group">
            <legend>People in it (SEC-118)</legend>
            <div className="field"><label className="check"><input type="checkbox" name="showsMinor" defaultChecked={m.showsMinor} disabled={!live} />Shows children</label></div>
            <div className="field">
              <label htmlFor="consentNote">How consent was given</label>
              <input id="consentNote" name="consentNote" type="text" maxLength={300} defaultValue={m.consentNote ?? ""} readOnly={!live} aria-invalid={errors.consentNote ? true : undefined} />
              {m.consentRecordedAt ? <div className="help">Recorded {when(m.consentRecordedAt)}</div> : null}
              {errors.consentNote ? <div className="error-text" role="alert">{errors.consentNote}</div> : null}
            </div>
          </fieldset>
          {live ? <button className="btn primary" disabled={busy}>Save</button> : <p className="small muted">Restore the file to edit it.</p>}
        </form>
      </div>

      <aside>
        <div className="card actions">
          <h3>Where it’s used</h3>
          {usages.length ? (
            <ul className="revisions">
              {usages.map((u) => (
                <li key={`${u.type}:${u.id}`}>
                  {u.type === "media" ? u.label : <a href={`${base}/content/${u.type}/${encodeId(u.id)}`}>{u.label}</a>}
                  <div className="muted">{u.typeLabel} · {u.states.map((st) => STATE_LABEL[st] ?? st).join(", ")}</div>
                </li>
              ))}
            </ul>
          ) : <p className="small muted">Not used anywhere.</p>}
        </div>
        <div className="card actions">
          <h3>File</h3>
          {live && m.status === "ready" && m.kind !== "external_video" ? <button className="btn" disabled={busy} onClick={() => setReplacing(true)}>Replace file…</button> : null}
          {live ? <button className="btn danger" disabled={busy} onClick={() => act(`media/${m.id}/trash`, "POST", undefined, "Moved to Trash.")}>Move to Trash</button>
            : <button className="btn" disabled={busy} onClick={() => act(`media/${m.id}/restore`, "POST", undefined, "Restored.")}>Restore</button>}
          {canPurge && (!live || m.status === "failed") ? <button className="btn danger" disabled={busy} onClick={() => setPurging(true)}>Delete for good…</button> : null}
          {m.previousFiles.length ? (
            <>
              <h3 style={{ marginTop: 14 }}>Earlier files</h3>
              <ul className="revisions">
                {m.previousFiles.slice().reverse().map((p) => (
                  <li key={p.fileVersion}>
                    Version {p.fileVersion}{p.name ? ` · ${p.name}` : ""}{p.width ? ` · ${p.width}×${p.height}` : ""} · replaced {when(p.replacedAt)}
                    {live ? <div><button className="btn link small" disabled={busy} onClick={() => act(`media/${m.id}/revert`, "POST", { fileVersion: p.fileVersion }, "The earlier file is back.")}>Use this file again</button></div> : null}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      </aside>

      {replacing ? (
        <Dialog title="Replace file" onClose={() => setReplacing(false)} narrow>
          <p className="small">The new file takes this one’s place everywhere it’s used; alt text and captions stay. The current file is kept and can be put back.</p>
          <Uploader base={base} csrf={csrf} accept={m.kind === "image" ? "image" : "clip"} compact onUploaded={async (n) => {
            setReplacing(false);
            await act(`media/${m.id}/replace`, "POST", { from: n.id }, "Replaced. Pages using it are refreshed.");
          }} />
        </Dialog>
      ) : null}
      {purging ? (
        <Dialog title="Delete for good" onClose={() => setPurging(false)} narrow>
          <form onSubmit={(e) => { e.preventDefault(); setPurging(false); void act(`media/${m.id}`, "DELETE", { confirm: String(new FormData(e.currentTarget).get("confirm") ?? "") }); }}>
            <p className="small">This deletes the file and its earlier versions from Cloudinary. It can’t be undone. Type the file name to confirm:</p>
            <p className="mono">{m.name}</p>
            <div className="field"><input name="confirm" type="text" aria-label="File name" autoComplete="off" /></div>
            <button className="btn danger">Delete for good</button>
          </form>
        </Dialog>
      ) : null}
    </div>
  );
}
