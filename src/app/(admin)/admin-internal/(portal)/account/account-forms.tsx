"use client";

import { useActionState } from "react";
import { changePassword, signOutOtherDevices, type FormState } from "../../actions";

function Status({ state }: { state: FormState }) {
  return (
    <div role="status" aria-live="polite">
      {state.error && <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state.success && <p className="mb-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">{state.success}</p>}
    </div>
  );
}

export function ChangePasswordForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(changePassword, {});
  return (
    // Re-keyed after success so the fields clear.
    <form key={state.success} action={action} className="max-w-sm space-y-4">
      <Status state={state} />
      {/* Lets password managers attach the new password to the right account. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <div>
        <label htmlFor="current" className="mb-1.5 block text-sm font-medium text-slate-700">Current password</label>
        <input id="current" name="current" type="password" autoComplete="current-password" required maxLength={200} className="admin-input" />
      </div>
      <div>
        <label htmlFor="next" className="mb-1.5 block text-sm font-medium text-slate-700">New password</label>
        <input id="next" name="next" type="password" autoComplete="new-password" required minLength={12} maxLength={200} className="admin-input" />
      </div>
      <div>
        <label htmlFor="confirm" className="mb-1.5 block text-sm font-medium text-slate-700">Confirm new password</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={12} maxLength={200} className="admin-input" />
      </div>
      <button type="submit" disabled={pending} className="admin-btn">{pending ? "Saving…" : "Change password"}</button>
    </form>
  );
}

export function SignOutOthersForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signOutOtherDevices, {});
  return (
    <form action={action}>
      <Status state={state} />
      <button type="submit" disabled={pending} className="admin-btn-secondary">{pending ? "Signing out…" : "Sign out all other devices"}</button>
    </form>
  );
}
