/**
 * Form fields of the admin, as plain data shared by the browser (to draw the
 * forms) and the server (to validate what is saved). `formSchema` turns a list
 * of fields into the zod schema both sides use, so they can't disagree.
 *
 * Text is always plain text (FR-124, BR-109): it is stored as typed and
 * escaped when a page shows it.
 */
import { z } from "zod";

type Base = { name: string; label: string; help?: string };

export type Field =
  | (Base & {
      kind: "text"; max: number; min?: number; required?: boolean; rows?: number;
      pattern?: { re: string; message: string }; placeholder?: string;
      /** Optional text is stored as NULL when empty, unless this is set (then ""). */
      keepEmpty?: boolean;
    })
  | (Base & { kind: "number"; min?: number; max?: number; required?: boolean })
  | (Base & { kind: "boolean" })
  | (Base & { kind: "select"; options: { value: string; label: string }[]; required?: boolean })
  | (Base & { kind: "tags"; options: { value: string; label: string }[] })
  | (Base & { kind: "strings"; maxItems: number; maxLength: number; minItems?: number })
  | (Base & { kind: "media"; accept: "image" | "clip"; required?: boolean; minWidth?: number })
  | (Base & { kind: "alt"; media: string })
  | (Base & { kind: "ref"; to: "categories" | "events" | "sub_events"; required?: boolean })
  | (Base & { kind: "color"; required?: boolean })
  | (Base & { kind: "date" })
  | (Base & { kind: "object"; fields: Field[] })
  | (Base & { kind: "list"; fields: Field[]; max: number; min?: number; itemLabel: string })
  /** A row id carried through the form unseen (e.g. sub-events keep their id when edited). */
  | (Base & { kind: "id" });

export type FormValue = Record<string, unknown>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Control characters other than tab and newline never belong in content. */
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

function textSchema(f: Extract<Field, { kind: "text" }>) {
  let t = z.string().max(f.max, `At most ${f.max} characters.`)
    .refine((v) => !CONTROL.test(v), "Remove the invisible control characters.");
  if (!f.rows) t = t.refine((v) => !/[\r\n]/.test(v), "Use a single line.");
  if (f.min) t = t.refine((v) => v.trim().length >= f.min!, `At least ${f.min} characters.`);
  if (f.pattern) {
    const re = new RegExp(f.pattern.re);
    t = t.refine((v) => v === "" || re.test(v), f.pattern.message);
  }
  if (f.required) return t.refine((v) => v.trim().length > 0, "Required.");
  if (f.keepEmpty) return t;
  // Optional text is stored as NULL when left empty.
  return z.union([t, z.null()]).transform((v) => (v == null || v.trim() === "" ? null : v));
}

export function fieldSchema(f: Field): z.ZodType {
  switch (f.kind) {
    case "text": return textSchema(f);
    case "number": {
      let n = z.number({ error: "Enter a number." }).int("Use a whole number.");
      if (f.min != null) n = n.min(f.min, `At least ${f.min}.`);
      if (f.max != null) n = n.max(f.max, `At most ${f.max}.`);
      return f.required ? n : n.nullable();
    }
    case "boolean": return z.boolean();
    case "select": {
      const values = f.options.map((o) => o.value) as [string, ...string[]];
      return f.required ? z.enum(values, { error: "Choose one." }) : z.enum(values).nullable();
    }
    case "tags": {
      const values = f.options.map((o) => o.value) as [string, ...string[]];
      return z.array(z.enum(values)).max(values.length).refine((v) => new Set(v).size === v.length, "Each tag once.");
    }
    case "strings":
      return z.array(z.string().trim().min(1, "Remove empty lines.").max(f.maxLength, `Each line at most ${f.maxLength} characters.`)
        .refine((v) => !CONTROL.test(v), "Remove the invisible control characters."))
        .max(f.maxItems, `At most ${f.maxItems} lines.`)
        .min(f.minItems ?? 0, `At least ${f.minItems} lines.`);
    case "media": {
      const id = z.string().regex(UUID, "Choose a file from the media library.");
      return f.required ? id : id.nullable();
    }
    case "alt":
      // null = use the file's own alt text; "" = decorative; otherwise this placement's alt text
      // (trimmed; only spaces means "not written", i.e. the file's own).
      return z.string().max(150, "Alt text: at most 150 characters.").refine((v) => !/[\r\n]/.test(v) && !CONTROL.test(v), "Use a single line.").nullable()
        .transform((v) => (v === null || v === "" ? v : v.trim() === "" ? null : v.trim()));
    case "ref": {
      const id = z.number({ error: "Choose one." }).int().positive();
      return f.required ? id : id.nullable();
    }
    case "color": {
      const c = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a colour like #d4ae6e.");
      return f.required ? c : c.nullable();
    }
    case "date": return z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-31.")
      .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), "Not a real date.").nullable();
    case "object": return formSchema(f.fields);
    case "list": return z.array(formSchema(f.fields)).max(f.max, `At most ${f.max}.`).min(f.min ?? 0, `At least ${f.min}.`);
    case "id": return z.number().int().positive().nullable().optional().transform((v) => v ?? null);
  }
}

/** Strict object schema for a list of fields: unknown keys are refused. */
export function formSchema(fields: Field[]): z.ZodType<FormValue> {
  return z.strictObject(Object.fromEntries(fields.map((f) => [f.name, fieldSchema(f)]))) as unknown as z.ZodType<FormValue>;
}

/** An empty value for a field (new items and new list rows). */
export function emptyValue(f: Field): unknown {
  switch (f.kind) {
    case "text": return f.required || f.keepEmpty ? "" : null;
    case "number": return f.required ? 0 : null;
    case "boolean": return false;
    case "select": return f.required ? f.options[0]?.value ?? null : null;
    case "tags": case "strings": case "list": return [];
    case "media": case "ref": case "color": case "date": case "id": return null;
    case "alt": return null;
    case "object": return emptyForm(f.fields);
  }
}

export const emptyForm = (fields: Field[]): FormValue => Object.fromEntries(fields.map((f) => [f.name, emptyValue(f)]));

/** Every media id a form refers to, including inside lists (for usage checks and revisions). */
export function mediaIdsOf(fields: Field[], value: FormValue): string[] {
  const out = new Set<string>();
  const walk = (fs: Field[], v: FormValue | undefined) => {
    if (!v) return;
    for (const f of fs) {
      const x = v[f.name];
      if (f.kind === "media" && typeof x === "string") out.add(x);
      else if (f.kind === "object") walk(f.fields, x as FormValue);
      else if (f.kind === "list" && Array.isArray(x)) for (const item of x) walk(f.fields, item as FormValue);
    }
  };
  walk(fields, value);
  return [...out];
}

/**
 * Image placements with their alt choice, for the alt-text rule (BR-108):
 * [{ path, mediaId, alt }] where alt is the placement's alt field value, or
 * undefined when the placement has no alt field (it then uses the file's own).
 */
export function imagePlacements(fields: Field[], value: FormValue, prefix = ""): { path: string; label: string; mediaId: string; alt: string | null | undefined }[] {
  const out: { path: string; label: string; mediaId: string; alt: string | null | undefined }[] = [];
  for (const f of fields) {
    const x = value?.[f.name];
    if (f.kind === "media" && f.accept === "image" && typeof x === "string") {
      const altField = fields.find((g) => g.kind === "alt" && g.media === f.name);
      out.push({ path: `${prefix}${f.name}`, label: f.label, mediaId: x, alt: altField ? (value[altField.name] as string | null) : undefined });
    } else if (f.kind === "object") {
      out.push(...imagePlacements(f.fields, x as FormValue, `${prefix}${f.name}.`));
    } else if (f.kind === "list" && Array.isArray(x)) {
      x.forEach((item, i) => out.push(...imagePlacements(f.fields, item as FormValue, `${prefix}${f.name}.${i}.`)));
    }
  }
  return out;
}

/** Names of the top-level fields whose values differ (revision "diff summary", FR-133). */
export function changedFields(fields: Field[], a: FormValue | null, b: FormValue | null): string[] {
  if (!a || !b) return [];
  return fields.filter((f) => JSON.stringify(a[f.name] ?? null) !== JSON.stringify(b[f.name] ?? null)).map((f) => f.label);
}
