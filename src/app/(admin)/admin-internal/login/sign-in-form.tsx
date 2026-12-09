"use client";

import { useActionState } from "react";
import { signIn, type FormState } from "../actions";

export function SignInForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, {});
  return (
    <form action={action} className="space-y-4">
      <div role="alert" aria-live="assertive">
        {state.error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      </div>
      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required defaultValue={state.email} className="admin-input" />
      </div>
      <div>
        <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required maxLength={200} className="admin-input" />
      </div>
      <button type="submit" disabled={pending} className="admin-btn w-full">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
