"use client";
/** Small client pieces used by several admin pages. */
import { useEffect, useState } from "react";
import { api, goToSignIn } from "./api";

/** When any request finds the session gone (401), say so and offer to sign in again. */
export function SessionWatch({ base }: { base: string }) {
  const [out, setOut] = useState(false);
  useEffect(() => {
    const on = () => setOut(true);
    window.addEventListener("studio:signed-out", on);
    return () => window.removeEventListener("studio:signed-out", on);
  }, []);
  if (!out) return null;
  return (
    <div className="notice error" role="alert">
      Your session has ended (30 minutes without activity, or 12 hours in all). Unsaved edits are kept in this browser.{" "}
      <button className="btn small" onClick={() => goToSignIn(base)}>Sign in again</button>
    </div>
  );
}

/** Re-renders every public page from the database now (after a failed automatic refresh). */
export function RefreshButton({ base, csrf }: { base: string; csrf: string }) {
  const [state, setState] = useState<{ busy: boolean; text: string | null; ok: boolean }>({ busy: false, text: null, ok: true });
  return (
    <div>
      <button className="btn" disabled={state.busy} onClick={async () => {
        setState({ busy: true, text: null, ok: true });
        const r = await api<{ ok: boolean; failed: string[] }>(base, csrf, "POST", "site/refresh");
        setState({ busy: false, ok: r.ok, text: r.ok ? "All public pages are up to date." : `Some pages couldn’t be refreshed${Array.isArray(r.error.failed) ? `: ${(r.error.failed as string[]).join(", ")}` : ""}. Try again in a minute.` });
      }}>{state.busy ? "Refreshing…" : "Refresh public pages"}</button>
      {state.text ? <p className={`small ${state.ok ? "muted" : "error-text"}`} role="status" style={{ marginTop: 8 }}>{state.text}</p> : null}
    </div>
  );
}
