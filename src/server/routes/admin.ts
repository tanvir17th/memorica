/** Owner-only: admin users, the audit log and the email outbox. */
import { and, desc, eq, gte, ilike, lte, or, type SQL } from "drizzle-orm";
import { z } from "zod";
import * as s from "@/db/schema";
import { changeRole, inviteUser, listUsers, resendInvite, resetTwoFactor, setDisabled } from "../auth/users";
import { json, type Route } from "../http";
import { listOutbox } from "../outbox";

const role = z.enum(["owner", "editor"]);

export const adminRoutes: Route[] = [
  {
    method: "GET", path: "users", auth: "session", permission: "users.manage",
    async handler({ db }) {
      return json({ users: await listUsers(db) });
    },
  },
  {
    method: "POST", path: "users", auth: "session", permission: "users.manage",
    async handler({ db, body, session, info }) {
      const input = z.object({ name: z.string().max(200), email: z.string().max(400), role }).parse(body);
      return json(await inviteUser(db, session, input, info), { status: 201 });
    },
  },
  {
    method: "POST", path: "users/:id/role", auth: "session", permission: "users.manage",
    async handler({ db, body, session, info, params }) {
      const input = z.object({ role }).parse(body);
      return json(await changeRole(db, session, params.id, input.role, info));
    },
  },
  {
    method: "POST", path: "users/:id/disable", auth: "session", permission: "users.manage",
    async handler({ db, session, info, params }) {
      return json(await setDisabled(db, session, params.id, true, info));
    },
  },
  {
    method: "POST", path: "users/:id/enable", auth: "session", permission: "users.manage",
    async handler({ db, session, info, params }) {
      return json(await setDisabled(db, session, params.id, false, info));
    },
  },
  {
    method: "POST", path: "users/:id/reset-2fa", auth: "session", permission: "users.manage",
    async handler({ db, session, info, params }) {
      await resetTwoFactor(db, session, params.id, info);
      return json({ ok: true });
    },
  },
  {
    method: "POST", path: "users/:id/resend-invite", auth: "session", permission: "users.manage",
    async handler({ db, session, info, params }) {
      await resendInvite(db, session, params.id, info);
      return json({ ok: true });
    },
  },
  {
    method: "GET", path: "audit", auth: "session", permission: "audit.read",
    async handler({ db, url }) {
      const { where, page } = auditFilter(url);
      const rows = await db.select().from(s.auditLog).where(where).orderBy(desc(s.auditLog.id)).limit(101).offset(page * 100);
      return json({ entries: rows.slice(0, 100), more: rows.length > 100, page });
    },
  },
  {
    method: "GET", path: "audit/export", auth: "session", permission: "audit.read",
    async handler({ db, url }) {
      const { where } = auditFilter(url);
      const rows = await db.select().from(s.auditLog).where(where).orderBy(desc(s.auditLog.id)).limit(50_000);
      const cell = (v: unknown) => {
        const text = v == null ? "" : typeof v === "string" ? v : v instanceof Date ? v.toISOString() : JSON.stringify(v);
        // Quote every cell; prefix formula characters so spreadsheets don't execute them.
        return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
      };
      const head = ["id", "at", "actor_email", "actor_user_id", "ip", "action", "target_type", "target_id", "details", "user_agent"];
      const lines = rows.map((r) => [r.id, r.at, r.actorEmail, r.actorUserId, r.ip, r.action, r.targetType, r.targetId, r.details, r.userAgent].map(cell).join(","));
      return new Response([head.join(","), ...lines].join("\r\n") + "\r\n", {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": `attachment; filename="memorica-audit-${new Date().toISOString().slice(0, 10)}.csv"`,
          "cache-control": "no-store", "x-robots-tag": "noindex, nofollow",
        },
      });
    },
  },
  {
    method: "GET", path: "outbox", auth: "session", permission: "outbox.read",
    async handler({ db }) {
      return json({ emails: await listOutbox(db) });
    },
  },
];

function auditFilter(url: URL): { where: SQL | undefined; page: number } {
  const q = url.searchParams;
  const conds: SQL[] = [];
  const action = q.get("action")?.trim();
  if (action && /^[a-z_.]{1,60}$/.test(action)) conds.push(action.endsWith(".") ? ilike(s.auditLog.action, `${action}%`) : eq(s.auditLog.action, action));
  const who = q.get("who")?.trim().slice(0, 120);
  if (who) conds.push(or(ilike(s.auditLog.actorEmail, `%${who.replace(/[%_\\]/g, "\\$&")}%`), eq(s.auditLog.ip, who))!);
  const from = q.get("from");
  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) conds.push(gte(s.auditLog.at, new Date(`${from}T00:00:00Z`)));
  const to = q.get("to");
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) conds.push(lte(s.auditLog.at, new Date(`${to}T23:59:59.999Z`)));
  const page = Math.max(0, Math.min(10_000, Number(q.get("page") ?? 0) || 0));
  return { where: conds.length ? and(...conds) : undefined, page };
}
