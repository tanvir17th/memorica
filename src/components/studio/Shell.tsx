/** The signed-in frame: side navigation (only what the role may use) and the top bar. */
import type { ReactNode } from "react";
import { CONTENT_TYPES } from "@/admin/types";
import type { Session } from "@/server/auth/session";
import { can } from "@/server/rbac";
import { SessionWatch } from "./Bits";
import { SignOutButton } from "./SignOut";

export function Shell({ session, base, csrf, active, children }: {
  session: Session; base: string; csrf: string; active: string; children: ReactNode;
}) {
  const role = session.user.role;
  const link = (href: string, key: string, label: string) => (
    <a key={key} href={`${base}${href}`} aria-current={active === key ? "page" : undefined}>{label}</a>
  );
  return (
    <div className="shell">
      <a className="skip" href="#main">Skip to content</a>
      <aside className="side">
        <a className="brand" href={base}>Memorica<span>Admin</span></a>
        <nav aria-label="Admin">
          {link("", "home", "Overview")}
          <h4>Content</h4>
          {CONTENT_TYPES.filter((t) => can(role, t.permission)).map((t) => link(`/content/${t.key}`, `content:${t.key}`, t.label))}
          <h4>Files</h4>
          {link("/media", "media", "Media library")}
          {can(role, "users.manage") ? (
            <>
              <h4>Owner</h4>
              {link("/users", "users", "Admins")}
              {link("/audit", "audit", "Audit log")}
              {link("/outbox", "outbox", "Outbox")}
            </>
          ) : null}
          <h4>You</h4>
          {link("/account", "account", "Your account")}
        </nav>
      </aside>
      <div className="main" id="main">
        <div className="topbar">
          <span className="who">{session.user.name} · {role === "owner" ? "Owner" : "Editor"}</span>
          <SignOutButton base={base} csrf={csrf} />
        </div>
        <SessionWatch base={base} />
        {children}
      </div>
    </div>
  );
}

export function NotAllowed() {
  return (
    <div className="notice error" role="alert">
      <strong>Your role doesn’t allow this.</strong> Ask an Owner if you need it.
    </div>
  );
}
