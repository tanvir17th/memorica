/** Content API (SRS §5.2, adapted to every kind): list, read, create, save, state changes, revisions, order, preview. */
import { z } from "zod";
import { contentType } from "@/admin/types";
import { createItem, getItem, getRevision, listItems, listRevisions, purgeItem, reorder, restoreRevision, saveItem, transition, type Transition } from "../content/engine";
import { createPreview, revokePreviews } from "../content/preview";
import { refreshSite } from "../content/revalidate";
import { contentCounts, refOptions } from "../content/tables";
import { HttpError, json, type Route, type SessionCtx } from "../http";
import type { Permission } from "../rbac";

/** Owner-only kinds need their own permission; everything else needs content editing. */
const edit = (params: Record<string, string>): Permission => contentType(params.type)?.permission ?? "content.edit";
const publish = (params: Record<string, string>): Permission => {
  const p = edit(params);
  return p === "content.edit" ? "content.publish" : p;
};

/** If-Match: "3" or 3 (the version the editor started from). */
function ifMatch(ctx: SessionCtx): number | null {
  const raw = ctx.req.headers.get("if-match")?.replace(/^W\//, "").replace(/"/g, "").trim();
  return raw && /^\d{1,9}$/.test(raw) ? Number(raw) : null;
}

async function withRefresh(ctx: SessionCtx, result: Record<string, unknown>, liveChanged: boolean) {
  if (!liveChanged) return json({ ...result, refreshed: null });
  const r = await refreshSite(ctx.req);
  return json({ ...result, refreshed: r.ok, refreshFailed: r.failed });
}

const transitionRoute = (action: Transition): Route => ({
  method: "POST", path: `content/:type/:id/${action}`, auth: "session", permission: action === "publish" || action === "unpublish" ? publish : edit,
  async handler(ctx) {
    const r = await transition(ctx.db, ctx.session, ctx.params.type, ctx.params.id, action, ifMatch(ctx), ctx.info);
    return withRefresh(ctx, { version: r.version }, r.liveChanged);
  },
});

export const contentRoutes: Route[] = [
  {
    method: "GET", path: "content", auth: "session", permission: "content.edit",
    async handler({ db }) {
      return json({ counts: await contentCounts(db) });
    },
  },
  {
    method: "GET", path: "refs", auth: "session", permission: "content.edit",
    async handler({ db }) {
      return json(await refOptions(db));
    },
  },
  {
    method: "POST", path: "site/refresh", auth: "session", permission: "site.refresh",
    async handler(ctx) {
      const r = await refreshSite(ctx.req);
      return json(r, { status: r.ok ? 200 : 502 });
    },
  },
  {
    method: "GET", path: "content/:type", auth: "session", permission: edit,
    async handler({ db, params, url }) {
      return json(await listItems(db, params.type, url.searchParams.get("scope"), url.searchParams.get("trash") === "1"));
    },
  },
  {
    method: "POST", path: "content/:type", auth: "session", permission: edit,
    async handler({ db, params, session, info, body, url }) {
      const input = z.object({ form: z.unknown() }).parse(body);
      return json(await createItem(db, session, params.type, url.searchParams.get("scope"), input.form, info), { status: 201 });
    },
  },
  {
    method: "GET", path: "content/:type/:id", auth: "session", permission: edit,
    async handler({ db, params }) {
      return json(await getItem(db, params.type, params.id));
    },
  },
  {
    method: "PATCH", path: "content/:type/:id", auth: "session", permission: edit,
    async handler(ctx) {
      const input = z.object({ form: z.unknown() }).parse(ctx.body);
      const r = await saveItem(ctx.db, ctx.session, ctx.params.type, ctx.params.id, input.form, ifMatch(ctx), ctx.info);
      return withRefresh(ctx, { version: r.version, status: r.status, hasPending: r.hasPending }, r.live);
    },
  },
  transitionRoute("publish"),
  transitionRoute("unpublish"),
  transitionRoute("trash"),
  transitionRoute("restore"),
  {
    method: "DELETE", path: "content/:type/:id", auth: "session", permission: "content.purge",
    async handler({ db, params, session, info, body }) {
      const input = z.object({ confirm: z.string().max(400) }).parse(body ?? {});
      if (contentType(params.type)?.permission === "chapters.manage" && session.user.role !== "owner") throw new HttpError(403, "Your role doesn't allow this.");
      await purgeItem(db, session, params.type, params.id, input.confirm, info);
      return json({ ok: true });
    },
  },
  {
    method: "GET", path: "content/:type/:id/revisions", auth: "session", permission: edit,
    async handler({ db, params }) {
      return json({ revisions: await listRevisions(db, params.type, params.id) });
    },
  },
  {
    method: "GET", path: "content/:type/:id/revisions/:rev", auth: "session", permission: edit,
    async handler({ db, params }) {
      if (!/^\d{1,15}$/.test(params.rev)) throw new HttpError(404, "No such revision.");
      return json(await getRevision(db, params.type, params.id, Number(params.rev)));
    },
  },
  {
    method: "POST", path: "content/:type/:id/revisions/:rev/restore", auth: "session", permission: edit,
    async handler(ctx) {
      if (!/^\d{1,15}$/.test(ctx.params.rev)) throw new HttpError(404, "No such revision.");
      const r = await restoreRevision(ctx.db, ctx.session, ctx.params.type, ctx.params.id, Number(ctx.params.rev), ifMatch(ctx), ctx.info);
      return withRefresh(ctx, { version: r.version }, r.live);
    },
  },
  {
    method: "POST", path: "content/:type/:id/preview", auth: "session", permission: edit,
    async handler({ db, params, session, info }) {
      return json(await createPreview(db, session, params.type, params.id, info), { status: 201 });
    },
  },
  {
    method: "DELETE", path: "content/:type/:id/preview", auth: "session", permission: edit,
    async handler({ db, params, session, info }) {
      return json({ withdrawn: await revokePreviews(db, session, params.type, params.id, info) });
    },
  },
  {
    method: "PUT", path: "order/:type", auth: "session", permission: edit,
    async handler(ctx) {
      const input = z.object({ scope: z.string().max(60).nullable().optional(), ids: z.array(z.string().max(80)).max(1000) }).parse(ctx.body);
      const r = await reorder(ctx.db, ctx.session, ctx.params.type, input.scope ?? null, input.ids, ctx.info);
      return withRefresh(ctx, { ok: true }, r.liveChanged);
    },
  },
];
