"use client";
/**
 * Draws a form from the shared field list (src/admin/fields.ts), so the
 * browser and the server always agree on what a form contains. Errors come
 * back from the server keyed by path ("data.title", "subs.2.name") and are
 * shown next to the field they belong to.
 */
import { createContext, useContext, useEffect, useId, useState, type ReactNode } from "react";
import { emptyValue, type Field, type FormValue } from "@/admin/fields";
import type { MediaView } from "@/server/media/library";

export type RefOptions = Record<"categories" | "events" | "sub_events", { id: number; label: string }[]>;

type Ctx = {
  errors: Record<string, string>;
  refs: RefOptions;
  media: Record<string, MediaView>;
  pick: (accept: "image" | "clip", done: (m: MediaView) => void) => void;
  readOnly: boolean;
};

export const FieldsContext = createContext<Ctx>({
  errors: {}, refs: { categories: [], events: [], sub_events: [] }, media: {}, pick: () => {}, readOnly: false,
});

const domId = (path: string) => `f-${path.replace(/[^A-Za-z0-9_-]/g, "-")}`;

function Shell({ f, path, children, counter, group }: { f: Field; path: string; children: ReactNode; counter?: string; group?: boolean }) {
  const { errors } = useContext(FieldsContext);
  const error = errors[path];
  const id = domId(path);
  return (
    <div className="field">
      {group ? <span className="label" id={`${id}-label`}>{f.label}</span> : <label htmlFor={id}>{f.label}</label>}
      {children}
      {f.help || counter ? <div className="help" id={`${id}-help`}>{f.help}{f.help && counter ? " · " : ""}{counter}</div> : null}
      {error ? <div className="error-text" id={`${id}-error`} role="alert">{error}</div> : null}
    </div>
  );
}

function describedBy(path: string, f: Field, errors: Record<string, string>) {
  const id = domId(path);
  return [f.help ? `${id}-help` : null, errors[path] ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
}

/** A list of short texts edited as one line each. */
function LinesInput({ f, path, value, onChange }: { f: Extract<Field, { kind: "strings" }>; path: string; value: string[]; onChange: (v: string[]) => void }) {
  const { errors, readOnly } = useContext(FieldsContext);
  const [text, setText] = useState(value.join("\n"));
  useEffect(() => {
    // Follow outside changes (restored drafts, revisions), not our own typing.
    if (text.split("\n").map((x) => x.trim()).filter(Boolean).join("\n") !== value.join("\n")) setText(value.join("\n"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <Shell f={f} path={path} counter={`One per line, at most ${f.maxItems}`}>
      <textarea id={domId(path)} rows={Math.min(Math.max(value.length + 1, 3), 10)} value={text} readOnly={readOnly}
        aria-invalid={errors[path] ? true : undefined} aria-describedby={describedBy(path, f, errors)}
        onChange={(e) => {
          setText(e.target.value);
          onChange(e.target.value.split("\n").map((x) => x.trim()).filter(Boolean));
        }} />
    </Shell>
  );
}

export function MediaThumb({ m, label }: { m: MediaView | undefined; label?: string }) {
  if (!m) return <div className="pic" aria-hidden="true">{label ?? "None"}</div>;
  if (m.thumb) return <div className="pic" style={{ backgroundImage: `url("${m.thumb.replace(/"/g, "%22")}")` }} aria-hidden="true" />;
  return <div className="pic" aria-hidden="true">{m.kind === "image" ? "Picture" : "Video"}</div>;
}

function MediaInput({ f, path, value, onChange }: { f: Extract<Field, { kind: "media" }>; path: string; value: string | null; onChange: (v: string | null) => void }) {
  const { errors, media, pick, readOnly } = useContext(FieldsContext);
  const m = value ? media[value] : undefined;
  const id = domId(path);
  return (
    <Shell f={f} path={path} group>
      <div className="media-field" role="group" aria-labelledby={`${id}-label`} aria-describedby={describedBy(path, f, errors)}>
        <MediaThumb m={m} />
        <div>
          <div className="small">{value ? (m ? <>{m.name}{m.width ? <span className="muted"> · {m.width}×{m.height}</span> : null}{m.status !== "ready" || m.deletedAt ? <span className="badge failed" style={{ marginLeft: 6 }}>{m.deletedAt ? "in Trash" : m.status}</span> : null}</> : <span className="muted">File {value.slice(0, 8)}…</span>) : <span className="muted">No file chosen</span>}</div>
          {readOnly ? null : (
            <div className="row" style={{ marginTop: 6 }}>
              <button type="button" id={id} className="btn small" aria-invalid={errors[path] ? true : undefined}
                onClick={() => pick(f.accept, (chosen) => onChange(chosen.id))}>{value ? "Change…" : "Choose…"}</button>
              {value && !f.required ? <button type="button" className="btn small" onClick={() => onChange(null)}>Remove</button> : null}
              {f.minWidth ? <span className="small muted">At least {f.minWidth} px wide</span> : null}
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}

/** Alt text for one placement: the file's own, none (decorative), or its own text here (BR-108). */
function AltInput({ f, path, value, onChange, sibling }: { f: Extract<Field, { kind: "alt" }>; path: string; value: string | null; onChange: (v: string | null) => void; sibling: FormValue }) {
  const { errors, media, readOnly } = useContext(FieldsContext);
  const mediaId = sibling[f.media];
  const m = typeof mediaId === "string" ? media[mediaId] : undefined;
  const mode = value === null ? "file" : value === "" ? "none" : "own";
  const name = useId();
  const id = domId(path);
  const own = m ? (m.isDecorative ? "decorative (no alt text)" : m.altText ? `“${m.altText}”` : "none yet: add it in the media library") : "choose a picture first";
  return (
    <Shell f={f} path={path} group>
      <div role="radiogroup" aria-labelledby={`${id}-label`} aria-describedby={describedBy(path, f, errors)}>
        <label className="check"><input type="radio" name={name} checked={mode === "file"} disabled={readOnly} onChange={() => onChange(null)} />The picture’s own ({own})</label>
        <label className="check"><input type="radio" name={name} checked={mode === "own"} disabled={readOnly} onChange={() => onChange(m?.altText || " ")} />Write one for this place</label>
        <label className="check"><input type="radio" name={name} checked={mode === "none"} disabled={readOnly} onChange={() => onChange("")} />Decorative here (no alt text)</label>
      </div>
      {mode === "own" ? (
        <input id={id} type="text" maxLength={150} value={value ?? ""} readOnly={readOnly} style={{ marginTop: 8 }} aria-invalid={errors[path] ? true : undefined}
          aria-label={`${f.label}: text`} onChange={(e) => onChange(e.target.value === "" ? " " : e.target.value)} />
      ) : null}
    </Shell>
  );
}

export function FieldInput({ f, path, value, onChange, sibling }: { f: Field; path: string; value: unknown; onChange: (v: unknown) => void; sibling: FormValue }) {
  const { errors, refs, readOnly } = useContext(FieldsContext);
  const id = domId(path);
  const common = { id, "aria-invalid": errors[path] ? true : undefined, "aria-describedby": describedBy(path, f, errors) } as const;
  switch (f.kind) {
    case "id": return null;
    case "text": {
      const v = typeof value === "string" ? value : "";
      const counter = `${v.length}/${f.max}`;
      return (
        <Shell f={f} path={path} counter={counter}>
          {f.rows
            ? <textarea {...common} rows={f.rows} maxLength={f.max} value={v} readOnly={readOnly} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />
            : <input {...common} type="text" maxLength={f.max} value={v} readOnly={readOnly} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />}
        </Shell>
      );
    }
    case "number":
      return (
        <Shell f={f} path={path}>
          <input {...common} type="number" inputMode="numeric" step={1} min={f.min} max={f.max} value={typeof value === "number" ? value : ""} readOnly={readOnly}
            onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} />
        </Shell>
      );
    case "boolean":
      return (
        <div className="field">
          <label className="check"><input {...common} type="checkbox" checked={value === true} disabled={readOnly} onChange={(e) => onChange(e.target.checked)} />{f.label}</label>
          {f.help ? <div className="help" id={`${id}-help`}>{f.help}</div> : null}
          {errors[path] ? <div className="error-text" id={`${id}-error`} role="alert">{errors[path]}</div> : null}
        </div>
      );
    case "select":
      return (
        <Shell f={f} path={path}>
          <select {...common} value={typeof value === "string" ? value : ""} disabled={readOnly} onChange={(e) => onChange(e.target.value === "" ? null : e.target.value)}>
            {f.required ? null : <option value="">(none)</option>}
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Shell>
      );
    case "tags": {
      const list = Array.isArray(value) ? (value as string[]) : [];
      return (
        <Shell f={f} path={path} group>
          <div role="group" aria-labelledby={`${id}-label`}>
            {f.options.map((o) => (
              <label key={o.value} className="check">
                <input type="checkbox" checked={list.includes(o.value)} disabled={readOnly}
                  onChange={(e) => onChange(e.target.checked ? f.options.map((x) => x.value).filter((x) => x === o.value || list.includes(x)) : list.filter((x) => x !== o.value))} />
                {o.label}
              </label>
            ))}
          </div>
        </Shell>
      );
    }
    case "strings":
      return <LinesInput f={f} path={path} value={Array.isArray(value) ? (value as string[]) : []} onChange={onChange} />;
    case "media":
      return <MediaInput f={f} path={path} value={typeof value === "string" ? value : null} onChange={onChange} />;
    case "alt":
      return <AltInput f={f} path={path} value={typeof value === "string" ? value : null} onChange={onChange} sibling={sibling} />;
    case "ref": {
      const options = refs[f.to] ?? [];
      return (
        <Shell f={f} path={path}>
          <select {...common} value={typeof value === "number" ? String(value) : ""} disabled={readOnly} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}>
            <option value="">{f.required ? "Choose…" : "(none)"}</option>
            {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </Shell>
      );
    }
    case "color": {
      const v = typeof value === "string" ? value : "";
      return (
        <Shell f={f} path={path}>
          <div className="row">
            <input type="color" aria-label={`${f.label}: picker`} value={/^#[0-9a-fA-F]{6}$/.test(v) ? v : "#d4ae6e"} disabled={readOnly} onChange={(e) => onChange(e.target.value)} style={{ width: 48, height: 38, padding: 2, background: "none", border: "1px solid var(--line-2)" }} />
            <input {...common} type="text" maxLength={7} value={v} readOnly={readOnly} style={{ maxWidth: 140 }} onChange={(e) => onChange(e.target.value || null)} />
          </div>
        </Shell>
      );
    }
    case "date":
      return (
        <Shell f={f} path={path}>
          <input {...common} type="date" value={typeof value === "string" ? value : ""} readOnly={readOnly} onChange={(e) => onChange(e.target.value || null)} style={{ maxWidth: 220 }} />
        </Shell>
      );
    case "object": {
      const v = (value && typeof value === "object" ? value : {}) as FormValue;
      return (
        <fieldset className="group">
          <legend>{f.label}</legend>
          <FieldList fields={f.fields} value={v} prefix={`${path}.`} onChange={onChange} />
        </fieldset>
      );
    }
    case "list": {
      const items = Array.isArray(value) ? (value as FormValue[]) : [];
      const set = (next: FormValue[]) => onChange(next);
      const move = (i: number, d: number) => {
        const next = [...items];
        const [x] = next.splice(i, 1);
        next.splice(i + d, 0, x);
        set(next);
      };
      return (
        <fieldset className="group">
          <legend>{f.label} ({items.length}{f.max ? ` of at most ${f.max}` : ""})</legend>
          {errors[path] ? <div className="error-text" role="alert" style={{ marginBottom: 8 }}>{errors[path]}</div> : null}
          {items.map((item, i) => (
            <div className="list-item" key={i}>
              <header>
                <span>{f.itemLabel} {i + 1}</span>
                {readOnly ? null : (
                  <span className="row">
                    <button type="button" className="btn small" disabled={i === 0} aria-label={`Move ${f.itemLabel} ${i + 1} up`} onClick={() => move(i, -1)}>↑</button>
                    <button type="button" className="btn small" disabled={i === items.length - 1} aria-label={`Move ${f.itemLabel} ${i + 1} down`} onClick={() => move(i, 1)}>↓</button>
                    <button type="button" className="btn small danger" aria-label={`Remove ${f.itemLabel} ${i + 1}`} onClick={() => set(items.filter((_, j) => j !== i))}>Remove</button>
                  </span>
                )}
              </header>
              <FieldList fields={f.fields} value={item} prefix={`${path}.${i}.`} onChange={(v) => set(items.map((x, j) => (j === i ? (v as FormValue) : x)))} />
            </div>
          ))}
          {readOnly || items.length >= f.max ? null : (
            <p><button type="button" className="btn small" onClick={() => set([...items, Object.fromEntries(f.fields.map((x) => [x.name, emptyValue(x)]))])}>Add {f.itemLabel.toLowerCase()}</button></p>
          )}
        </fieldset>
      );
    }
  }
}

export function FieldList({ fields, value, prefix = "", onChange }: { fields: Field[]; value: FormValue; prefix?: string; onChange: (v: FormValue) => void }) {
  return (
    <>
      {fields.map((f) => (
        <FieldInput key={f.name} f={f} path={`${prefix}${f.name}`} value={value[f.name]} sibling={value}
          onChange={(v) => onChange({ ...value, [f.name]: v })} />
      ))}
    </>
  );
}
