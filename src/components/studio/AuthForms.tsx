"use client";
/** Sign-in, authenticator code, password reset, invitation and password change forms. */
import { useState, type FormEvent, type ReactNode } from "react";
import { api } from "./api";

function safeNext(base: string, next: string | null): string {
  // Only ever return to a page of this admin.
  return next && next.startsWith(`${base}`) && !next.startsWith("//") && !/[\r\n]/.test(next) ? next : base;
}

function Errors({ error, problems }: { error: string | null; problems?: string[] }) {
  if (!error) return null;
  return (
    <div className="notice error" role="alert">
      {error}
      {problems?.length ? <ul>{problems.map((p) => <li key={p}>{p}</li>)}</ul> : null}
    </div>
  );
}

export function LoginForm({ base, csrf, next, notice }: { base: string; csrf: string; next: string | null; notice: ReactNode }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    const r = await api<{ enrol: boolean }>(base, csrf, "POST", "auth/login", { email: String(form.get("email") ?? ""), password: String(form.get("password") ?? "") });
    if (r.ok) {
      location.href = `${base}/login/code${next ? `?next=${encodeURIComponent(next)}` : ""}`;
      return;
    }
    setBusy(false);
    setError(r.error.title);
  }
  return (
    <form onSubmit={submit} noValidate>
      {notice}
      <Errors error={error} />
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required autoFocus maxLength={254} />
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required maxLength={256} />
      </div>
      <button className="btn primary full" disabled={busy}>{busy ? "Checking…" : "Continue"}</button>
      <p className="small muted" style={{ marginTop: 16 }}><a href={`${base}/reset`}>Forgot your password?</a></p>
    </form>
  );
}

export function CodeForm({ base, csrf, next, enrol, qrSvg, secret }: {
  base: string; csrf: string; next: string | null; enrol: boolean; qrSvg: string | null; secret: string | null;
}) {
  const [error, setError] = useState<string | null>(null);
  const [restart, setRestart] = useState(false);
  const [busy, setBusy] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);
  const target = safeNext(base, next);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code") ?? "");
    setBusy(true);
    setError(null);
    const r = await api<{ backupCodes: string[] | null }>(base, csrf, "POST", "auth/code", { code });
    setBusy(false);
    if (r.ok) {
      if (r.data.backupCodes?.length) setCodes(r.data.backupCodes);
      else location.href = target;
      return;
    }
    setError(r.error.title);
    setRestart(r.error.restart === true);
  }

  if (codes) {
    return (
      <div>
        <h2>Save your backup codes</h2>
        <p className="small">If you lose your phone, each of these codes signs you in once instead of the app code. Keep them somewhere safe, such as a password manager. They are shown only now.</p>
        <div className="codes" data-backup-codes="">{codes.map((c) => <div key={c}>{c}</div>)}</div>
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn small" type="button" onClick={() => navigator.clipboard?.writeText(codes.join("\n"))}>Copy</button>
          <span className="spacer" />
          <a className="btn primary" href={target}>I saved them, continue</a>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      {enrol ? (
        <div className="notice">
          <p><strong>Set up two-step sign-in.</strong> Scan this with an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…), then enter the 6-digit code it shows.</p>
          {qrSvg ? <div className="qr" aria-label="QR code for your authenticator app" role="img" dangerouslySetInnerHTML={{ __html: qrSvg }} /> : null}
          {secret ? <p className="small" style={{ marginTop: 10 }}>Can’t scan? Enter this key: <span className="mono" data-totp-secret="">{secret}</span></p> : null}
        </div>
      ) : (
        <p className="small muted">Enter the 6-digit code from your authenticator app, or one of your backup codes.</p>
      )}
      <Errors error={error} />
      {restart ? (
        <a className="btn primary full" href={`${base}/login`}>Sign in again</a>
      ) : (
        <>
          <div className="field">
            <label htmlFor="code">{enrol ? "Code from the app" : "Code"}</label>
            <input id="code" name="code" className="code-input" inputMode={enrol ? "numeric" : "text"} autoComplete="one-time-code" required autoFocus maxLength={12} />
          </div>
          <button className="btn primary full" disabled={busy}>{busy ? "Checking…" : enrol ? "Turn on and sign in" : "Sign in"}</button>
        </>
      )}
    </form>
  );
}

export function ResetRequestForm({ base, csrf }: { base: string; csrf: string }) {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const r = await api(base, csrf, "POST", "auth/reset", { email: String(new FormData(e.currentTarget).get("email") ?? "") });
    setBusy(false);
    if (r.ok) setSent(true);
    else setError(r.error.title);
  }
  if (sent) {
    return (
      <div className="notice ok" role="status">
        If that address belongs to an admin, a reset link is on its way. It works once, for 30 minutes.
        <p className="small muted" style={{ marginTop: 8 }}>Nothing after a few minutes? Check your spam folder, or ask an Owner: they can find the message under Outbox.</p>
      </div>
    );
  }
  return (
    <form onSubmit={submit} noValidate>
      <Errors error={error} />
      <div className="field">
        <label htmlFor="email">Your admin email</label>
        <input id="email" name="email" type="email" autoComplete="username" required autoFocus maxLength={254} />
      </div>
      <button className="btn primary full" disabled={busy}>Send reset link</button>
    </form>
  );
}

/** New password from a reset link or an invitation. */
export function NewPasswordForm({ base, csrf, token, mode, email }: { base: string; csrf: string; token: string; mode: "reset" | "invite"; email: string }) {
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password !== String(form.get("confirm") ?? "")) {
      setError("The two passwords are different.");
      setProblems([]);
      return;
    }
    setBusy(true);
    const r = await api(base, csrf, "POST", mode === "reset" ? "auth/reset/confirm" : "auth/invite/accept", { token, password });
    setBusy(false);
    if (r.ok) {
      setDone(true);
      return;
    }
    setError(r.error.title);
    setProblems(r.error.fields?.password ? [r.error.fields.password] : []);
  }
  if (done) {
    return (
      <div className="notice ok" role="status">
        {mode === "reset" ? "Your password is changed and every session of this account has been signed out." : "Your password is set."}
        <p style={{ marginTop: 12 }}><a className="btn primary" href={`${base}/login`}>Sign in</a></p>
      </div>
    );
  }
  return (
    <form onSubmit={submit} noValidate>
      <p className="small muted">For <strong>{email}</strong>. At least 12 characters; a few unrelated words make a strong password.</p>
      <Errors error={error} problems={problems} />
      <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
      <div className="field">
        <label htmlFor="password">New password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={256} autoFocus />
      </div>
      <div className="field">
        <label htmlFor="confirm">Repeat it</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" required maxLength={256} />
      </div>
      <button className="btn primary full" disabled={busy}>{mode === "reset" ? "Set new password" : "Set password"}</button>
    </form>
  );
}

export function ChangePasswordForm({ base, csrf, email }: { base: string; csrf: string; email: string }) {
  const [message, setMessage] = useState<{ ok: boolean; text: string; problems?: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    if (form.get("next") !== form.get("confirm")) {
      setMessage({ ok: false, text: "The two new passwords are different." });
      return;
    }
    setBusy(true);
    const r = await api(base, csrf, "POST", "auth/password", { current: String(form.get("current") ?? ""), next: String(form.get("next") ?? "") });
    setBusy(false);
    if (r.ok) {
      formEl.reset();
      setMessage({ ok: true, text: "Password changed. Your other sessions have been signed out." });
    } else {
      setMessage({ ok: false, text: r.error.title, problems: r.error.fields?.next ? [r.error.fields.next] : undefined });
    }
  }
  return (
    <form onSubmit={submit} noValidate>
      {message ? (
        <div className={`notice ${message.ok ? "ok" : "error"}`} role={message.ok ? "status" : "alert"}>
          {message.text}
          {message.problems?.length ? <ul>{message.problems.map((p) => <li key={p}>{p}</li>)}</ul> : null}
        </div>
      ) : null}
      <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
      <div className="field"><label htmlFor="current">Current password</label><input id="current" name="current" type="password" autoComplete="current-password" required /></div>
      <div className="field"><label htmlFor="next">New password</label><input id="next" name="next" type="password" autoComplete="new-password" required minLength={12} maxLength={256} /></div>
      <div className="field"><label htmlFor="confirm">Repeat the new password</label><input id="confirm" name="confirm" type="password" autoComplete="new-password" required maxLength={256} /></div>
      <button className="btn primary" disabled={busy}>Change password</button>
    </form>
  );
}
