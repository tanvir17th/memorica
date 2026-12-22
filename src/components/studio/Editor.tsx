"use client";
/**
 * The editor for one content item (FR-110 to FR-113, FR-130, FR-131, FR-133,
 * FR-135): save, publish and the other state changes, conflicts with other
 * editors (409), preview links, history with compare and restore, autosave
 * every 30 s, a warning before leaving with unsaved changes, and a copy of
 * unsaved changes kept in this browser (restored after signing in again).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { changedFields, emptyForm, mediaIdsOf, type FormValue } from "@/admin/fields";
import { encodeId } from "@/admin/routes";
import { contentType, fieldsFor, PAGE_NAMES, type PageKey } from "@/admin/types";
import type { ItemView } from "@/server/content/engine";
import type { MediaView } from "@/server/media/library";
import { api, type Problem } from "./api";
import { Dialog } from "./Dialog";
import { FieldList, FieldsContext, type RefOptions } from "./Fields";
import { MediaPicker } from "./Media";

const AUTOSAVE_MS = 30_000;
const time = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "");

type Revision = { id: number; version: number; action: string; at: string; by: string | null; changed: string[]; missingMedia: number };
type Message = { kind: "ok" | "error" | "warn"; text: string; problems?: string[] };
type Conflict = { currentVersion: number; updatedAt: string | null; updatedBy: string | null };

const STATUS_TEXT: Record<string, string> = { draft: "Draft (not on the site)", published: "Published", unpublished: "Unpublished (not on the site)", trashed: "In Trash" };

function refreshNote(data: { refreshed?: boolean | null; refreshFailed?: string[] }): Message | null {
  if (data.refreshed === false) return { kind: "warn", text: "Done, but the public pages couldn’t be refreshed yet. Use “Refresh public pages” on the overview page." };
  return null;
}

export function Editor({ base, csrf, typeKey, scope, item, refs, media: initialMedia, canPublish, canPurge }: {
  base: string; csrf: string; typeKey: string; scope: string | null; item: ItemView | null;
  refs: RefOptions; media: Record<string, MediaView>; canPublish: boolean; canPurge: boolean;
}) {
  const type = contentType(typeKey)!;
  const fields = useMemo(() => fieldsFor(type, item?.scope ?? scope), [type, item?.scope, scope]);
  const initialForm = useMemo(() => item?.form ?? emptyForm(fields), [item, fields]);
  const [form, setForm] = useState<FormValue>(initialForm);
  const [baseline, setBaseline] = useState(() => JSON.stringify(initialForm));
  const [version, setVersion] = useState(item?.version ?? 0);
  const [status, setStatus] = useState(item?.status ?? "draft");
  const [hasPending, setHasPending] = useState(item?.hasPending ?? false);
  const [savedAt, setSavedAt] = useState<string | null>(item?.updatedAt ?? null);
  const [savedBy, setSavedBy] = useState<string | null>(item?.updatedBy ?? null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<Message | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [media, setMedia] = useState(initialMedia);
  const [picker, setPicker] = useState<{ accept: "image" | "clip"; done: (m: MediaView) => void } | null>(null);
  const [revisions, setRevisions] = useState<Revision[] | null>(null);
  const [compare, setCompare] = useState<{ rev: Revision; data: FormValue } | null>(null);
  const [preview, setPreview] = useState<{ url: string; expiresAt: string; pages: PageKey[] } | null>(null);
  const [offer, setOffer] = useState<{ form: FormValue; savedAt: string } | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [purging, setPurging] = useState(false);

  const dirty = JSON.stringify(form) !== baseline;
  const trashed = status === "trashed";
  const draftKey = `mm-draft:${typeKey}:${item ? item.id : `new:${scope ?? ""}`}`;
  const showsOnSite = type.pages(item?.scope ?? scope, item?.id ?? null).length > 0;

  /* ---------------------------------------------------- browser copy (FR-103 AC2) */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const kept = JSON.parse(raw) as { form: FormValue; savedAt: string };
      if (JSON.stringify(kept.form) !== JSON.stringify(initialForm)) setOffer(kept);
      else localStorage.removeItem(draftKey);
    } catch {
      localStorage.removeItem(draftKey);
    }
  }, [draftKey, initialForm]);

  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ form, savedAt: new Date().toISOString() }));
      } catch {
        // Storage full or disabled: the warning before leaving still protects the edits.
      }
    }, 800);
    return () => clearTimeout(t);
  }, [form, dirty, draftKey]);

  /* --------------------------------------------- leaving with unsaved changes (FR-135) */
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    const onOut = () => setSignedOut(true);
    window.addEventListener("studio:signed-out", onOut);
    return () => window.removeEventListener("studio:signed-out", onOut);
  }, []);

  const fail = useCallback((e: Problem) => {
    if (e.code === "conflict") {
      setConflict({ currentVersion: Number(e.currentVersion), updatedAt: (e.updatedAt as string) ?? null, updatedBy: (e.updatedBy as string) ?? null });
      return;
    }
    setErrors((e.fields as Record<string, string>) ?? {});
    setMessage({ kind: "error", text: e.title, problems: Array.isArray(e.problems) ? (e.problems as string[]) : undefined });
  }, []);

  const savedOk = (v: number, text: string | null) => {
    setVersion(v);
    setBaseline(JSON.stringify(form));
    setErrors({});
    setSavedAt(new Date().toISOString());
    setSavedBy(null);
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // ignore
    }
    if (text) setMessage({ kind: "ok", text });
  };

  /* ------------------------------------------------------------------ save */
  /** Saves the form; returns the new version, or null if nothing was saved. */
  const save = useCallback(async (mode: "manual" | "auto" | "before-action" = "manual", overwriteVersion?: number): Promise<number | null> => {
    if (!item) {
      setBusy("save");
      const r = await api<{ id: string }>(base, csrf, "POST", `content/${typeKey}${scope ? `?scope=${encodeURIComponent(scope)}` : ""}`, { form });
      setBusy(null);
      if (!r.ok) {
        fail(r.error);
        return null;
      }
      try {
        localStorage.removeItem(draftKey);
      } catch {
        // ignore
      }
      setBaseline(JSON.stringify(form));
      location.href = `${base}/content/${typeKey}/${encodeId(r.data.id)}?created=1`;
      return null;
    }
    setBusy(mode === "auto" ? "autosave" : "save");
    const r = await api<{ version: number; status: string; hasPending: boolean; refreshed?: boolean | null; refreshFailed?: string[] }>(
      base, csrf, "PATCH", `content/${typeKey}/${encodeId(item.id)}`, { form }, { "if-match": String(overwriteVersion ?? version) });
    setBusy(null);
    if (!r.ok) {
      if (mode !== "auto" || r.error.code === "conflict") fail(r.error);
      else setMessage({ kind: "warn", text: `Autosave didn’t work: ${r.error.title} Your changes are still here.` });
      return null;
    }
    setStatus(r.data.status);
    setHasPending(r.data.hasPending);
    setConflict(null);
    const live = !type.publishable;
    savedOk(r.data.version, mode === "auto" ? null
      : live ? "Saved. The site uses it now."
      : r.data.hasPending ? "Saved. The live page keeps the published version until you publish." : "Saved as draft.");
    if (mode === "auto") setMessage({ kind: "ok", text: `Autosaved at ${new Date().toLocaleTimeString("en-GB", { timeStyle: "short" })}.` });
    const note = refreshNote(r.data);
    if (note) setMessage(note);
    return r.data.version;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item, base, csrf, typeKey, scope, form, version, fail, draftKey, type.publishable]);

  /* -------------------------------------------------- autosave (FR-135) */
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    if (!item || !type.publishable || trashed) return; // settings go live when saved: never automatically
    const t = setInterval(() => {
      if (document.visibilityState === "visible" && !busy && !conflict && !signedOut && JSON.stringify(form) !== baseline) void saveRef.current("auto");
    }, AUTOSAVE_MS);
    return () => clearInterval(t);
  }, [item, type.publishable, trashed, busy, conflict, signedOut, form, baseline]);

  /* ----------------------------------------------------------- state changes */
  async function act(action: "publish" | "unpublish" | "trash" | "restore") {
    if (!item) return;
    let v = version;
    if (dirty && action === "publish") {
      const saved = await save("before-action");
      if (saved === null) return;
      v = saved;
    }
    setBusy(action);
    setMessage(null);
    const r = await api<{ version: number; refreshed?: boolean | null; refreshFailed?: string[] }>(
      base, csrf, "POST", `content/${typeKey}/${encodeId(item.id)}/${action}`, undefined, { "if-match": String(v) });
    setBusy(null);
    if (!r.ok) {
      fail(r.error);
      return;
    }
    setVersion(r.data.version);
    setErrors({});
    if (action === "publish") {
      setStatus("published");
      setHasPending(false);
    } else if (action === "unpublish") setStatus("unpublished");
    else if (action === "trash") setStatus("trashed");
    else setStatus("draft");
    setMessage(refreshNote(r.data) ?? { kind: "ok", text: {
      publish: "Published. The site shows it now.", unpublish: "Unpublished. It’s no longer on the site.",
      trash: "Moved to Trash.", restore: "Restored as a draft.",
    }[action] });
    if (action === "restore" && hasPending) location.reload();
  }
  async function purge(confirm: string) {
    if (!item) return;
    setBusy("purge");
    const r = await api(base, csrf, "DELETE", `content/${typeKey}/${encodeId(item.id)}`, { confirm });
    setBusy(null);
    if (r.ok) location.href = `${base}/content/${typeKey}?trash=1${item.scope ? `&scope=${encodeURIComponent(item.scope)}` : ""}`;
    else fail(r.error);
  }

  /* ------------------------------------------------------------- preview */
  async function makePreview() {
    if (!item) return;
    if (dirty && (await save("before-action")) === null) return;
    setBusy("preview");
    const r = await api<{ url: string; expiresAt: string; pages: PageKey[] }>(base, csrf, "POST", `content/${typeKey}/${encodeId(item.id)}/preview`);
    setBusy(null);
    if (r.ok) setPreview({ ...r.data, url: `${location.origin}${r.data.url}` });
    else fail(r.error);
  }
  async function withdrawPreviews() {
    if (!item) return;
    const r = await api<{ withdrawn: number }>(base, csrf, "DELETE", `content/${typeKey}/${encodeId(item.id)}/preview`);
    if (r.ok) {
      setPreview(null);
      setMessage({ kind: "ok", text: `${r.data.withdrawn} preview link(s) withdrawn.` });
    } else fail(r.error);
  }

  /* ------------------------------------------------------------- history */
  async function loadRevisions() {
    if (!item) return;
    const r = await api<{ revisions: Revision[] }>(base, csrf, "GET", `content/${typeKey}/${encodeId(item.id)}/revisions`);
    if (r.ok) setRevisions(r.data.revisions);
    else fail(r.error);
  }
  async function openCompare(rev: Revision) {
    if (!item) return;
    const r = await api<{ data: FormValue }>(base, csrf, "GET", `content/${typeKey}/${encodeId(item.id)}/revisions/${rev.id}`);
    if (r.ok) setCompare({ rev, data: r.data.data });
    else fail(r.error);
  }
  async function restoreRevision(rev: Revision) {
    if (!item) return;
    if (dirty && !window.confirm("Restoring replaces the changes you haven’t saved. Continue?")) return;
    setBusy("restore-revision");
    const r = await api<{ version: number }>(base, csrf, "POST", `content/${typeKey}/${encodeId(item.id)}/revisions/${rev.id}/restore`, undefined, { "if-match": String(version) });
    setBusy(null);
    if (r.ok) {
      setBaseline(JSON.stringify(form)); // nothing to warn about: the page reloads with the restored version
      try {
        localStorage.removeItem(draftKey);
      } catch {
        // ignore
      }
      location.href = `${location.pathname}?restored=${rev.version}`;
    } else fail(r.error);
  }

  const pick = useCallback((accept: "image" | "clip", done: (m: MediaView) => void) => {
    setPicker({ accept, done: (m) => {
      setMedia((x) => ({ ...x, [m.id]: m }));
      done(m);
    } });
  }, []);

  // Pictures named by a restored browser copy or a revision may not be in the cache yet.
  useEffect(() => {
    const missing = mediaIdsOf(fields, form).filter((id) => !media[id]);
    if (!missing.length) return;
    void api<{ items: MediaView[] }>(base, csrf, "POST", "media/lookup", { ids: missing }).then((r) => {
      if (r.ok) setMedia((x) => ({ ...x, ...Object.fromEntries(r.data.items.map((m) => [m.id, m])) }));
    });
  }, [fields, form, media, base, csrf]);

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.get("created")) setMessage({ kind: "ok", text: `Created as a draft. ${type.publishable ? "Publish it when it’s ready." : ""}` });
    if (q.get("restored")) setMessage({ kind: "ok", text: `Version ${q.get("restored")} is back as ${type.publishable ? "the current draft. Nothing was published." : "the current settings."}` });
  }, [type.publishable]);

  const statusText = !type.publishable ? "Live: saving updates the site at once."
    : `${STATUS_TEXT[status] ?? status}${status === "published" && hasPending ? ", with changes not yet published" : ""}`;
  const ctx = useMemo(() => ({ errors, refs, media, pick, readOnly: trashed }), [errors, refs, media, pick, trashed]);

  return (
    <>
      {signedOut ? (
        <div className="notice error" role="alert">
          Your session has ended. Your changes are kept in this browser. <a href={`${base}/login?next=${encodeURIComponent(location.pathname)}`}>Sign in again</a> and they’ll be offered back.
        </div>
      ) : null}
      {offer ? (
        <div className="notice" role="status">
          Changes from {time(offer.savedAt)} that weren’t saved are kept in this browser.{" "}
          <button className="btn small" onClick={() => { setForm(offer.form); setOffer(null); }}>Bring them back</button>{" "}
          <button className="btn small" onClick={() => { localStorage.removeItem(draftKey); setOffer(null); }}>Discard them</button>
        </div>
      ) : null}
      {message ? (
        <div className={`notice ${message.kind === "ok" ? "ok" : message.kind === "error" ? "error" : ""}`} role={message.kind === "error" ? "alert" : "status"}>
          {message.text}
          {message.problems?.length ? <ul>{message.problems.map((p) => <li key={p}>{p}</li>)}</ul> : null}
        </div>
      ) : null}

      <div className="editor">
        <form className="card" onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate aria-label={`${type.noun} form`}>
          <FieldsContext.Provider value={ctx}>
            <FieldList fields={fields} value={form} onChange={setForm} />
          </FieldsContext.Provider>
          {trashed ? <p className="small muted">This item is in Trash. Restore it to edit.</p> : null}
        </form>

        <aside>
          <div className="card actions">
            <p className="status-line" aria-live="polite">
              <span className={`badge ${type.publishable ? status : "published"}`}>{type.publishable ? status : "live"}</span>{" "}
              {statusText}
              {item ? <><br />Version {version}{savedAt ? ` · saved ${time(savedAt)}` : ""}{savedBy ? ` by ${savedBy}` : ""}</> : null}
              {dirty ? <><br /><strong>Unsaved changes</strong>{busy === "autosave" ? " · saving…" : ""}</> : null}
            </p>
            {!trashed ? <button className="btn primary" disabled={!!busy || (!dirty && !!item)} onClick={() => void save()}>{busy === "save" ? "Saving…" : item ? "Save" : `Create ${type.noun}`}</button> : null}
            {item && type.publishable && !trashed && canPublish ? (
              <button className="btn" disabled={!!busy || (status === "published" && !hasPending && !dirty)} onClick={() => void act("publish")}>
                {busy === "publish" ? "Publishing…" : status === "published" ? "Publish changes" : "Publish"}
              </button>
            ) : null}
            {item && showsOnSite && type.publishable && !trashed ? <button className="btn" disabled={!!busy} onClick={() => void makePreview()}>{busy === "preview" ? "Making link…" : "Preview link"}</button> : null}
            {item && status === "published" && canPublish && !type.fixedSet ? <button className="btn" disabled={!!busy} onClick={() => void act("unpublish")}>Unpublish</button> : null}
            {item && type.publishable && !type.fixedSet && !trashed ? <button className="btn danger" disabled={!!busy} onClick={() => void act("trash")}>Move to Trash</button> : null}
            {item && trashed ? <button className="btn" disabled={!!busy} onClick={() => void act("restore")}>Restore</button> : null}
            {item && trashed && canPurge ? <button className="btn danger" disabled={!!busy} onClick={() => setPurging(true)}>Delete for good…</button> : null}
            {preview ? (
              <div className="small" style={{ marginTop: 6 }}>
                <p style={{ marginBottom: 6 }}>Preview link (anyone with it can view, until {time(preview.expiresAt)}):</p>
                <p className="mono" style={{ marginBottom: 6 }}>{preview.url}</p>
                <div className="row">
                  <a className="btn small" href={preview.url} target="_blank" rel="noopener noreferrer">Open</a>
                  <button type="button" className="btn small" onClick={() => void navigator.clipboard?.writeText(preview.url)}>Copy</button>
                  <button type="button" className="btn small" onClick={() => void withdrawPreviews()}>Withdraw all links</button>
                </div>
                {preview.pages.length > 1 ? <p className="muted" style={{ marginTop: 6 }}>Shown on: {preview.pages.map((p) => PAGE_NAMES[p]).join(", ")}</p> : null}
              </div>
            ) : null}
          </div>

          {item ? (
            <div className="card">
              <h3>History</h3>
              {revisions === null ? <button className="btn small" onClick={() => void loadRevisions()}>Show versions</button> : revisions.length ? (
                <ul className="revisions">
                  {revisions.map((rev) => (
                    <li key={rev.id}>
                      <strong>v{rev.version}</strong> · {rev.action} · {time(rev.at)}{rev.by ? ` · ${rev.by}` : ""}
                      {rev.changed.length ? <div className="muted">Changed: {rev.changed.join(", ")}</div> : null}
                      {rev.missingMedia ? <div className="error-text">Uses {rev.missingMedia} file(s) no longer in the library</div> : null}
                      <div className="row" style={{ marginTop: 4 }}>
                        <button className="btn link small" onClick={() => void openCompare(rev)}>Compare</button>
                        {rev.version !== version && !trashed ? <button className="btn link small" disabled={!!busy || rev.missingMedia > 0} onClick={() => void restoreRevision(rev)}>Restore</button> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <p className="small muted">No versions yet.</p>}
            </div>
          ) : null}
        </aside>
      </div>

      {picker ? <MediaPicker base={base} csrf={csrf} accept={picker.accept} onPick={picker.done} onClose={() => setPicker(null)} /> : null}

      {conflict ? (
        <Dialog title="Someone else saved this" onClose={() => setConflict(null)} narrow>
          <p>{conflict.updatedBy ?? "Another admin"} saved this item{conflict.updatedAt ? ` at ${time(conflict.updatedAt)}` : ""}, after you opened it.</p>
          <p className="small muted">Your changes are kept in this browser either way.</p>
          <div className="row">
            <button className="btn" onClick={() => { setBaseline(JSON.stringify(form)); location.reload(); }}>Load their version</button>
            <button className="btn danger" onClick={() => { const v = conflict.currentVersion; setConflict(null); void save("manual", v); }}>Overwrite with mine</button>
          </div>
        </Dialog>
      ) : null}

      {compare ? (
        <Dialog title={`Version ${compare.rev.version} and the current form`} onClose={() => setCompare(null)}>
          <table className="table">
            <thead><tr><th>Field</th><th>Version {compare.rev.version}</th><th>Now (in the form)</th></tr></thead>
            <tbody>
              {fields.filter((f) => f.kind !== "id").map((f) => {
                const a = compare.data[f.name];
                const b = form[f.name];
                const same = changedFields([f], { [f.name]: a }, { [f.name]: b }).length === 0;
                const show = (v: unknown) => (v == null || v === "" ? <span className="muted">(empty)</span> : typeof v === "string" ? v : <span className="mono">{JSON.stringify(v)}</span>);
                return (
                  <tr key={f.name} style={same ? { opacity: 0.55 } : undefined}>
                    <td>{f.label}{same ? "" : " •"}</td><td style={{ whiteSpace: "pre-wrap" }}>{show(a)}</td><td style={{ whiteSpace: "pre-wrap" }}>{show(b)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Dialog>
      ) : null}

      {purging && item ? (
        <Dialog title="Delete for good" onClose={() => setPurging(false)} narrow>
          <form onSubmit={(e) => { e.preventDefault(); setPurging(false); void purge(String(new FormData(e.currentTarget).get("confirm") ?? "")); }}>
            <p className="small">This deletes the item and its history. It can’t be undone. Type its title to confirm:</p>
            <p className="mono">{item.title}</p>
            <div className="field"><input name="confirm" type="text" aria-label="Title" autoComplete="off" /></div>
            <button className="btn danger">Delete for good</button>
          </form>
        </Dialog>
      ) : null}
    </>
  );
}
