import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/admin/auth";
import { ADMIN_TIME_ZONE } from "@/lib/admin/config";
import { listActiveSessions } from "@/lib/admin/session";
import { ChangePasswordForm, SignOutOthersForm } from "./account-forms";

export const metadata: Metadata = { title: "Account" };
export const instant = false;

const when = (d: Date) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: ADMIN_TIME_ZONE }).format(d);

/** A readable device label from the User-Agent; good enough to recognise your own devices. */
function device(ua: string | null) {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} on ${os}` : browser;
}

export default async function AccountPage() {
  const { admin, sessionId } = await requireAdminPage();
  const sessions = (await listActiveSessions(admin.id)).reverse();

  return (
    <>
      <h1 className="mb-8 text-2xl font-semibold text-brand-navy">Account</h1>

      <section className="mb-8 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="mb-4 font-semibold text-slate-800">Profile</h2>
        <dl className="grid gap-3 text-sm sm:grid-cols-[8rem_1fr]">
          <dt className="text-slate-500">Name</dt><dd>{admin.name}</dd>
          <dt className="text-slate-500">Email</dt><dd>{admin.email}</dd>
          <dt className="text-slate-500">Role</dt><dd className="capitalize">{admin.role}</dd>
        </dl>
      </section>

      <section className="mb-8 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="mb-1 font-semibold text-slate-800">Change password</h2>
        <p className="mb-5 text-sm text-slate-500">At least 12 characters. Changing it signs out your other devices.</p>
        <ChangePasswordForm email={admin.email} />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="mb-1 font-semibold text-slate-800">Signed-in devices</h2>
        <p className="mb-5 text-sm text-slate-500">Sessions end after 2 hours without activity, or 12 hours after signing in.</p>
        <ul className="mb-5 divide-y divide-slate-100 text-sm">
          {sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span className="font-medium text-slate-700">
                {device(s.userAgent)}
                {s.id === sessionId && <span className="ml-2 rounded bg-green-50 px-1.5 py-0.5 text-xs font-medium text-green-700">This device</span>}
              </span>
              <span className="text-slate-500">Signed in {when(s.createdAt)} · active {when(s.lastSeenAt)}</span>
            </li>
          ))}
        </ul>
        {sessions.length > 1 && <SignOutOthersForm />}
      </section>
    </>
  );
}
