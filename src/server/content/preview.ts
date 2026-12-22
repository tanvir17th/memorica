/**
 * Preview links (FR-131, SEC-119). A link shows one saved version of one item
 * on the real page templates, for 24 hours, to anyone holding it (so it can be
 * sent to a client), and can be withdrawn. The link is /preview/<id>_<HMAC>,
 * outside the admin address so sharing it doesn't reveal that: the HMAC
 * proves the server made it; the row says what it shows and until when.
 *
 * To render, the version is written as if published inside a transaction,
 * the page is built from that, and the transaction is rolled back: nothing
 * is ever saved, and the preview uses exactly the code the live page uses.
 */
import { and, eq, gt, isNull } from "drizzle-orm";
import type { PageKey } from "@/admin/types";
import type { FormValue } from "@/admin/fields";
import * as s from "@/db/schema";
import { loadContent } from "@/data/load";
import { pages, type PageProps } from "@/data/pages";
import { audit, type RequestInfo } from "../audit";
import type { Session } from "../auth/session";
import type { Database } from "../db";
import { HttpError } from "../http";
import { previewTokenId, signPreview } from "../preview-token";
import { resolve } from "./engine";

export const PREVIEW_TTL_MS = 24 * 60 * 60_000;

export async function createPreview(db: Database, session: Session, typeKey: string, id: string, req: RequestInfo) {
  const a = resolve(typeKey);
  const row = await a.getRow(db, a.parseId(id) ?? -1);
  if (!row) throw new HttpError(404, "This item no longer exists.");
  const scope = a.scopeOf(row);
  const shownOn = a.type.pages(scope, a.idOf(row));
  if (!shownOn.length) throw new HttpError(409, "This kind of content isn't shown on the site yet, so there is nothing to preview.");
  const form = (row.pending as FormValue | null) ?? (await a.toForm(db, row));
  return db.transaction(async (tx) => {
    // The link shows this exact version: make sure a revision of it exists.
    const [rev] = await tx.select({ id: s.revisions.id }).from(s.revisions).where(and(
      eq(s.revisions.entityType, a.type.key), eq(s.revisions.entityId, a.idOf(row)), eq(s.revisions.entityVersion, row.version)));
    if (!rev) {
      await tx.insert(s.revisions).values({ entityType: a.type.key, entityId: a.idOf(row), entityVersion: row.version, action: "save", data: form, createdBy: session.user.id });
    }
    const [token] = await tx.insert(s.previewTokens).values({
      entityType: a.type.key, entityId: a.idOf(row), entityVersion: row.version, createdBy: session.user.id,
      expiresAt: new Date(Date.now() + PREVIEW_TTL_MS),
    }).returning();
    await audit(tx, { actor: { id: session.user.id, email: session.user.email }, req, action: "preview.create", targetType: a.type.key, targetId: a.idOf(row), details: { version: row.version } });
    const value = `${token.id}_${signPreview(token.id)}`;
    return { url: `/preview/${value}`, pages: shownOn, expiresAt: token.expiresAt.toISOString(), id: token.id };
  });
}

export async function revokePreviews(db: Database, session: Session, typeKey: string, id: string, req: RequestInfo) {
  const a = resolve(typeKey);
  const rows = await db.update(s.previewTokens).set({ revokedAt: new Date() })
    .where(and(eq(s.previewTokens.entityType, a.type.key), eq(s.previewTokens.entityId, id), isNull(s.previewTokens.revokedAt)))
    .returning({ id: s.previewTokens.id });
  await audit(db, { actor: { id: session.user.id, email: session.user.email }, req, action: "preview.revoke", targetType: a.type.key, targetId: id, details: { links: rows.length } });
  return rows.length;
}

class Rollback extends Error {}

export type PreviewResult =
  | { ok: true; page: PageKey; pages: PageKey[]; props: PageProps<PageKey>; label: string; version: number; expiresAt: string }
  | { ok: false; reason: string };

/** Null when the link is unknown, tampered with, withdrawn or expired (the page answers 404). */
export async function renderPreview(db: Database, value: string, pageParam: string | null): Promise<PreviewResult | null> {
  const id = previewTokenId(value);
  if (!id) return null;
  const [token] = await db.select().from(s.previewTokens)
    .where(and(eq(s.previewTokens.id, id), isNull(s.previewTokens.revokedAt), gt(s.previewTokens.expiresAt, new Date())));
  if (!token) return null;
  const a = resolve(token.entityType);
  const [rev] = await db.select().from(s.revisions).where(and(
    eq(s.revisions.entityType, token.entityType), eq(s.revisions.entityId, token.entityId), eq(s.revisions.entityVersion, token.entityVersion)));
  if (!rev) return null;
  let out: PreviewResult | null = null;
  try {
    await db.transaction(async (tx) => {
      const row = await a.getRow(tx, a.parseId(token.entityId) ?? -1, true);
      if (!row) {
        out = null;
        throw new Rollback();
      }
      const scope = a.scopeOf(row);
      const shownOn = a.type.pages(scope, a.idOf(row));
      const page = (shownOn.includes(pageParam as PageKey) ? pageParam : shownOn[0]) as PageKey | undefined;
      if (!page) {
        out = null;
        throw new Rollback();
      }
      try {
        await a.applyForm(tx, row, rev.data as FormValue);
        if (a.type.publishable) {
          await tx.update(a.table).set({ status: "published", deletedAt: null, pending: null } as never).where(eq(a.idColumn, a.parseId(a.idOf(row)) as never));
        }
        const content = await loadContent(tx as unknown as Database);
        const props = pages[page](content) as PageProps<PageKey>;
        const label = `${a.type.title(rev.data as FormValue, scope, a.idOf(row)) || a.type.noun} (${a.type.noun}, version ${token.entityVersion})`;
        out = { ok: true, page, pages: shownOn, props, label, version: token.entityVersion, expiresAt: token.expiresAt.toISOString() };
      } catch (e) {
        if (e instanceof Rollback) throw e;
        out = { ok: false, reason: e instanceof Error ? e.message : String(e) };
      }
      throw new Rollback();
    });
  } catch (e) {
    if (!(e instanceof Rollback)) throw e;
  }
  return out;
}
