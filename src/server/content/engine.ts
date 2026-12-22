/**
 * The content workflow (FR-110 to FR-113, FR-130, FR-133, BR-101 to BR-104,
 * BR-113, BR-114), the same for every kind:
 *
 *   new → Draft ─publish→ Published ─unpublish→ Unpublished ─publish→ …
 *   any → Trash ─restore→ Draft;  Trash ─purge (Owner)→ gone
 *
 * - Editing a published item keeps the change in `pending` until it is
 *   published again (BR-102); the live page doesn't change meanwhile.
 * - Every change needs the version the editor started from (If-Match); a
 *   stale version gets 409 with who changed it, so the editor can reload or
 *   overwrite (FR-111, TC-012).
 * - Every change stores a revision; the last 50 per item are kept, plus the
 *   latest published one (BR-113). Restoring a revision makes a new draft and
 *   never publishes by itself (BR-114).
 * - Publish, unpublish and trash re-render every public page inside the
 *   transaction (validate.checkSite) before committing.
 * - Site settings and page pictures can't be added or deleted; settings are
 *   live as soon as they are saved (they have no draft state).
 */
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { fieldsFor, type ContentType } from "@/admin/types";
import { mediaIdsOf, changedFields, type FormValue } from "@/admin/fields";
import * as s from "@/db/schema";
import { audit, type RequestInfo } from "../audit";
import type { Session } from "../auth/session";
import type { Database, Db } from "../db";
import { HttpError } from "../http";
import { adapterFor, type Adapter, type Row } from "./tables";
import { checkSite, publishChecks, validateForm } from "./validate";

export const REVISIONS_KEPT = 50;

type Action = "create" | "save" | "publish" | "unpublish" | "trash" | "restore" | "rollback";

export function resolve(typeKey: string): Adapter {
  const a = adapterFor(typeKey);
  if (!a) throw new HttpError(404, "Unknown content type.");
  return a;
}

export function resolveScope(type: ContentType, scope: string | null | undefined): string | null {
  if (!type.scopes) return null;
  if (!scope) return type.scopes[0].value;
  if (!type.scopes.some((x) => x.value === scope)) throw new HttpError(404, "Unknown list.");
  return scope;
}

function parseId(a: Adapter, id: string): string | number {
  const parsed = a.parseId(id);
  if (parsed === null) throw new HttpError(404, "Not found.");
  return parsed;
}

const actorOf = (session: Session) => ({ id: session.user.id, email: session.user.email });
const asForm = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as FormValue) : null);

async function loadRow(db: Db, a: Adapter, id: string | number, lock = false): Promise<Row> {
  const row = await a.getRow(db, id, lock);
  if (!row) throw new HttpError(404, "This item no longer exists.");
  return row;
}

/** The form the editor works on: the pending change if there is one, else the stored values. */
async function currentForm(db: Db, a: Adapter, row: Row): Promise<FormValue> {
  return asForm(row.pending) ?? (await a.toForm(db, row));
}

function titleOf(a: Adapter, row: Row, form: FormValue | null): string {
  return a.type.title(form ?? (row as FormValue), a.scopeOf(row), a.idOf(row)) || a.type.noun;
}

async function editorEmail(db: Db, userId: unknown): Promise<string | null> {
  if (typeof userId !== "string") return null;
  const [u] = await db.select({ email: s.admin_users.email }).from(s.admin_users).where(eq(s.admin_users.id, userId));
  return u?.email ?? null;
}

async function checkVersion(db: Db, row: Row, version: number | null) {
  if (version === null) throw new HttpError(428, "Reload the page and try again (the version you edited is missing).");
  if (row.version !== version) {
    throw new HttpError(409, "Someone saved this after you opened it.", {
      code: "conflict", currentVersion: row.version, updatedAt: row.updatedAt ?? null, updatedBy: await editorEmail(db, row.updatedBy),
    });
  }
}

async function addRevision(db: Db, a: Adapter, row: Row, version: number, action: Action, form: FormValue, userId: string | null) {
  const id = a.idOf(row);
  await db.insert(s.revisions).values({
    entityType: a.type.key, entityId: id, entityVersion: version, action, data: form,
    mediaIds: mediaIdsOf(fieldsFor(a.type, a.scopeOf(row)), form), createdBy: userId,
  });
  // BR-113: keep the newest 50, and always the newest published one.
  await db.execute(sql`delete from revisions where entity_type = ${a.type.key} and entity_id = ${id}
    and id not in (select id from revisions where entity_type = ${a.type.key} and entity_id = ${id} order by id desc limit ${REVISIONS_KEPT})
    and id <> coalesce((select max(id) from revisions where entity_type = ${a.type.key} and entity_id = ${id} and action = 'publish'), -1)`);
}

async function stamp(db: Db, a: Adapter, row: Row, set: Record<string, unknown>, userId: string): Promise<number> {
  const version = row.version + 1;
  const cols = { ...set, version, updatedAt: new Date(), updatedBy: userId };
  await db.update(a.table).set(cols as never).where(eq(a.idColumn, a.parseId(a.idOf(row)) as never));
  return version;
}

/* ------------------------------------------------------------------ reads */

export type ListItem = {
  id: string; title: string; status: string; hasPending: boolean; version: number; sortOrder: number | null;
  updatedAt: string | null; thumbMediaId: string | null;
};

export async function listItems(db: Db, typeKey: string, scopeInput: string | null, trash: boolean): Promise<{ scope: string | null; items: ListItem[] }> {
  const a = resolve(typeKey);
  const scope = resolveScope(a.type, scopeInput);
  const rows = await a.listRows(db, scope);
  const visible = a.type.publishable ? rows.filter((r) => (r.status === "trashed") === trash) : trash ? [] : rows;
  const fields = fieldsFor(a.type, scope);
  const firstImage = fields.find((f) => f.kind === "media" && f.accept === "image");
  const firstMedia = firstImage ?? fields.find((f) => f.kind === "media");
  return {
    scope,
    items: visible.map((row) => {
      const merged = { ...(row as FormValue), ...(asForm(row.pending) ?? {}) };
      const media = firstMedia ? merged[firstMedia.name] : null;
      return {
        id: a.idOf(row), title: titleOf(a, row, merged), status: String(row.status ?? "published"),
        hasPending: row.pending != null, version: row.version, sortOrder: (row.sortOrder as number | undefined) ?? null,
        updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : null,
        thumbMediaId: typeof media === "string" ? media : null,
      };
    }),
  };
}

export type ItemView = {
  type: string; id: string; scope: string | null; title: string; status: string; version: number; hasPending: boolean;
  form: FormValue; live: FormValue | null; updatedAt: string | null; updatedBy: string | null; publishedAt: string | null;
};

export async function getItem(db: Db, typeKey: string, id: string): Promise<ItemView> {
  const a = resolve(typeKey);
  const row = await loadRow(db, a, parseId(a, id));
  const form = await currentForm(db, a, row);
  const live = a.type.publishable && row.status === "published" ? await a.toForm(db, row) : null;
  const iso = (d: unknown) => (d instanceof Date ? d.toISOString() : null);
  return {
    type: a.type.key, id: a.idOf(row), scope: a.scopeOf(row), title: titleOf(a, row, form),
    status: String(row.status ?? "published"), version: row.version, hasPending: row.pending != null,
    form, live, updatedAt: iso(row.updatedAt), updatedBy: await editorEmail(db, row.updatedBy), publishedAt: iso(row.publishedAt),
  };
}

/* ---------------------------------------------------------------- changes */

export async function createItem(db: Database, session: Session, typeKey: string, scopeInput: string | null, input: unknown, req: RequestInfo) {
  const a = resolve(typeKey);
  if (a.type.fixedSet) throw new HttpError(405, `${a.type.label} can't be added; edit the existing ones.`);
  const scope = resolveScope(a.type, scopeInput);
  return db.transaction(async (tx) => {
    const form = await validateForm(tx, a, scope, input, null);
    const id = await a.insert(tx, scope, form, session.user.id);
    const row = await loadRow(tx, a, parseId(a, id));
    await addRevision(tx, a, row, row.version, "create", form, session.user.id);
    await audit(tx, { actor: actorOf(session), req, action: "content.create", targetType: a.type.key, targetId: id, details: { title: titleOf(a, row, form), scope } });
    return { id, version: row.version, status: String(row.status) };
  });
}

export async function saveItem(db: Database, session: Session, typeKey: string, id: string, input: unknown, version: number | null, req: RequestInfo) {
  const a = resolve(typeKey);
  return db.transaction(async (tx) => {
    const row = await loadRow(tx, a, parseId(a, id), true);
    await checkVersion(tx, row, version);
    if (row.status === "trashed") throw new HttpError(409, "This item is in Trash. Restore it before editing.");
    const form = await validateForm(tx, a, a.scopeOf(row), input, row);
    let next: number;
    if (!a.type.publishable) {
      await a.applyForm(tx, row, form);
      next = await stamp(tx, a, row, {}, session.user.id);
      await checkSite(tx);
      await audit(tx, { actor: actorOf(session), req, action: "settings.save", targetType: a.type.key, targetId: a.idOf(row) });
    } else if (row.status === "published") {
      next = await stamp(tx, a, row, { pending: form }, session.user.id);
    } else {
      await a.applyForm(tx, row, form);
      next = await stamp(tx, a, row, { pending: null }, session.user.id);
    }
    await addRevision(tx, a, row, next, "save", form, session.user.id);
    return { version: next, status: String(row.status ?? "published"), hasPending: a.type.publishable && row.status === "published", live: !a.type.publishable };
  });
}

export type Transition = "publish" | "unpublish" | "trash" | "restore";

/** Returns whether the public pages changed (and need refreshing). */
export async function transition(db: Database, session: Session, typeKey: string, id: string, action: Transition, version: number | null, req: RequestInfo) {
  const a = resolve(typeKey);
  if (!a.type.publishable) throw new HttpError(405, "Settings are live as soon as they are saved.");
  if (a.type.fixedSet && (action === "trash" || action === "unpublish")) {
    throw new HttpError(405, "Page pictures can be replaced but not removed: the page needs them.");
  }
  return db.transaction(async (tx) => {
    const row = await loadRow(tx, a, parseId(a, id), true);
    await checkVersion(tx, row, version);
    const scope = a.scopeOf(row);
    const wasLive = row.status === "published";
    const title = titleOf(a, row, await currentForm(tx, a, row));
    let next: number;
    let form: FormValue;
    switch (action) {
      case "publish": {
        if (row.status === "trashed") throw new HttpError(409, "Restore this item from Trash first.");
        form = await validateForm(tx, a, scope, await currentForm(tx, a, row), row);
        form = await publishChecks(tx, a.type, scope, form, row);
        await a.applyForm(tx, row, form);
        next = await stamp(tx, a, row, { status: "published", pending: null, publishedAt: new Date(), deletedAt: null }, session.user.id);
        await checkSite(tx);
        break;
      }
      case "unpublish": {
        if (row.status !== "published") throw new HttpError(409, "Only published items can be unpublished.");
        form = await currentForm(tx, a, row);
        next = await stamp(tx, a, row, { status: "unpublished" }, session.user.id);
        await checkSite(tx);
        break;
      }
      case "trash": {
        if (row.status === "trashed") throw new HttpError(409, "Already in Trash.");
        await blockIfInUse(tx, a, row);
        form = await currentForm(tx, a, row);
        next = await stamp(tx, a, row, { status: "trashed", deletedAt: new Date() }, session.user.id);
        if (wasLive) await checkSite(tx);
        break;
      }
      case "restore": {
        if (row.status !== "trashed") throw new HttpError(409, "Only items in Trash can be restored.");
        form = await currentForm(tx, a, row);
        if (row.pending != null) await a.applyForm(tx, row, form);
        next = await stamp(tx, a, row, { status: "draft", pending: null, deletedAt: null }, session.user.id);
        break;
      }
    }
    await addRevision(tx, a, row, next, action, form, session.user.id);
    await audit(tx, { actor: actorOf(session), req, action: `content.${action}`, targetType: a.type.key, targetId: a.idOf(row), details: { title, scope } });
    return { version: next, liveChanged: action === "publish" || action === "unpublish" || (action === "trash" && wasLive) };
  });
}

/** FR-114 AC2: a chapter used by events, home cards or journey entries can't go to Trash. */
async function blockIfInUse(db: Db, a: Adapter, row: Row) {
  if (a.type.key !== "chapters") return;
  const id = row.id as number;
  const r = await db.execute(sql`select
    (select count(*)::int from events where category_id = ${id} and status <> 'trashed') as events,
    (select count(*)::int from home_items where category_id = ${id} and status <> 'trashed') as home,
    (select count(*)::int from journey_entries where category_id = ${id} and status <> 'trashed') as journey`);
  const c = r.rows[0] as { events: number; home: number; journey: number };
  const uses = [c.events && `${c.events} event(s)`, c.home && `${c.home} home page card(s)`, c.journey && `${c.journey} journey entr(ies)`].filter(Boolean);
  if (uses.length) throw new HttpError(409, `This chapter is still used by ${uses.join(", ")}. Move or remove them first.`, { code: "in_use" });
}

/** Owner only (route permission). Deletes an item in Trash for good; asks for its title as confirmation (FR-113). */
export async function purgeItem(db: Database, session: Session, typeKey: string, id: string, confirm: string, req: RequestInfo) {
  const a = resolve(typeKey);
  if (!a.type.publishable || a.type.fixedSet) throw new HttpError(405, "This can't be deleted.");
  return db.transaction(async (tx) => {
    const row = await loadRow(tx, a, parseId(a, id), true);
    if (row.status !== "trashed") throw new HttpError(409, "Move this item to Trash first.");
    const title = titleOf(a, row, await currentForm(tx, a, row));
    if (confirm.trim() !== title.trim()) throw new HttpError(422, "Type the title exactly to confirm.", { fields: { confirm: `Type “${title}”.` } });
    if (a.type.key === "chapters") await blockIfInUse(tx, a, { ...row, status: "draft" });
    await tx.delete(s.previewTokens).where(and(eq(s.previewTokens.entityType, a.type.key), eq(s.previewTokens.entityId, a.idOf(row))));
    await tx.delete(s.revisions).where(and(eq(s.revisions.entityType, a.type.key), eq(s.revisions.entityId, a.idOf(row))));
    await tx.delete(a.table).where(eq(a.idColumn, row.id as number));
    await audit(tx, { actor: actorOf(session), req, action: "content.purge", targetType: a.type.key, targetId: a.idOf(row), details: { title } });
  });
}

/* -------------------------------------------------------------- revisions */

export async function listRevisions(db: Db, typeKey: string, id: string) {
  const a = resolve(typeKey);
  const row = await loadRow(db, a, parseId(a, id));
  const fields = fieldsFor(a.type, a.scopeOf(row));
  const revs = await db.select({ rev: s.revisions, email: s.admin_users.email }).from(s.revisions)
    .leftJoin(s.admin_users, eq(s.admin_users.id, s.revisions.createdBy))
    .where(and(eq(s.revisions.entityType, a.type.key), eq(s.revisions.entityId, a.idOf(row))))
    .orderBy(desc(s.revisions.id)).limit(REVISIONS_KEPT + 1);
  // Files referenced by a revision that are gone or in Trash (FR-133 AC2).
  const ids = [...new Set(revs.flatMap((r) => r.rev.mediaIds))];
  const present = ids.length
    ? new Set((await db.select({ id: s.mediaAssets.id }).from(s.mediaAssets).where(and(inArray(s.mediaAssets.id, ids), sql`${s.mediaAssets.deletedAt} is null`))).map((m) => m.id))
    : new Set<string>();
  return revs.map((r, i) => ({
    id: r.rev.id, version: r.rev.entityVersion, action: r.rev.action, at: r.rev.createdAt.toISOString(), by: r.email ?? null,
    changed: changedFields(fields, asForm(revs[i + 1]?.rev.data), asForm(r.rev.data)),
    missingMedia: r.rev.mediaIds.filter((m) => !present.has(m)).length,
  }));
}

export async function getRevision(db: Db, typeKey: string, id: string, revId: number) {
  const a = resolve(typeKey);
  const [rev] = await db.select().from(s.revisions).where(and(eq(s.revisions.id, revId), eq(s.revisions.entityType, a.type.key), eq(s.revisions.entityId, String(parseId(a, id)))));
  if (!rev) throw new HttpError(404, "No such revision.");
  return { id: rev.id, version: rev.entityVersion, action: rev.action, data: rev.data as FormValue, at: rev.createdAt.toISOString() };
}

/** BR-114: the chosen revision becomes the new draft (or pending change); nothing is published. */
export async function restoreRevision(db: Database, session: Session, typeKey: string, id: string, revId: number, version: number | null, req: RequestInfo) {
  const a = resolve(typeKey);
  const rev = await getRevision(db, typeKey, id, revId);
  return db.transaction(async (tx) => {
    const row = await loadRow(tx, a, parseId(a, id), true);
    await checkVersion(tx, row, version);
    if (row.status === "trashed") throw new HttpError(409, "Restore this item from Trash first.");
    const fields = fieldsFor(a.type, a.scopeOf(row));
    const missing = mediaIdsOf(fields, rev.data);
    if (missing.length) {
      const found = await tx.select({ id: s.mediaAssets.id }).from(s.mediaAssets).where(and(inArray(s.mediaAssets.id, missing), sql`${s.mediaAssets.deletedAt} is null`));
      const gone = missing.filter((m) => !found.some((f) => f.id === m));
      if (gone.length) throw new HttpError(409, `This revision uses ${gone.length} file(s) that are no longer in the media library, so it can't be restored as it was.`, { code: "missing_media" });
    }
    const form = await validateForm(tx, a, a.scopeOf(row), rev.data, row);
    let next: number;
    if (!a.type.publishable) {
      await a.applyForm(tx, row, form);
      next = await stamp(tx, a, row, {}, session.user.id);
      await checkSite(tx);
    } else if (row.status === "published") {
      next = await stamp(tx, a, row, { pending: form }, session.user.id);
    } else {
      await a.applyForm(tx, row, form);
      next = await stamp(tx, a, row, { pending: null }, session.user.id);
    }
    await addRevision(tx, a, row, next, "rollback", form, session.user.id);
    await audit(tx, { actor: actorOf(session), req, action: "content.rollback", targetType: a.type.key, targetId: a.idOf(row), details: { revision: rev.id, revisionVersion: rev.version } });
    return { version: next, live: !a.type.publishable };
  });
}

/* ---------------------------------------------------------------- reorder */

/**
 * FR-112: the complete new order of one list. It takes effect on the live
 * site at once (each item keeps its own draft/published state); recorded in
 * the audit log.
 */
export async function reorder(db: Database, session: Session, typeKey: string, scopeInput: string | null, ids: string[], req: RequestInfo) {
  const a = resolve(typeKey);
  if (a.type.fixedSet) throw new HttpError(405, "This list has no order.");
  const scope = resolveScope(a.type, scopeInput);
  return db.transaction(async (tx) => {
    const rows = (await a.listRows(tx, scope)).filter((r) => r.status !== "trashed");
    const current = rows.map((r) => a.idOf(r));
    const unique = new Set(ids);
    if (unique.size !== ids.length || ids.length !== current.length || ids.some((x) => !current.includes(x))) {
      throw new HttpError(422, "The list changed while you were ordering it. Reload and try again.", { code: "stale_order" });
    }
    const byId = new Map(rows.map((r) => [a.idOf(r), r]));
    for (const [i, id] of ids.entries()) {
      const row = byId.get(id)!;
      if (row.sortOrder !== i + 1) await tx.update(a.table).set({ sortOrder: i + 1 } as never).where(eq(a.idColumn, row.id as number));
    }
    await checkSite(tx);
    await audit(tx, { actor: actorOf(session), req, action: "content.reorder", targetType: a.type.key, details: { scope, order: ids } });
    return { liveChanged: rows.some((r) => r.status === "published") };
  });
}
