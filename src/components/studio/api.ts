"use client";
/**
 * Browser side of the admin API: JSON in and out, the CSRF header on every
 * change, and a sign-in redirect when the session has ended (FR-103: editors
 * keep their unsaved text in the browser, see useLocalDraft).
 */
export type ApiResult<T = unknown> = { ok: true; status: number; data: T } | { ok: false; status: number; error: Problem };
export type Problem = { title: string; status: number; fields?: Record<string, string>; [k: string]: unknown };

export async function api<T = unknown>(base: string, csrf: string, method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetch(`${base}/api/${path}`, {
      method,
      credentials: "same-origin",
      headers: { ...(body === undefined ? {} : { "content-type": "application/json" }), ...(method === "GET" ? {} : { "x-csrf-token": csrf }), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return { ok: false, status: 0, error: { title: "Can't reach the server. Check your connection and try again.", status: 0 } };
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (res.ok) return { ok: true, status: res.status, data: data as T };
  const error = (data && typeof data === "object" ? data : { title: `Error ${res.status}` }) as Problem;
  if (res.status === 401 && path !== "auth/login" && path !== "auth/code") {
    window.dispatchEvent(new CustomEvent("studio:signed-out"));
  }
  return { ok: false, status: res.status, error };
}

/** Sends the admin to sign-in, coming back to this page afterwards. */
export function goToSignIn(base: string) {
  const next = location.pathname + location.search;
  location.href = `${base}/login?next=${encodeURIComponent(next)}`;
}
