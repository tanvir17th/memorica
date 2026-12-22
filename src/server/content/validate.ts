/**
 * Checks before content is saved or published.
 * - Saving: the form's shape and limits (zod, from the field list), the
 *   page-specific shapes in src/db/content.ts, unique names, and every file it
 *   names being in the media library.
 * - Publishing additionally (BR-108, BR-115, FR-115): files ready, alt text on
 *   every image that needs it, hero pictures wide enough, at most 5 hero slides.
 * - Finally `checkSite` renders every public page from the database as it
 *   would be after the change, inside the same transaction. If any page would
 *   fail, nothing is committed (the live site can't be broken by a publish).
 */
import { and, count, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { fieldsFor, type ContentType } from "@/admin/types";
import { formSchema, imagePlacements, mediaIdsOf, type Field, type FormValue } from "@/admin/fields";
import { collections, settings, type Collection, type SettingKey } from "@/db/content";
import * as s from "@/db/schema";
import { loadContent } from "@/data/load";
import { pages } from "@/data/pages";
import type { Database, Db } from "../db";
import { HttpError, zodFields } from "../http";
import type { Adapter, Row } from "./tables";

type Fields = Record<string, string>;

function fail(title: string, fields: Fields, problems?: string[]): never {
  throw new HttpError(422, title, { fields, ...(problems ? { problems } : {}) });
}

/** Shape, limits and kind-specific rules. Returns the cleaned form. */
export async function validateForm(db: Db, adapter: Adapter, scope: string | null, input: unknown, row: Row | null): Promise<FormValue> {
  const type = adapter.type;
  const fields = fieldsFor(type, scope);
  if (!fields.length) throw new HttpError(404, "Unknown list.");
  const parsed = formSchema(fields).safeParse(input);
  if (!parsed.success) {
    // Report unique-name clashes together with the shape errors (TC-011: all field errors at once).
    const errors = zodFields(parsed.error);
    const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
    const str = (k: string) => (typeof raw[k] === "string" && raw[k] !== "" ? (raw[k] as string) : null);
    const check = async (table: "categories" | "events", column: "key" | "type" | "slug", message: string) => {
      const v = str(column);
      if (v && !errors[column]) await uniqueAmongOthers(db, table, row, column, v, errors, message);
    };
    if (type.key === "chapters") {
      await check("categories", "key", "Another chapter uses this key.");
      await check("categories", "type", "Another chapter uses this contact form option.");
    }
    if (type.key === "events") await check("events", "slug", "Another event uses this address name.");
    fail("Some fields need attention.", errors);
  }
  const form = parsed.data;
  const errors: Fields = {};

  if (type.key === "blocks") {
    const r = collections[scope as Collection]?.safeParse(form.data);
    if (!r) throw new HttpError(404, "Unknown list.");
    if (!r.success) for (const [k, v] of Object.entries(zodFields(r.error))) errors[`data.${k}`] = v;
  }
  if (type.key === "settings") {
    const r = settings[scope as SettingKey]?.safeParse(form);
    if (!r) throw new HttpError(404, "Unknown setting.");
    if (!r.success) Object.assign(errors, zodFields(r.error));
  }
  if (type.key === "chapters") {
    const names = new Map<string, number>();
    ((form.subs ?? []) as { name: string }[]).forEach((x, i) => {
      const k = x.name.trim().toLowerCase();
      if (names.has(k)) errors[`subs.${i}.name`] = "Two sub-events have this name.";
      names.set(k, i);
    });
    await uniqueAmongOthers(db, "categories", row, "key", String(form.key), errors, "Another chapter uses this key.");
    await uniqueAmongOthers(db, "categories", row, "type", String(form.type), errors, "Another chapter uses this contact form option.");
  }
  if (type.key === "events") {
    await uniqueAmongOthers(db, "events", row, "slug", String(form.slug), errors, "Another event uses this address name.");
    const seen = new Set<string>();
    ((form.media ?? []) as { mediaId: string; placement: string }[]).forEach((m, i) => {
      const k = `${m.mediaId}:${m.placement}`;
      if (seen.has(k)) errors[`media.${i}.mediaId`] = "This file is already in the list for this place.";
      seen.add(k);
    });
  }
  Object.assign(errors, await mediaExists(db, fields, form));
  if (Object.keys(errors).length) fail("Some fields need attention.", errors);
  return form;
}

/** A value must not be used by another row's live column or pending edit (TC-011: field error, nothing saved). */
async function uniqueAmongOthers(db: Db, table: "categories" | "events", row: Row | null, column: "key" | "type" | "slug", value: string, errors: Fields, message: string) {
  const others = row ? sql`id <> ${row.id as number}` : sql`true`;
  const r = await db.execute(sql`select count(*)::int as n from ${sql.identifier(table)} where ${others}
    and (lower(${sql.identifier(column)}) = lower(${value}) or lower(pending->>${column}) = lower(${value}))`);
  if (Number((r.rows[0] as { n?: number } | undefined)?.n ?? 0) > 0) errors[column] = message;
}

type Asset = typeof s.mediaAssets.$inferSelect;

async function assetsFor(db: Db, ids: string[]): Promise<Map<string, Asset>> {
  if (!ids.length) return new Map();
  const rows = await db.select().from(s.mediaAssets).where(inArray(s.mediaAssets.id, ids));
  return new Map(rows.map((r) => [r.id, r]));
}

/** Every file the form names exists, isn't in Trash, and is of the right kind. */
async function mediaExists(db: Db, fields: Field[], form: FormValue): Promise<Fields> {
  const errors: Fields = {};
  const assets = await assetsFor(db, mediaIdsOf(fields, form));
  const walk = (fs: Field[], v: FormValue | undefined, prefix: string) => {
    if (!v) return;
    for (const f of fs) {
      const x = v[f.name];
      if (f.kind === "media" && typeof x === "string") {
        const a = assets.get(x);
        if (!a || a.deletedAt || a.status === "trashed") errors[`${prefix}${f.name}`] = "This file is not in the media library (or is in Trash).";
        else if (f.accept === "image" && a.kind !== "image") errors[`${prefix}${f.name}`] = "Choose a picture.";
        else if (f.accept === "clip" && a.kind === "image") errors[`${prefix}${f.name}`] = "Choose a video.";
      } else if (f.kind === "object") walk(f.fields, x as FormValue, `${prefix}${f.name}.`);
      else if (f.kind === "list" && Array.isArray(x)) x.forEach((item, i) => walk(f.fields, item as FormValue, `${prefix}${f.name}.${i}.`));
    }
  };
  walk(fields, form, "");
  return errors;
}

/** Extra rules for publishing; may fill in defaults (BR-115: search description from the summary). */
export async function publishChecks(db: Db, type: ContentType, scope: string | null, form: FormValue, row: Row): Promise<FormValue> {
  const fields = fieldsFor(type, scope);
  const errors: Fields = {};
  const problems: string[] = [];
  const assets = await assetsFor(db, mediaIdsOf(fields, form));

  const walk = (fs: Field[], v: FormValue | undefined, prefix: string) => {
    if (!v) return;
    for (const f of fs) {
      const x = v[f.name];
      if (f.kind === "media" && typeof x === "string") {
        const a = assets.get(x);
        if (a && a.status !== "ready") errors[`${prefix}${f.name}`] = `This file is still ${a.status}.`;
        if (a && f.minWidth && (a.width ?? 0) < f.minWidth) errors[`${prefix}${f.name}`] = `Use a picture at least ${f.minWidth} px wide (this one is ${a.width ?? "?"} px).`;
      } else if (f.kind === "object") walk(f.fields, x as FormValue, `${prefix}${f.name}.`);
      else if (f.kind === "list" && Array.isArray(x)) x.forEach((item, i) => walk(f.fields, item as FormValue, `${prefix}${f.name}.${i}.`));
    }
  };
  walk(fields, form, "");

  // BR-108: alt text on every image that is not decorative. Placements without an
  // alt field are decorative by design (the page shows them with alt="").
  for (const p of imagePlacements(fields, form)) {
    if (p.alt === undefined || (typeof p.alt === "string" && p.alt.trim() !== "") || p.alt === "") continue;
    const a = assets.get(p.mediaId);
    if (a && !a.isDecorative && !a.altText.trim()) {
      const altPath = p.path.replace(/[^.]+$/, (name) => fields.find((f) => f.kind === "alt" && f.media === name)?.name ?? name);
      errors[altPath] = "Add alt text here, or in the media library, or mark the picture decorative.";
      problems.push(`${p.label}: alt text missing`);
    }
  }

  if (type.key === "home" && scope === "hero_slide") {
    const [r] = await db.select({ n: count() }).from(s.homeItems).where(and(
      eq(s.homeItems.section, "hero_slide"), eq(s.homeItems.status, "published"), isNull(s.homeItems.deletedAt), ne(s.homeItems.id, row.id as number)));
    if (Number(r?.n ?? 0) >= 5) problems.push("There are already 5 published hero slides (the most the home page shows). Unpublish one first.");
  }

  const out = { ...form };
  if (type.key === "events") {
    if (!out.coverMediaId) errors.coverMediaId = "Choose a cover picture.";
    if (!String(out.summary ?? "").trim()) errors.summary = "Write a summary.";
    if (!out.seoDescription && out.summary) out.seoDescription = String(out.summary).slice(0, 160);
  }

  if (Object.keys(errors).length || problems.length) {
    fail("This can’t be published yet.", errors, [...problems, ...Object.entries(errors).filter(([k]) => !problems.some((p) => p.includes(k))).map(([, v]) => v)]);
  }
  return out;
}

/**
 * Renders every public page from the database as the transaction sees it.
 * Throws a 422 naming the problem if any page would fail.
 */
export async function checkSite(db: Db): Promise<void> {
  try {
    const content = await loadContent(db as Database);
    for (const build of Object.values(pages)) build(content);
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    throw new HttpError(422, `This change would break a public page, so nothing was changed: ${why}`, { code: "site_check" });
  }
}
