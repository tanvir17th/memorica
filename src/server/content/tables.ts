/**
 * How each content kind (src/admin/types.ts) is stored: its table, how a row
 * becomes the form the admin edits and back, and its child rows (a chapter's
 * sub-events and services, an event's pictures). Form field names are the
 * table's column names, so most kinds need no code of their own.
 */
import { asc, eq, getTableColumns, inArray, isNull, max, sql } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { contentType, fieldsFor, type ContentType } from "@/admin/types";
import type { Field, FormValue } from "@/admin/fields";
import * as s from "@/db/schema";
import type { Db } from "../db";

export type Row = Record<string, unknown> & { status?: string; version: number; pending?: unknown; deletedAt?: Date | null; sortOrder?: number };

export type Adapter = {
  type: ContentType;
  table: PgTable;
  idColumn: PgColumn;
  /** The column that splits the list (tab, section…), as a form/column name. */
  scopeColumn: string | null;
  parseId(id: string): string | number | null;
  idOf(row: Row): string;
  scopeOf(row: Row): string | null;
  getRow(db: Db, id: string | number, lock?: boolean): Promise<Row | null>;
  listRows(db: Db, scope: string | null): Promise<Row[]>;
  toForm(db: Db, row: Row): Promise<FormValue>;
  /** Writes a form into the live columns (and child rows). */
  applyForm(db: Db, row: Row, form: FormValue): Promise<void>;
  insert(db: Db, scope: string | null, form: FormValue, userId: string): Promise<string>;
};

const intId = (id: string) => (/^\d{1,9}$/.test(id) ? Number(id) : null);
const keyId = (id: string) => (/^[a-z0-9_.-]{1,60}$/.test(id) ? id : null);

const topFields = (fields: Field[], exclude: string[] = []) => fields.filter((f) => !exclude.includes(f.name));

function pick(row: Row, fields: Field[]): FormValue {
  return Object.fromEntries(fields.map((f) => [f.name, row[f.name] ?? (f.kind === "strings" || f.kind === "tags" ? [] : f.kind === "boolean" ? false : null)]));
}

function columnsFrom(form: FormValue, fields: Field[]): Record<string, unknown> {
  return Object.fromEntries(fields.map((f) => [f.name, form[f.name] ?? (f.kind === "strings" || f.kind === "tags" ? [] : f.kind === "boolean" ? false : null)]));
}

type SimpleOptions = {
  typeKey: string;
  table: PgTable;
  scopeColumn?: string;
  /** Fields stored elsewhere (child rows), skipped for the row's own columns. */
  childFields?: string[];
  loadChildren?: (db: Db, row: Row) => Promise<FormValue>;
  writeChildren?: (db: Db, row: Row, form: FormValue) => Promise<void>;
};

function simpleAdapter(o: SimpleOptions): Adapter {
  const type = contentType(o.typeKey)!;
  const cols = getTableColumns(o.table) as Record<string, PgColumn>;
  const idColumn = cols.id;
  const sortColumn = cols.sortOrder;
  const fieldsOf = (scope: string | null) => topFields(fieldsFor(type, scope), o.childFields);
  const adapter: Adapter = {
    type, table: o.table, idColumn, scopeColumn: o.scopeColumn ?? null,
    parseId: intId,
    idOf: (row) => String(row.id),
    scopeOf: (row) => (o.scopeColumn ? String(row[o.scopeColumn]) : null),
    async getRow(db, id, lock) {
      const q = db.select().from(o.table as never).where(eq(idColumn, id));
      const rows = (lock ? await q.for("update") : await q) as Row[];
      return rows[0] ?? null;
    },
    async listRows(db, scope) {
      const where = o.scopeColumn && scope ? eq(cols[o.scopeColumn], scope) : undefined;
      return (await db.select().from(o.table as never).where(where).orderBy(asc(sortColumn), asc(idColumn))) as Row[];
    },
    async toForm(db, row) {
      return { ...pick(row, fieldsOf(adapter.scopeOf(row))), ...(o.loadChildren ? await o.loadChildren(db, row) : {}) };
    },
    async applyForm(db, row, form) {
      await db.update(o.table).set(columnsFrom(form, fieldsOf(adapter.scopeOf(row))) as never).where(eq(idColumn, row.id as number));
      if (o.writeChildren) await o.writeChildren(db, row, form);
    },
    async insert(db, scope, form, userId) {
      const where = o.scopeColumn && scope ? eq(cols[o.scopeColumn], scope) : undefined;
      const [m] = (await db.select({ n: max(sortColumn) }).from(o.table as never).where(where)) as { n: unknown }[];
      const values = {
        ...columnsFrom(form, fieldsOf(scope)),
        ...(o.scopeColumn ? { [o.scopeColumn]: scope } : {}),
        status: "draft", sortOrder: Number(m?.n ?? 0) + 1, createdBy: userId, updatedBy: userId,
      };
      const [row] = (await db.insert(o.table).values(values as never).returning()) as Row[];
      if (o.writeChildren) await o.writeChildren(db, row, form);
      return String(row.id);
    },
  };
  return adapter;
}

/* ---------------------------------------------------------- chapters */

const chapters = simpleAdapter({
  typeKey: "chapters",
  table: s.categories,
  childFields: ["subs", "services"],
  async loadChildren(db, row) {
    const subs = await db.select().from(s.subEvents).where(eq(s.subEvents.categoryId, row.id as number)).orderBy(asc(s.subEvents.sortOrder), asc(s.subEvents.id));
    const services = await db.select().from(s.categoryServices).where(eq(s.categoryServices.categoryId, row.id as number)).orderBy(asc(s.categoryServices.sortOrder), asc(s.categoryServices.id));
    return {
      subs: subs.map((x) => ({ id: x.id, name: x.name, description: x.description, points: x.points, mediaId: x.mediaId })),
      services: services.map((x) => ({ name: x.name })),
    };
  },
  async writeChildren(db, row, form) {
    const categoryId = row.id as number;
    const subs = (form.subs ?? []) as { id?: number | null; name: string; description: string | null; points: string[]; mediaId: string | null }[];
    const existing = await db.select({ id: s.subEvents.id }).from(s.subEvents).where(eq(s.subEvents.categoryId, categoryId));
    const keep = new Set(subs.map((x) => x.id).filter((x): x is number => typeof x === "number" && existing.some((e) => e.id === x)));
    const removed = existing.map((e) => e.id).filter((id) => !keep.has(id));
    if (removed.length) await db.delete(s.subEvents).where(inArray(s.subEvents.id, removed));
    // Names are unique per chapter: park kept rows under temporary names first, so swapping two names works.
    for (const id of keep) await db.update(s.subEvents).set({ name: sql`'~' || ${s.subEvents.id}::text` }).where(eq(s.subEvents.id, id));
    for (const [i, x] of subs.entries()) {
      const values = { name: x.name, description: x.description ?? "", points: x.points ?? [], mediaId: x.mediaId ?? null, sortOrder: i + 1 };
      if (typeof x.id === "number" && keep.has(x.id)) await db.update(s.subEvents).set(values).where(eq(s.subEvents.id, x.id));
      else await db.insert(s.subEvents).values({ ...values, categoryId });
    }
    await db.delete(s.categoryServices).where(eq(s.categoryServices.categoryId, categoryId));
    const services = (form.services ?? []) as { name: string }[];
    if (services.length) await db.insert(s.categoryServices).values(services.map((x, i) => ({ categoryId, name: x.name, sortOrder: i + 1 })));
  },
});

/* ------------------------------------------------------------ events */

const events = simpleAdapter({
  typeKey: "events",
  table: s.events,
  childFields: ["media"],
  async loadChildren(db, row) {
    const media = await db.select().from(s.eventMedia).where(eq(s.eventMedia.eventId, row.id as number)).orderBy(asc(s.eventMedia.sortOrder));
    return { media: media.map((m) => ({ mediaId: m.mediaId, placement: m.placement, captionOverride: m.captionOverride, altOverride: m.altOverride })) };
  },
  async writeChildren(db, row, form) {
    const eventId = row.id as number;
    await db.delete(s.eventMedia).where(eq(s.eventMedia.eventId, eventId));
    const media = (form.media ?? []) as { mediaId: string; placement: "gallery" | "hero"; captionOverride: string | null; altOverride: string | null }[];
    if (media.length) {
      await db.insert(s.eventMedia).values(media.map((m, i) => ({
        eventId, mediaId: m.mediaId, placement: m.placement, sortOrder: i + 1, captionOverride: m.captionOverride ?? null, altOverride: m.altOverride ?? null,
      })));
    }
  },
});

/* ------------------------------------------------------------ blocks */

const blocks: Adapter = (() => {
  const base = simpleAdapter({ typeKey: "blocks", table: s.contentItems, scopeColumn: "collection" });
  return {
    ...base,
    async toForm(_db, row) {
      const fields = fieldsFor(base.type, String(row.collection));
      return Object.fromEntries(fields.map((f) => [f.name, f.name === "data" ? row.data : (row[f.name] ?? null)]));
    },
    async applyForm(db, row, form) {
      await db.update(s.contentItems).set({ data: form.data, mediaId: (form.mediaId as string) ?? null, alt: (form.alt as string | null) ?? null })
        .where(eq(s.contentItems.id, row.id as number));
    },
  };
})();

/* ------------------------------------------------------------ slots */

const slots: Adapter = (() => {
  const type = contentType("slots")!;
  return {
    type, table: s.mediaSlots, idColumn: s.mediaSlots.key, scopeColumn: null,
    parseId: keyId,
    idOf: (row) => String(row.key),
    scopeOf: () => null,
    async getRow(db, id, lock) {
      const q = db.select().from(s.mediaSlots).where(eq(s.mediaSlots.key, String(id)));
      return ((lock ? await q.for("update") : await q) as Row[])[0] ?? null;
    },
    async listRows(db) {
      return (await db.select().from(s.mediaSlots).orderBy(asc(s.mediaSlots.key))) as Row[];
    },
    async toForm(_db, row) {
      return { mediaId: row.mediaId ?? null, alt: row.alt ?? null };
    },
    async applyForm(db, row, form) {
      await db.update(s.mediaSlots).set({ mediaId: form.mediaId as string, alt: (form.alt as string | null) ?? null }).where(eq(s.mediaSlots.key, String(row.key)));
    },
    async insert() {
      throw new Error("Page pictures are a fixed set");
    },
  };
})();

/* ---------------------------------------------------------- settings */

const settingsAdapter: Adapter = (() => {
  const type = contentType("settings")!;
  return {
    type, table: s.siteSettings, idColumn: s.siteSettings.key, scopeColumn: "key",
    parseId: keyId,
    idOf: (row) => String(row.key),
    scopeOf: (row) => String(row.key),
    async getRow(db, id, lock) {
      const q = db.select().from(s.siteSettings).where(eq(s.siteSettings.key, String(id)));
      return ((lock ? await q.for("update") : await q) as Row[])[0] ?? null;
    },
    async listRows(db) {
      return (await db.select().from(s.siteSettings).where(inArray(s.siteSettings.key, ["contact", "footer", "page_meta"])).orderBy(asc(s.siteSettings.key))) as Row[];
    },
    async toForm(_db, row) {
      return row.value as FormValue;
    },
    async applyForm(db, row, form) {
      await db.update(s.siteSettings).set({ value: form }).where(eq(s.siteSettings.key, String(row.key)));
    },
    async insert() {
      throw new Error("Settings are a fixed set");
    },
  };
})();

export const ADAPTERS: Record<string, Adapter> = {
  home: simpleAdapter({ typeKey: "home", table: s.homeItems, scopeColumn: "section" }),
  chapters,
  gallery: simpleAdapter({ typeKey: "gallery", table: s.galleryItems, scopeColumn: "tab" }),
  services: simpleAdapter({ typeKey: "services", table: s.services, scopeColumn: "group" }),
  journey: simpleAdapter({ typeKey: "journey", table: s.journeyEntries, scopeColumn: "kind" }),
  reviews: simpleAdapter({ typeKey: "reviews", table: s.testimonials }),
  faqs: simpleAdapter({ typeKey: "faqs", table: s.faqs }),
  team: simpleAdapter({ typeKey: "team", table: s.teamMembers }),
  blocks,
  events,
  slots,
  settings: settingsAdapter,
};

export const adapterFor = (typeKey: string): Adapter | null => ADAPTERS[typeKey] ?? null;

/** Options for "ref" fields: chapters, events and sub-events by id. */
export async function refOptions(db: Db) {
  const cats = await db.select({ id: s.categories.id, name: s.categories.name, status: s.categories.status }).from(s.categories)
    .where(isNull(s.categories.deletedAt)).orderBy(asc(s.categories.sortOrder), asc(s.categories.id));
  const evs = await db.select({ id: s.events.id, title: s.events.title }).from(s.events).where(isNull(s.events.deletedAt)).orderBy(asc(s.events.title));
  const subs = await db.select({ id: s.subEvents.id, name: s.subEvents.name, chapter: s.categories.name }).from(s.subEvents)
    .innerJoin(s.categories, eq(s.categories.id, s.subEvents.categoryId)).orderBy(asc(s.categories.sortOrder), asc(s.subEvents.sortOrder));
  return {
    categories: cats.map((c) => ({ id: c.id, label: c.status === "published" ? c.name : `${c.name} (${c.status})` })),
    events: evs.map((e) => ({ id: e.id, label: e.title })),
    sub_events: subs.map((x) => ({ id: x.id, label: `${x.chapter} · ${x.name}` })),
  };
}

/** Counts used by the overview page. */
export async function contentCounts(db: Db) {
  const out: Record<string, { total: number; drafts: number; pending: number }> = {};
  for (const [key, a] of Object.entries(ADAPTERS)) {
    const cols = getTableColumns(a.table) as Record<string, PgColumn>;
    if (!a.type.publishable) {
      const [r] = (await db.select({ n: sql<number>`count(*)::int` }).from(a.table as never)) as { n: number }[];
      out[key] = { total: Number(r?.n ?? 0), drafts: 0, pending: 0 };
      continue;
    }
    const [r] = (await db.select({
      total: sql<number>`count(*) filter (where ${cols.status} <> 'trashed')::int`,
      drafts: sql<number>`count(*) filter (where ${cols.status} = 'draft')::int`,
      pending: sql<number>`count(*) filter (where ${cols.pending} is not null and ${cols.status} = 'published')::int`,
    }).from(a.table as never)) as { total: number; drafts: number; pending: number }[];
    out[key] = { total: Number(r?.total ?? 0), drafts: Number(r?.drafts ?? 0), pending: Number(r?.pending ?? 0) };
  }
  return out;
}
