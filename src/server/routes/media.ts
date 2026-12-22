/** Media library API (FR-120 to FR-125). */
import { z } from "zod";
import { refreshSite } from "../content/revalidate";
import { json, type Route, type SessionCtx } from "../http";
import { getMedia, listMedia, listQuery, mediaByIds, purgeMedia, replaceMedia, restoreMedia, revertMedia, trashMedia, updateMedia } from "../media/library";
import { abandonUpload, addYouTube, completeUpload, LIMITS, startUpload } from "../media/upload";

async function refreshed(ctx: SessionCtx, body: Record<string, unknown>, liveChanged: boolean) {
  if (!liveChanged) return json({ ...body, refreshed: null });
  const r = await refreshSite(ctx.req);
  return json({ ...body, refreshed: r.ok, refreshFailed: r.failed });
}

export const mediaRoutes: Route[] = [
  {
    method: "GET", path: "media", auth: "session", permission: "media.edit",
    async handler({ db, url }) {
      const q = listQuery.parse(Object.fromEntries(url.searchParams));
      return json({ ...(await listMedia(db, q)), limits: LIMITS });
    },
  },
  {
    method: "POST", path: "media/lookup", auth: "session", permission: "media.edit",
    async handler({ db, body }) {
      const input = z.object({ ids: z.array(z.string().max(40)).max(200) }).parse(body);
      return json({ items: await mediaByIds(db, input.ids) });
    },
  },
  {
    method: "POST", path: "media/uploads", auth: "session", permission: "media.edit",
    async handler({ db, body, session, info }) {
      return json(await startUpload(db, session, body, info), { status: 201 });
    },
  },
  {
    method: "POST", path: "media/uploads/:id/complete", auth: "session", permission: "media.edit",
    async handler({ db, params, session, info }) {
      return json(await completeUpload(db, session, params.id, info));
    },
  },
  {
    method: "POST", path: "media/uploads/:id/abandon", auth: "session", permission: "media.edit",
    async handler({ db, params, session, info, body }) {
      const input = z.object({ reason: z.string().max(1000).optional() }).parse(body ?? {});
      return json(await abandonUpload(db, session, params.id, input.reason ?? "", info));
    },
  },
  {
    method: "POST", path: "media/youtube", auth: "session", permission: "media.edit",
    async handler({ db, body, session, info }) {
      return json(await addYouTube(db, session, body, info), { status: 201 });
    },
  },
  {
    method: "GET", path: "media/:id", auth: "session", permission: "media.edit",
    async handler({ db, params }) {
      return json(await getMedia(db, params.id));
    },
  },
  {
    method: "PATCH", path: "media/:id", auth: "session", permission: "media.edit",
    async handler(ctx) {
      const r = await updateMedia(ctx.db, ctx.session, ctx.params.id, ctx.body, ctx.info);
      return refreshed(ctx, { item: r.item }, r.liveChanged);
    },
  },
  {
    method: "POST", path: "media/:id/trash", auth: "session", permission: "media.edit",
    async handler({ db, params, session, info }) {
      return json(await trashMedia(db, session, params.id, info));
    },
  },
  {
    method: "POST", path: "media/:id/restore", auth: "session", permission: "media.edit",
    async handler({ db, params, session, info }) {
      return json(await restoreMedia(db, session, params.id, info));
    },
  },
  {
    method: "DELETE", path: "media/:id", auth: "session", permission: "media.purge",
    async handler({ db, params, session, info, body }) {
      const input = z.object({ confirm: z.string().max(400) }).parse(body ?? {});
      return json(await purgeMedia(db, session, params.id, input.confirm, info));
    },
  },
  {
    method: "POST", path: "media/:id/replace", auth: "session", permission: "media.edit",
    async handler(ctx) {
      const input = z.object({ from: z.string().max(40) }).parse(ctx.body);
      const r = await replaceMedia(ctx.db, ctx.session, ctx.params.id, input.from, ctx.info);
      return refreshed(ctx, r, true);
    },
  },
  {
    method: "POST", path: "media/:id/revert", auth: "session", permission: "media.edit",
    async handler(ctx) {
      const input = z.object({ fileVersion: z.number().int().positive() }).parse(ctx.body);
      const r = await revertMedia(ctx.db, ctx.session, ctx.params.id, input.fileVersion, ctx.info);
      return refreshed(ctx, r, true);
    },
  },
];
