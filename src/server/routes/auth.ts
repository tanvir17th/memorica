/** Sign-in, sign-out, password reset, invitations and the admin's own account. */
import { z } from "zod";
import { changePassword, requestPasswordReset, resetPassword, acceptInvite, signInWithCode, signInWithPassword, signOut } from "../auth/flow";
import { PASSWORD_MAX } from "../auth/password";
import { clearCookie, cookie, IDLE_MS, mfaCookieName, readCookie, sessionCookieName } from "../auth/session";
import { csrfToken } from "../csrf";
import { json, problem, type Route } from "../http";

const password = z.string().min(1, "Enter your password.").max(PASSWORD_MAX * 4);
const token = z.string().regex(/^[A-Za-z0-9_-]{20,100}$/, "This link is not valid.");

export const authRoutes: Route[] = [
  {
    method: "POST", path: "auth/login", auth: "public",
    async handler({ db, body, info }) {
      const input = z.object({ email: z.string().max(400), password }).parse(body);
      const r = await signInWithPassword(db, input, info);
      if (!r.ok) return problem(r.status, r.message);
      return json({ next: "code", enrol: r.enrol }, { headers: [["set-cookie", cookie(mfaCookieName(), r.pendingToken, r.maxAgeSeconds)]] });
    },
  },
  {
    method: "POST", path: "auth/code", auth: "public",
    async handler({ db, body, info, req }) {
      const input = z.object({ code: z.string().max(40) }).parse(body);
      const pendingToken = readCookie(req.headers.get("cookie"), mfaCookieName());
      const r = await signInWithCode(db, { pendingToken, code: input.code }, info);
      if (!r.ok) {
        return problem(r.status, r.message, { restart: r.restart }, r.restart ? [["set-cookie", clearCookie(mfaCookieName())]] : []);
      }
      return json({ backupCodes: r.backupCodes }, {
        headers: [["set-cookie", cookie(sessionCookieName(), r.sessionToken, r.maxAgeSeconds)], ["set-cookie", clearCookie(mfaCookieName())]],
      });
    },
  },
  {
    method: "POST", path: "auth/logout", auth: "session", permission: "account.self",
    async handler({ db, session, info }) {
      await signOut(db, session, info);
      return json({ ok: true }, { headers: [["set-cookie", clearCookie(sessionCookieName())]] });
    },
  },
  {
    method: "GET", path: "auth/session", auth: "session", permission: "account.self",
    async handler({ session }) {
      const idleEndsAt = new Date(session.lastSeenAt.getTime() + IDLE_MS);
      return json({
        user: { name: session.user.name, email: session.user.email, role: session.user.role },
        endsAt: new Date(Math.min(session.expiresAt.getTime(), idleEndsAt.getTime())).toISOString(),
        csrf: csrfToken(session.tokenHash),
      });
    },
  },
  {
    method: "POST", path: "auth/reset", auth: "public",
    async handler({ db, body, info }) {
      const input = z.object({ email: z.string().max(400) }).parse(body);
      await requestPasswordReset(db, input.email, info);
      return json({ ok: true }, { status: 202 });
    },
  },
  {
    method: "POST", path: "auth/reset/confirm", auth: "public",
    async handler({ db, body, info }) {
      const input = z.object({ token, password }).parse(body);
      const r = await resetPassword(db, input.token, input.password, info);
      return r.ok ? json({ ok: true }) : problem(r.status, r.message, r.problems ? { fields: { password: r.problems.join(" ") } } : {});
    },
  },
  {
    method: "POST", path: "auth/invite/accept", auth: "public",
    async handler({ db, body, info }) {
      const input = z.object({ token, password }).parse(body);
      const r = await acceptInvite(db, input.token, input.password, info);
      return r.ok ? json({ ok: true }) : problem(r.status, r.message, r.problems ? { fields: { password: r.problems.join(" ") } } : {});
    },
  },
  {
    method: "POST", path: "auth/password", auth: "session", permission: "account.self",
    async handler({ db, body, info, session }) {
      const input = z.object({ current: password, next: password }).parse(body);
      const r = await changePassword(db, session, input.current, input.next, info);
      return r.ok ? json({ ok: true }) : problem(r.status, r.message, r.problems ? { fields: { next: r.problems.join(" ") } } : {});
    },
  },
];
