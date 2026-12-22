"use client";
/** Owner screens: admins (FR-105, FR-106) and the audit log (FR-134). */
import { useState, type FormEvent } from "react";
import { api } from "./api";

type User = { id: string; name: string; email: string; role: "owner" | "editor"; status: "active" | "disabled" | "invited"; twoFactorEnabled: boolean; lastLoginAt: string | null; createdAt: string };
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "never");

export function Users({ base, csrf, me, initial }: { base: string; csrf: string; me: string; initial: User[] }) {
  const [users, setUsers] = useState(initial);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function reload() {
    const r = await api<{ users: User[] }>(base, csrf, "GET", "users");
    if (r.ok) setUsers(r.data.users);
  }
  async function act(path: string, body: unknown, done: string, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    const r = await api(base, csrf, "POST", path, body);
    setBusy(false);
    setMessage(r.ok ? { ok: true, text: done } : { ok: false, text: r.error.title });
    if (r.ok) await reload();
  }
  async function invite(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setBusy(true);
    setErrors({});
    const r = await api(base, csrf, "POST", "users", { name: String(f.get("name") ?? ""), email: String(f.get("email") ?? ""), role: String(f.get("role") ?? "editor") });
    setBusy(false);
    if (r.ok) {
      form.reset();
      setMessage({ ok: true, text: "Invitation ready. Until email is set up (Sprint 6), copy the link from the Outbox and send it yourself." });
      await reload();
    } else {
      setErrors((r.error.fields as Record<string, string>) ?? {});
      setMessage({ ok: false, text: r.error.title });
    }
  }

  return (
    <>
      {message ? <div className={`notice ${message.ok ? "ok" : "error"}`} role={message.ok ? "status" : "alert"}>{message.text}</div> : null}
      <div className="card" style={{ overflowX: "auto" }}>
        <table className="table">
          <thead><tr><th scope="col">Admin</th><th scope="col">Role</th><th scope="col">State</th><th scope="col">Last sign-in</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.name}<div className="small muted">{u.email}</div></td>
                <td>
                  {u.id === me ? (u.role === "owner" ? "Owner" : "Editor") : (
                    <select aria-label={`Role of ${u.name}`} value={u.role} disabled={busy} style={{ width: "auto" }}
                      onChange={(e) => void act(`users/${u.id}/role`, { role: e.target.value }, "Role changed. Their open sessions were signed out.")}>
                      <option value="editor">Editor</option><option value="owner">Owner</option>
                    </select>
                  )}
                </td>
                <td><span className={`badge ${u.status}`}>{u.status}</span>{u.status === "active" && !u.twoFactorEnabled ? <div className="small muted">authenticator not set up</div> : null}</td>
                <td className="small muted">{when(u.lastLoginAt)}</td>
                <td>
                  {u.id === me ? <span className="small muted">You</span> : (
                    <div className="row">
                      {u.status === "invited" ? <button className="btn small" disabled={busy} onClick={() => void act(`users/${u.id}/resend-invite`, undefined, "New invitation link in the Outbox.")}>New invite link</button> : null}
                      {u.status === "active" ? <button className="btn small" disabled={busy} onClick={() => void act(`users/${u.id}/reset-2fa`, undefined, "Their authenticator was reset; they set up a new one at their next sign-in.", `Reset ${u.name}'s authenticator? They will set up a new one when they next sign in.`)}>Reset authenticator</button> : null}
                      {u.status === "disabled"
                        ? <button className="btn small" disabled={busy} onClick={() => void act(`users/${u.id}/enable`, undefined, "Enabled.")}>Enable</button>
                        : <button className="btn small danger" disabled={busy} onClick={() => void act(`users/${u.id}/disable`, undefined, "Disabled. Their sessions were signed out.", `Disable ${u.name}? They are signed out at once.`)}>Disable</button>}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form className="card" onSubmit={invite} noValidate>
        <h2>Invite an admin</h2>
        <div className="row" style={{ alignItems: "flex-start" }}>
          <div className="field" style={{ flex: "1 1 200px" }}>
            <label htmlFor="inv-name">Name</label>
            <input id="inv-name" name="name" type="text" maxLength={80} aria-invalid={errors.name ? true : undefined} />
            {errors.name ? <div className="error-text" role="alert">{errors.name}</div> : null}
          </div>
          <div className="field" style={{ flex: "1 1 240px" }}>
            <label htmlFor="inv-email">Email</label>
            <input id="inv-email" name="email" type="email" maxLength={254} aria-invalid={errors.email ? true : undefined} />
            {errors.email ? <div className="error-text" role="alert">{errors.email}</div> : null}
          </div>
          <div className="field" style={{ flex: "0 1 160px" }}>
            <label htmlFor="inv-role">Role</label>
            <select id="inv-role" name="role" defaultValue="editor"><option value="editor">Editor</option><option value="owner">Owner</option></select>
          </div>
        </div>
        <p className="small muted">Editors manage content and media and may publish. Owners can also manage chapters, site settings, admins, and permanent deletion, and read the audit log.</p>
        <button className="btn primary" disabled={busy}>Invite</button>
      </form>
    </>
  );
}

type Entry = { id: number; at: string; actorEmail: string | null; ip: string | null; action: string; targetType: string | null; targetId: string | null; details: unknown };

export function AuditLog({ base, csrf, initial }: { base: string; csrf: string; initial: { entries: Entry[]; more: boolean; page: number } }) {
  const [data, setData] = useState(initial);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const qs = (f: Record<string, string>, page = 0) => {
    const p = new URLSearchParams(Object.entries({ ...f, page: page ? String(page) : "" }).filter(([, v]) => v));
    return p.size ? `?${p}` : "";
  };
  async function load(f: Record<string, string>, page = 0) {
    const r = await api<typeof initial>(base, csrf, "GET", `audit${qs(f, page)}`);
    if (r.ok) {
      setData(r.data);
      setError(null);
    } else setError(r.error.title);
  }
  return (
    <>
      <form className="row" role="search" style={{ marginBottom: 16, alignItems: "flex-end" }} onSubmit={(e) => {
        e.preventDefault();
        const f = Object.fromEntries([...new FormData(e.currentTarget).entries()].map(([k, v]) => [k, String(v).trim()]));
        setFilters(f);
        void load(f);
      }}>
        <div className="field" style={{ margin: 0, flex: "1 1 180px" }}><label htmlFor="a-action">Action (e.g. auth.login, or content.)</label><input id="a-action" name="action" type="text" maxLength={60} /></div>
        <div className="field" style={{ margin: 0, flex: "1 1 180px" }}><label htmlFor="a-who">Email or IP</label><input id="a-who" name="who" type="text" maxLength={120} /></div>
        <div className="field" style={{ margin: 0 }}><label htmlFor="a-from">From</label><input id="a-from" name="from" type="date" /></div>
        <div className="field" style={{ margin: 0 }}><label htmlFor="a-to">To</label><input id="a-to" name="to" type="date" /></div>
        <button className="btn">Filter</button>
        <a className="btn" href={`${base}/api/audit/export${qs(filters)}`} download>Export CSV</a>
      </form>
      {error ? <div className="notice error" role="alert">{error}</div> : null}
      <div className="card" style={{ overflowX: "auto" }}>
        <table className="table">
          <thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">Action</th><th scope="col">On</th><th scope="col">Details</th></tr></thead>
          <tbody>
            {data.entries.map((e) => (
              <tr key={e.id}>
                <td className="small" style={{ whiteSpace: "nowrap" }}>{when(e.at)}</td>
                <td className="small">{e.actorEmail ?? <span className="muted">system</span>}<div className="muted">{e.ip}</div></td>
                <td className="mono">{e.action}</td>
                <td className="small">{e.targetType ? `${e.targetType} ${e.targetId ?? ""}` : ""}</td>
                <td className="mono small" style={{ maxWidth: 380 }}>{e.details ? JSON.stringify(e.details).slice(0, 300) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.entries.length ? <p className="muted">No entries.</p> : null}
      </div>
      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn small" disabled={data.page <= 0} onClick={() => void load(filters, data.page - 1)}>Newer</button>
        <span className="small muted">Page {data.page + 1}</span>
        <button className="btn small" disabled={!data.more} onClick={() => void load(filters, data.page + 1)}>Older</button>
      </div>
    </>
  );
}
